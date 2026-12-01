/* ==========================================================================
   Ascensión: los duplicados del gacha se convierten en fragmentos que
   suben estrellas (0-5) a un monstruo. Cada estrella desbloquea una mejora
   de combate. Lógica pura, sin base de datos.
   ========================================================================== */

export const MAX_STARS = 5;

/** Monedas por cada fragmento requerido al ascender */
export const COINS_PER_FRAGMENT = 200;

/** Gemas que da un duplicado cuando el monstruo ya tiene todas las estrellas */
export const GEMS_PER_MAXED_DUPLICATE = 10;

export interface StarBonus {
  star: number;
  pv: number;
  startLoad: number;
  dmg: number;
  maxLoad: number;
  label: string;
}

/** Mejora que desbloquea cada estrella (se acumulan) */
export const STAR_BONUSES: StarBonus[] = [
  { star: 1, pv: 1, startLoad: 0, dmg: 0, maxLoad: 0, label: '+1 PV máximo' },
  { star: 2, pv: 0, startLoad: 1, dmg: 0, maxLoad: 0, label: 'Empieza el combate con +1 de carga' },
  { star: 3, pv: 0, startLoad: 0, dmg: 1, maxLoad: 0, label: '+1 de daño al infectar' },
  { star: 4, pv: 1, startLoad: 0, dmg: 0, maxLoad: 0, label: '+1 PV máximo' },
  { star: 5, pv: 0, startLoad: 0, dmg: 0, maxLoad: 1, label: '+1 de carga máxima' }
];

/** Coste de subir desde `stars` a la siguiente estrella, o null si ya está al máximo. */
export function ascensionCost(stars: number): { fragments: number; coins: number } | null {
  if (stars >= MAX_STARS) return null;
  const fragments = stars + 1;
  return { fragments, coins: fragments * COINS_PER_FRAGMENT };
}

/** Suma de las mejoras de todas las estrellas alcanzadas. */
export function ascensionBonuses(stars: number) {
  const reached = STAR_BONUSES.filter((b) => b.star <= stars);
  return {
    pv: reached.reduce((s, b) => s + b.pv, 0),
    startLoad: reached.reduce((s, b) => s + b.startLoad, 0),
    dmg: reached.reduce((s, b) => s + b.dmg, 0),
    maxLoad: reached.reduce((s, b) => s + b.maxLoad, 0)
  };
}

/** Estado de ascensión que se envía al cliente para pintar el panel. */
export function ascensionInfo(stars: number, fragments: number) {
  const cost = ascensionCost(stars);
  return {
    stars,
    maxStars: MAX_STARS,
    fragments,
    nextCost: cost,
    nextBonus: STAR_BONUSES.find((b) => b.star === stars + 1)?.label ?? null,
    unlocked: STAR_BONUSES.filter((b) => b.star <= stars).map((b) => b.label)
  };
}

/**
 * Comprueba si se puede ascender. Devuelve el coste o lanza un error con un
 * mensaje pensado para el jugador.
 */
export function assertCanAscend(stars: number, fragments: number, coins: number) {
  const cost = ascensionCost(stars);
  if (!cost) throw new Error('Este espécimen ya ha alcanzado la ascensión máxima.');
  if (fragments < cost.fragments) {
    throw new Error(`Fragmentos insuficientes: necesitas ${cost.fragments} duplicados y tienes ${fragments}.`);
  }
  if (coins < cost.coins) throw new Error(`Monedas insuficientes: la ascensión cuesta ${cost.coins} monedas.`);
  return cost;
}
