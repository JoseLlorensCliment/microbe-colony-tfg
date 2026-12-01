import { Mission, Prisma, TacticalBattle } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { applyBattleOutcome } from './battleOutcome';
import { StoryService } from './storyService';
import { CState, GUARD_LIMIT, MAX_ROUNDS, PlayerAction, RoundRecord, SKILLS, availableActions, doctorOdds, playRound } from './contagionEngine';
import { buildState, finisherType, loadCamp, loadSquad, persistHp, randomSeed } from './contagionSetup';

const ACTIONS: PlayerAction[] = ['incubate', 'infect', 'encyst', 'skill', 'serum', 'swap'];

/** Lo que se guarda en BD: el estado del motor y la información de la Torre de Mando */
interface Stored {
  engine: CState;
  insight: 0 | 1 | 2;
}

/**
 * Combate Contagio en directo: el servidor guarda el estado, elige la acción
 * del médico (sin ver la del jugador) y resuelve cada ronda.
 */
export class TacticalBattleService {
  static async start(userId: string, missionId: string, unitIds: string[]) {
    await StoryService.assertMissionUnlocked(userId, missionId);

    return prisma.$transaction(async (tx) => {
      const running = await tx.tacticalBattle.findFirst({ where: { userId, status: 'ACTIVE' } });
      if (running) throw new Error('Ya tienes un combate en curso. Termínalo o retírate antes de empezar otro.');

      const mission = await tx.mission.findUnique({ where: { id: missionId } });
      if (!mission) throw new Error('La provincia especificada no existe');

      const units = await loadSquad(tx, userId, unitIds, { checkAvailable: true });
      const camp = await loadCamp(tx, userId);
      const engine = buildState(units, mission, camp, randomSeed());
      const stored: Stored = { engine, insight: camp.insight };

      await tx.userInventory.updateMany({ where: { id: { in: unitIds } }, data: { isBusy: true } });
      const battle = await tx.tacticalBattle.create({
        data: { userId, missionId, unitIds: JSON.stringify(unitIds), state: JSON.stringify(stored) },
        include: { mission: true }
      });
      const user = await tx.user.findUnique({ where: { id: userId } });
      return this.toView(battle, stored, [], user?.foodHeals ?? 0);
    });
  }

  private static async finalize(tx: Prisma.TransactionClient, userId: string, mission: Mission, unitIds: string[], state: CState, fled: boolean) {
    const units = await loadSquad(tx, userId, unitIds, { checkAvailable: false });
    const { hpRemaining, damageTaken } = persistHp(units, state);
    const victory = state.status === 'VICTORY';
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
    return {
      victory,
      fled,
      turns: state.round - 1,
      rewards: outcome.rewards,
      storyResult: outcome.storyResult,
      updatedUnits: outcome.updatedUnits,
      user: outcome.user
    };
  }

  static async getActive(userId: string) {
    const battle = await prisma.tacticalBattle.findFirst({ where: { userId, status: 'ACTIVE' }, include: { mission: true }, orderBy: { createdAt: 'desc' } });
    if (!battle) return null;
    const stored = this.parse(battle.state);
    if (!stored) {
      // Combate guardado con el sistema antiguo: se cancela y se liberan las unidades
      await prisma.$transaction([
        prisma.tacticalBattle.update({ where: { id: battle.id }, data: { status: 'FLED' } }),
        prisma.userInventory.updateMany({ where: { id: { in: JSON.parse(battle.unitIds) } }, data: { isBusy: false } })
      ]);
      return null;
    }
    const user = await prisma.user.findUnique({ where: { id: userId } });
    return this.toView(battle, stored, [], user?.foodHeals ?? 0);
  }

