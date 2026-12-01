import { BuildingType } from '@prisma/client';

/* Fórmulas puras del campamento (sin acceso a BD) para poder probarlas de forma aislada */

/** Factor de crecimiento del coste de mejora por cada nivel */
export const UPGRADE_COST_GROWTH = 1.5;

export interface Production {
  coins: number;
  resources: number;
  food: number;
}

/** Coste de subir un edificio desde `level` al siguiente nivel. */
export function upgradeCost(base: { baseCostResources: number; baseCostCoins: number }, level: number) {
  const factor = Math.pow(UPGRADE_COST_GROWTH, level - 1);
  return {
    resources: Math.round(base.baseCostResources * factor),
    coins: Math.round(base.baseCostCoins * factor)
  };
}

/** Minutos transcurridos desde la última recolección (nunca negativos). */
export function elapsedMinutesSince(lastCollectedAt: Date, now: Date): number {
  return Math.max(0, (now.getTime() - new Date(lastCollectedAt).getTime()) / (1000 * 60));
}

/**
 * Producción pasiva acumulada por un edificio.
 * - Extractor de biomasa: 5 recursos y 15 monedas por nivel cada 10 min (tope 8 h).
 * - Enfermería: 1 ración por nivel cada 30 min (tope 16 h).
 */
export function pendingProduction(type: BuildingType, level: number, elapsedMinutes: number): Production {
  if (type === BuildingType.BIO_EXTRACTOR) {
    const cycles = Math.min(48, Math.floor(elapsedMinutes / 10));
    return { coins: cycles * 15 * level, resources: cycles * 5 * level, food: 0 };
  }
  if (type === BuildingType.INFIRMARY) {
    const cycles = Math.min(32, Math.floor(elapsedMinutes / 30));
    return { coins: 0, resources: 0, food: cycles * level };
  }
  return { coins: 0, resources: 0, food: 0 };
}
