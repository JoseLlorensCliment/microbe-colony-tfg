import { DiseaseType } from '@prisma/client';
import { ascensionBonuses } from './ascension';

/* ==========================================================================
   Traducción de la progresión (nivel, rareza, equipo y base) a las
   estadísticas del combate Contagio, donde todo son números pequeños.
   Lógica pura: así se puede probar y explicar en la memoria del TFG.
   ========================================================================== */

export interface UnitStatInput {
  level: number;
  rarity: string;
  baseAttack: number;
  baseSpeed: number;
  diseaseType: DiseaseType;
  currentHp: number;
  maxHp: number;
  items: { bonusAttack: number; bonusDefense: number; bonusHp: number }[];
  /** Estrellas de ascensión (0-5) */
  stars?: number;
}

export interface CampLevels {
  dojo: number; // Incubadora de entrenamiento
  infirmary: number; // Enfermería
  command: number; // Torre de mando
}

export interface CampBonuses {
  startLoad: number;
  maxLoadBonus: number;
  maxSerums: number;
  /** 0: sin información · 1: acción más probable del médico · 2: porcentajes exactos */
  insight: 0 | 1 | 2;
}

const RARITY_PV: Record<string, number> = { COMMON: 3, RARE: 3, EPIC: 4, LEGENDARY: 5 };
const MAX_PV = 10;
const MAX_DMG = 5;
const BASE_LOAD = 3;

export function campBonuses(c: CampLevels): CampBonuses {
  return {
    startLoad: (c.dojo >= 3 ? 1 : 0) + (c.dojo >= 9 ? 1 : 0),
    maxLoadBonus: c.dojo >= 6 ? 1 : 0,
    maxSerums: 1 + (c.infirmary >= 4 ? 1 : 0) + (c.infirmary >= 8 ? 1 : 0),
    insight: c.command >= 6 ? 2 : c.command >= 3 ? 1 : 0
  };
}

export interface FighterStats {
  maxPv: number;
  pv: number;
  dmg: number;
  speed: number;
  maxLoad: number;
  load: number;
  /** Desglose para enseñar al jugador de dónde sale cada número */
  breakdown: { pv: string[]; dmg: string[] };
}

export function fighterStats(u: UnitStatInput, camp: CampBonuses): FighterStats {
  const pvParts: string[] = [];
  const dmgParts: string[] = [];

  let maxPv = RARITY_PV[u.rarity] ?? 3;
  pvParts.push(`${maxPv} base (${u.rarity.toLowerCase()})`);
  const lvlPv = Math.min(3, Math.floor((u.level - 1) / 5));
  if (lvlPv) pvParts.push(`+${lvlPv} nivel`);
  maxPv += lvlPv;

  let dmg = 1 + (u.baseAttack >= 100 ? 1 : 0);
  dmgParts.push(`${dmg} base`);
  if (u.level >= 20) {
    dmg += 1;
    dmgParts.push('+1 nivel 20');
  }

  let extraLoad = 0;
  for (const it of u.items) {
    if (it.bonusAttack >= 60) {
      dmg += 2;
      dmgParts.push('+2 arma');
    } else if (it.bonusAttack >= 30) {
      dmg += 1;
      dmgParts.push('+1 arma');
    } else if (it.bonusAttack > 0) {
      extraLoad += 1; // armas ligeras: empiezas con carga
    }
    const armor = (it.bonusDefense >= 30 ? 2 : it.bonusDefense > 0 ? 1 : 0) + (it.bonusHp >= 30 ? 1 : 0);
    if (armor) {
      maxPv += armor;
      pvParts.push(`+${armor} armadura`);
    }
  }
  const asc = ascensionBonuses(u.stars ?? 0);
  if (asc.pv) {
    maxPv += asc.pv;
    pvParts.push(`+${asc.pv} ascensión`);
  }
  if (asc.dmg) {
    dmg += asc.dmg;
    dmgParts.push(`+${asc.dmg} ascensión`);
  }

  maxPv = Math.min(MAX_PV, maxPv);
  dmg = Math.min(MAX_DMG, dmg);

  const maxLoad = BASE_LOAD + camp.maxLoadBonus + asc.maxLoad;
  const pv = u.currentHp <= 0 ? 0 : Math.max(1, Math.ceil((maxPv * Math.min(u.currentHp, u.maxHp)) / Math.max(1, u.maxHp)));

  return {
    maxPv,
    pv,
    dmg,
    speed: u.baseSpeed + u.level * 2,
    maxLoad,
    load: Math.min(maxLoad, camp.startLoad + extraLoad + asc.startLoad),
    breakdown: { pv: pvParts, dmg: dmgParts }
  };
}

/** Convierte los PV que le quedan tras el combate a la salud persistente del monstruo */
export function hpFromPv(pvLeft: number, maxPv: number, maxHp: number): number {
  if (pvLeft <= 0) return 0;
  if (pvLeft >= maxPv) return maxHp;
  return Math.max(1, Math.round((maxHp * pvLeft) / maxPv));
}
