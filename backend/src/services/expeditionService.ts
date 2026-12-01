import { prisma } from '../lib/prisma';
import { applyBattleOutcome } from './battleOutcome';
import { simulateContagion } from './contagionEngine';
import { buildState, finisherType, loadCamp, loadSquad, persistHp, randomSeed } from './contagionSetup';
import { StoryService } from './storyService';

export class ExpeditionService {
  /**
   * Inicia una expedición asignando un escuadrón de 1 a 3 unidades del inventario.
   */
  static async startExpedition(userId: string, missionId: string, unitIds: string[]) {
    if (!unitIds || unitIds.length === 0) {
      throw new Error('Debes seleccionar al menos 1 monstruo para la expedición');
    }
    if (unitIds.length > 3) {
      throw new Error('El escuadrón máximo es de 3 monstruos');
    }

    // Comprobar ids duplicados en la selección
    const uniqueIds = Array.from(new Set(unitIds));
    if (uniqueIds.length !== unitIds.length) {
      throw new Error('No puedes enviar al mismo monstruo dos veces en el mismo equipo');
    }

    await StoryService.assertMissionUnlocked(userId, missionId);

    return await prisma.$transaction(async (tx) => {
      // 1. Verificar misión
      const mission = await tx.mission.findUnique({
        where: { id: missionId },
        include: { world: true }
      });
      if (!mission) throw new Error('La misión especificada no existe');

      // 2. Verificar que las unidades existan, pertenezcan al usuario, no estén ocupadas y tengan salud
      const units = await tx.userInventory.findMany({
        where: { id: { in: unitIds } },
        include: { character: true }
      });

      if (units.length !== unitIds.length) {
        throw new Error('Algunas de las unidades seleccionadas no existen o no te pertenecen');
      }

      for (const unit of units) {
        if (unit.userId !== userId) {
          throw new Error(`La unidad '${unit.character.name}' no te pertenece`);
        }
        if (unit.isBusy) {
          throw new Error(`La unidad '${unit.character.name}' ya está desplegada en otra expedición`);
        }
        if (unit.currentHp <= 0) {
          throw new Error(`La unidad '${unit.character.name}' está debilitada (0 HP). Necesitas curarla antes de enviarla a luchar.`);
        }
      }

      // 3. Comprobar si ya hay una expedición activa para esta misión
      const existingActive = await tx.activeExpedition.findFirst({
        where: { userId, missionId, claimed: false }
      });
      if (existingActive) {
        throw new Error('Ya tienes una expedición en curso para esta misión');
      }

      const now = new Date();
      const endTime = new Date(now.getTime() + mission.durationSeconds * 1000);

      // 4. Bloquear las unidades
      await tx.userInventory.updateMany({
        where: { id: { in: unitIds } },
        data: { isBusy: true }
      });

      // 5. Crear la expedición activa
      const expedition = await tx.activeExpedition.create({
        data: {
          userId,
          missionId,
          assignedUnitId: unitIds[0], // Compatibilidad con schema previo
          unitIds: JSON.stringify(unitIds),
          startTime: now,
          endTime,
          claimed: false
        },
        include: {
          mission: true
        }
      });

      return {
        ...expedition,
        deployedUnits: units.map((u) => ({
          id: u.id,
          name: u.character.name,
          diseaseType: u.character.diseaseType,
          level: u.level,
          currentHp: u.currentHp,
          maxHp: u.maxHp
        }))
      };
    });
  }

