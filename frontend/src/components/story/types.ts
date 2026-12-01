/* Tipos del modo historia (lo que devuelve GET /story/worlds) */

export interface Province {
  id: string;
  title: string;
  description: string;
  order: number;
  difficulty: string;
  enemyName: string;
  enemyDiseaseType: string;
  doctorPv: number;
  doctorDmg: number;
  doctorDoses: number;
  doctorSpeed: number;
  personality: string;
  bossSkill: string;
  durationSeconds: number;
  rewardCoins: number;
  rewardGems: number;
  rewardResources: number;
  rewardFood: number;
  rewardExp: number;
  isBoss: boolean;
  regionKey: string;
  mapX: number;
  mapY: number;
  links: string[];
  isEntry: boolean;
  isUnlocked: boolean;
  isInfected: boolean;
  infectedBy: string | null;
  bestRounds: number | null;
}

export interface Continent {
  id: string;
  name: string;
  description: string;
  diseaseType: string;
  order: number;
  mapKey: string;
  isSecret: boolean;
  isUnlocked: boolean;
  isCompleted: boolean;
  infectedCount: number;
  totalProvinces: number;
  missions: Province[];
}

export const VACCINE: Record<string, string> = { VIRAL: 'antivirales', BACTERIAL: 'antibióticas', FUNGAL: 'antifúngicas' };
export const PERSONALITY: Record<string, string> = { cautious: 'Cauteloso', aggressive: 'Agresivo', calculating: 'Calculador', boss: 'Jefe de servicio' };
export const BOSS_SKILL: Record<string, string> = { quarantine: 'Cuarentena', broad: 'Amplio espectro', both: 'Cuarentena + Amplio espectro' };