  static async act(userId: string, battleId: string, body: { type: string; targetId?: string }) {
    return prisma.$transaction(async (tx) => {
      const battle = await tx.tacticalBattle.findUnique({ where: { id: battleId }, include: { mission: true } });
      if (!battle || battle.userId !== userId) throw new Error('Combate no encontrado');
      if (battle.status !== 'ACTIVE') throw new Error('Este combate ya ha terminado');
      const stored = this.parse(battle.state);
      if (!stored) throw new Error('Este combate pertenece al sistema anterior');
      const state = stored.engine;
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('Usuario no encontrado');

      const played: RoundRecord[] = [];
      let fled = false;
      if (body.type === 'flee') {
        fled = true;
        state.status = 'DEFEAT';
      } else {
        if (!ACTIONS.includes(body.type as PlayerAction)) throw new Error('Acción no válida');
        played.push(playRound(state, { action: body.type as PlayerAction, targetId: body.targetId }, user.foodHeals));
        if (body.type === 'serum') {
          await tx.user.update({ where: { id: userId }, data: { foodHeals: { decrement: 1 } } });
          user.foodHeals -= 1;
        }
      }

      let result: any = null;
      let status: string = state.status;
      if (state.status !== 'ACTIVE') {
        status = fled ? 'FLED' : state.status;
        result = await this.finalize(tx, userId, battle.mission, JSON.parse(battle.unitIds), state, fled);
        user.foodHeals = result.user.foodHeals;
      }
      // Sólo guardamos las últimas rondas para no inflar la fila
      state.rounds = state.rounds.slice(-12);

      const saved = await tx.tacticalBattle.update({
        where: { id: battle.id },
        data: { state: JSON.stringify(stored), status, result: result ? JSON.stringify(result) : undefined },
        include: { mission: true }
      });
      return this.toView(saved, stored, played, user.foodHeals, result);
    });
  }

  private static parse(raw: string): Stored | null {
    try {
      const v = JSON.parse(raw);
      return v && v.engine && Array.isArray(v.engine.units) ? v : null;
    } catch {
      return null;
    }
  }

  /** Vista para la interfaz. Nunca incluye la próxima acción del médico, sólo sus probabilidades si la Torre de Mando lo permite. */
  private static toView(battle: TacticalBattle & { mission: Mission }, stored: Stored, played: RoundRecord[], foodHeals: number, result: any = null) {
    const s = stored.engine;
    const d = s.doctor;
    const active = s.status === 'ACTIVE';
    let odds: Record<string, number> | null = null;
    let likely: string | null = null;
    if (active && stored.insight > 0) {
      const o = doctorOdds(s) as Record<string, number>;
      likely = Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      if (stored.insight === 2) odds = o;
    }
    return {
      id: battle.id,
      status: battle.status,
      mission: {
        id: battle.mission.id,
        title: battle.mission.title,
        enemyName: battle.mission.enemyName,
        enemyDiseaseType: battle.mission.enemyDiseaseType,
        isBoss: battle.mission.isBoss,
        difficulty: battle.mission.difficulty
      },
      round: s.round,
      maxRounds: MAX_ROUNDS,
      guardLimit: GUARD_LIMIT,
      activeId: s.activeId,
      units: s.units.map((u) => ({ ...u, skill: SKILLS[u.diseaseType] })),
      doctor: {
        name: d.name,
        diseaseType: d.diseaseType,
        pv: d.pv,
        maxPv: d.maxPv,
        dmg: d.dmg,
        doses: d.doses,
        maxDoses: d.maxDoses,
        guardStreak: d.guardStreak,
        speed: d.speed,
        personality: d.personality,
        isBoss: d.isBoss,
        bossSkill: d.bossSkill,
        skillReady: d.isBoss && d.bossSkill !== 'none' && d.skillCooldown <= 0,
        seed: d.seed
      },
      quarantine: s.quarantine,
      available: active ? availableActions(s, foodHeals) : null,
      serumsLeft: Math.max(0, Math.min(s.maxSerums - s.serumsUsed, foodHeals)),
      insight: stored.insight,
      likely,
      odds,
      rounds: played,
      history: s.rounds.slice(-8).map((r) => r.text),
      result: result ?? (battle.result ? JSON.parse(battle.result) : null)
    };
  }
}
