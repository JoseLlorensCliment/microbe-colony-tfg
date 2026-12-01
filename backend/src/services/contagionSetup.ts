import { BuildingType, Mission, Prisma } from '@prisma/client';
import { CState, BossSkill, Personality, createContagion } from './contagionEngine';
import { CampBonuses, campBonuses, fighterStats, hpFromPv } from './contagionStats';
import { InventoryUnitWithGear } from './battleOutcome';

/* ==========================================================================
   Puente entre la base de datos y el motor Contagio: carga el escuadrón con
   su equipo, aplica las bonificaciones del campamento y crea al médico de
   la provincia. Lo comparten el combate en directo y las expediciones.
   ========================================================================== */

export async function loadCamp(tx: Prisma.TransactionClient, userId: string): Promise<CampBonuses> {
  const rows = await tx.userBuilding.findMany({ where: { userId }, include: { building: true } });
  const lvl = (t: BuildingType) => rows.find((r) => r.building.type === t)?.level ?? 1;
  return campBonuses({ dojo: lvl(BuildingType.TRAINING_DOJO), infirmary: lvl(BuildingType.INFIRMARY), command: lvl(BuildingType.COMMAND_POST) });
}

export async function loadSquad(tx: Prisma.TransactionClient, userId: string, unitIds: string[], opts: { checkAvailable: boolean }) {
  if (!Array.isArray(unitIds) || unitIds.length === 0) throw new Error('Debes seleccionar al menos 1 monstruo');
  if (unitIds.length > 3) throw new Error('El escuadrón máximo es de 3 monstruos');
  if (new Set(unitIds).size !== unitIds.length) throw new Error('No puedes repetir monstruo en el escuadrón');
  const units = await tx.userInventory.findMany({
    where: { id: { in: unitIds }, userId },
    include: { character: true, equippedItems: { include: { item: true } } }
  });
  if (units.length !== unitIds.length) throw new Error('Algunas unidades no existen o no te pertenecen');
  if (opts.checkAvailable) {
    for (const u of units) {
      if (u.isBusy) throw new Error(`${u.character.name} ya está ocupado en otra misión`);
      if (u.currentHp <= 0) throw new Error(`${u.character.name} está debilitado. Cúralo en la enfermería antes de combatir.`);
    }
  }
  // Respetar el orden elegido por el jugador (el primero sale a combatir)
  return unitIds.map((id) => units.find((u) => u.id === id)!) as InventoryUnitWithGear[];
}

export function buildState(units: InventoryUnitWithGear[], mission: Mission, camp: CampBonuses, seed: number): CState {
  const fighters = units.map((u) => {
    const st = fighterStats(
      {
        level: u.level,
        rarity: u.character.rarity,
        baseAttack: u.character.baseAttack,
        baseSpeed: u.character.baseSpeed,
        diseaseType: u.character.diseaseType,
        currentHp: u.currentHp,
        maxHp: u.maxHp,
        items: u.equippedItems.map((e) => e.item),
        stars: u.stars
      },
      camp
    );
    return {
      id: u.id,
      name: u.character.name,
      diseaseType: u.character.diseaseType,
      level: u.level,
      maxPv: st.maxPv,
      pv: st.pv,
      dmg: st.dmg,
      speed: st.speed,
      maxLoad: st.maxLoad,
      load: st.load,
      seed: u.seed || u.id,
      rarity: u.character.rarity
    };
  });
  return createContagion(
    fighters,
    {
      name: mission.enemyName,
      diseaseType: mission.enemyDiseaseType,
      maxPv: mission.enemyHp,
      pv: mission.enemyHp,
      dmg: mission.enemyAttack,
      speed: mission.enemySpeed,
      maxDoses: mission.enemyDefense,
      doses: mission.isBoss ? 1 : 0,
      personality: (mission.personality as Personality) || 'calculating',
      isBoss: mission.isBoss,
      bossSkill: (mission.bossSkill as BossSkill) || 'none',
      seed: mission.regionKey || mission.id
    },
    { maxSerums: camp.maxSerums, seed }
  );
}

/** PV restantes → salud persistente, y daño recibido para el resumen */
export function persistHp(units: InventoryUnitWithGear[], state: CState) {
  const hpRemaining: Record<string, number> = {};
  const damageTaken: Record<string, number> = {};
  for (const u of units) {
    const f = state.units.find((x) => x.id === u.id);
    hpRemaining[u.id] = f ? hpFromPv(f.pv, f.maxPv, u.maxHp) : u.currentHp;
    damageTaken[u.id] = Math.max(0, u.currentHp - hpRemaining[u.id]);
  }
  return { hpRemaining, damageTaken };
}

/** Cepa del monstruo que estaba en combate al caer el médico */
export const finisherType = (state: CState) => state.units.find((u) => u.id === state.activeId)?.diseaseType ?? state.units[0]?.diseaseType ?? 'VIRAL';

export const randomSeed = () => (Math.random() * 2 ** 31) | 0;
