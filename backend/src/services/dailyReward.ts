/* ==========================================================================
   Recompensa diaria con racha: un ciclo de 7 días que se reinicia si el
   jugador deja pasar un día sin cobrarla. Lógica pura, sin base de datos.
   Los días se cuentan en la hora de España para que el cambio de día
   coincida con la medianoche de los jugadores.
   ========================================================================== */

export const GAME_TIME_ZONE = 'Europe/Madrid';
export const CYCLE_LENGTH = 7;

export interface DailyRewardBundle {
  coins: number;
  gems: number;
  campResources: number;
  foodHeals: number;
  expBoosters: number;
  freePacks: number;
}

const EMPTY: DailyRewardBundle = { coins: 0, gems: 0, campResources: 0, foodHeals: 0, expBoosters: 0, freePacks: 0 };

/** Recompensa de cada día del ciclo (índice 0 = día 1). El día 7 da un sobre gratis. */
export const DAILY_REWARDS: DailyRewardBundle[] = [
  { ...EMPTY, coins: 200 },
  { ...EMPTY, coins: 100, foodHeals: 1 },
  { ...EMPTY, gems: 20 },
  { ...EMPTY, coins: 150, campResources: 40 },
  { ...EMPTY, expBoosters: 1 },
  { ...EMPTY, gems: 30 },
  { ...EMPTY, freePacks: 1 }
];

/** Día natural ('AAAA-MM-DD') de una fecha en la zona horaria del juego. */
export function dayKey(date: Date, timeZone = GAME_TIME_ZONE): string {
  // en-CA formatea como AAAA-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Días naturales entre dos claves 'AAAA-MM-DD' (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Día del ciclo (1-7) que corresponde a una racha. */
export function cycleDay(streak: number): number {
  return ((Math.max(1, streak) - 1) % CYCLE_LENGTH) + 1;
}

export interface DailyStatus {
  canClaim: boolean;
  /** Racha vigente (0 si se ha perdido o nunca se ha cobrado) */
  streak: number;
  /** Día del ciclo que se cobraría ahora, o el siguiente si ya se cobró hoy */
  nextCycleDay: number;
  /** Racha que tendrá el jugador tras cobrar hoy */
  streakIfClaimed: number;
  nextReward: DailyRewardBundle;
  rewards: DailyRewardBundle[];
}

/**
 * Estado de la recompensa diaria.
 * - Si ya se cobró hoy, no se puede volver a cobrar.
 * - Si se cobró ayer, la racha continúa; si pasó más de un día, vuelve a empezar.
 */
export function dailyStatus(lastClaimAt: Date | null, streak: number, now: Date): DailyStatus {
  const today = dayKey(now);
  const gap = lastClaimAt ? daysBetween(dayKey(lastClaimAt), today) : Infinity;

  const claimedToday = gap === 0;
  const continues = gap === 1;
  const currentStreak = claimedToday || continues ? streak : 0;
  const streakIfClaimed = claimedToday ? streak : continues ? streak + 1 : 1;
  const nextCycleDay = cycleDay(claimedToday ? streak + 1 : streakIfClaimed);

  return {
    canClaim: !claimedToday,
    streak: currentStreak,
    nextCycleDay,
    streakIfClaimed,
    nextReward: DAILY_REWARDS[nextCycleDay - 1],
    rewards: DAILY_REWARDS
  };
}