  /**
   * Reclama la expedición, ejecuta la simulación de combate por turnos y entrega las recompensas.
   */
  static async claimReward(userId: string, expeditionId: string) {
    return await prisma.$transaction(async (tx) => {
      const expedition = await tx.activeExpedition.findUnique({
        where: { id: expeditionId },
        include: { mission: true }
      });

      if (!expedition) throw new Error('Expedición no encontrada');
      if (expedition.userId !== userId) throw new Error('No tienes permiso para reclamar esta expedición');
      if (expedition.claimed) throw new Error('Esta expedición ya ha sido reclamada');

      const currentTime = new Date();
      if (currentTime < expedition.endTime) {
        const remainingSeconds = Math.ceil((expedition.endTime.getTime() - currentTime.getTime()) / 1000);
        throw new Error(`La expedición aún está en curso. Faltan ${remainingSeconds} segundos.`);
      }

      // 1. Obtener IDs de las unidades desplegadas
      let deployedIds: string[] = [];
      try {
        if (expedition.unitIds) {
          deployedIds = JSON.parse(expedition.unitIds);
        } else if (expedition.assignedUnitId) {
          deployedIds = [expedition.assignedUnitId];
        }
      } catch (e) {
        if (expedition.assignedUnitId) deployedIds = [expedition.assignedUnitId];
      }

      // 2. Cargar el escuadrón (con equipo) y las bonificaciones del campamento
      const units = await loadSquad(tx, userId, deployedIds, { checkAvailable: false });
      const camp = await loadCamp(tx, userId);
      const mission = expedition.mission;
      const user = await tx.user.findUnique({ where: { id: userId } });
      const foodHeals = user?.foodHeals ?? 0;

      // 3. El piloto automático juega el combate Contagio completo
      const state = buildState(units, mission, camp, randomSeed());
      const initial = JSON.parse(JSON.stringify({ units: state.units, doctor: state.doctor, activeId: state.activeId }));
      const { serumsUsed } = simulateContagion(state, foodHeals);
      if (serumsUsed > 0) await tx.user.update({ where: { id: userId }, data: { foodHeals: { decrement: serumsUsed } } });
      const victory = state.status === 'VICTORY';
      const { hpRemaining, damageTaken } = persistHp(units, state);
      // Registro para la repetición en el frontend
      const battleLog = { kind: 'contagion', missionTitle: mission.title, isBoss: mission.isBoss, initial, rounds: state.rounds };

      // 4. Recompensas, salud/experiencia de las unidades y progreso en el mapa
      const outcome = await applyBattleOutcome(tx, {
        userId,
        mission,
        units,
        victory,
        hpRemaining,
        damageTaken,
        infectedBy: finisherType(state),
        rounds: state.round - 1
      });
      const simulation = { victory, turns: state.round - 1, battleLog };

      // 11. Marcar expedición como reclamada con registro completo
      await tx.activeExpedition.update({
        where: { id: expeditionId },
        data: {
          claimed: true,
          wasVictory: simulation.victory,
          battleLog: JSON.stringify(simulation.battleLog),
          claimedRewards: JSON.stringify(outcome.rawRewards)
        }
      });

      return {
        expeditionId: expedition.id,
        victory: simulation.victory,
        turns: simulation.turns,
        battleLog: simulation.battleLog,
        rewards: outcome.rewards,
        storyResult: outcome.storyResult,
        updatedUnits: outcome.updatedUnits,
        user: outcome.user
      };
    });
  }

  /**
   * Obtiene las expediciones activas del usuario con cálculo de tiempo restante.
   */
  static async getUserExpeditions(userId: string) {
    const expeditions = await prisma.activeExpedition.findMany({
      where: { userId, claimed: false },
      include: {
        mission: true
      },
      orderBy: { startTime: 'desc' }
    });

    const now = new Date();

    return Promise.all(
      expeditions.map(async (exp) => {
        const isCompleted = now >= exp.endTime;
        const remainingSeconds = isCompleted ? 0 : Math.ceil((exp.endTime.getTime() - now.getTime()) / 1000);

        let deployedIds: string[] = [];
        try {
          if (exp.unitIds) deployedIds = JSON.parse(exp.unitIds);
          else if (exp.assignedUnitId) deployedIds = [exp.assignedUnitId];
        } catch {
          if (exp.assignedUnitId) deployedIds = [exp.assignedUnitId];
        }

        const deployedUnits = await prisma.userInventory.findMany({
          where: { id: { in: deployedIds } },
          include: { character: true }
        });

        return {
          id: exp.id,
          missionId: exp.missionId,
          mission: exp.mission,
          startTime: exp.startTime,
          endTime: exp.endTime,
          claimed: exp.claimed,
          wasVictory: exp.wasVictory,
          battleLog: exp.battleLog ? JSON.parse(exp.battleLog) : null,
          claimedRewards: exp.claimedRewards ? JSON.parse(exp.claimedRewards) : null,
          isCompleted,
          remainingSeconds,
          deployedUnits: deployedUnits.map((u) => ({
            id: u.id,
            name: u.character.name,
            diseaseType: u.character.diseaseType,
            level: u.level,
            currentHp: u.currentHp,
            maxHp: u.maxHp
          }))
        };
      })
    );
  }
}
