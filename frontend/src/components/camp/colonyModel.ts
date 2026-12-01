/* ==========================================================================
   Modelo de la colonia isométrica
   --------------------------------------------------------------------------
   Proyección isométrica 2:1 "falsa" (estilo juegos de construcción de base):
   cada casilla de la rejilla (gx, gy) se dibuja como un rombo de TW × TH px.
   No hay WebGL: todo es SVG, igual que los monstruos.

   Evolución:
     · Cada instalación tiene 4 fases visuales según su nivel (1-2, 3-5, 6-8, 9-10).
     · La colonia entera tiene 4 etapas según la suma de niveles de las
       instalaciones: la isla crece y aparecen adornos nuevos.
   ========================================================================== */

export const TW = 96; // ancho de una casilla en px
export const TH = 48; // alto de una casilla en px

export interface Pt {
  x: number;
  y: number;
}

/** Casilla de la rejilla → punto de pantalla (z eleva hacia arriba) */
export function iso(gx: number, gy: number, z = 0): Pt {
  return { x: ((gx - gy) * TW) / 2, y: ((gx + gy) * TH) / 2 - z };
}

export const pts = (list: Pt[]) => list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

/** Rombo de suelo centrado en (gx, gy) con semiejes a × b casillas */
export function diamond(gx: number, gy: number, a = 0.5, b = a, z = 0): Pt[] {
  return [iso(gx - a, gy - b, z), iso(gx + a, gy - b, z), iso(gx + a, gy + b, z), iso(gx - a, gy + b, z)];
}

/* ---------------------------- Fases de edificio ---------------------------- */
export const TIER_STARTS = [1, 3, 6, 9] as const;
export const TIER_NAMES = ['Brote', 'Cultivo', 'Colonia', 'Ápice'] as const;

/** Fase visual (1-4) de una instalación según su nivel */
export function tierFor(level: number): 1 | 2 | 3 | 4 {
  if (level >= 9) return 4;
  if (level >= 6) return 3;
  if (level >= 3) return 2;
  return 1;
}
export const nextTierLevel = (level: number): number | null => TIER_STARTS.find((s) => s > level) ?? null;

/* ---------------------------- Etapas de colonia ---------------------------- */
export interface ColonyStage {
  stage: 1 | 2 | 3 | 4;
  name: string;
  /** Radio de la isla en casillas (la rejilla va de -radius a +radius) */
  radius: number;
  minLevel: number;
  unlocks: string;
}

export const COLONY_STAGES: ColonyStage[] = [
  { stage: 1, name: 'Cultivo incipiente', radius: 5, minLevel: 0, unlocks: 'Una pequeña isla de agar con setas y burbujas.' },
  { stage: 2, name: 'Colonia en expansión', radius: 6, minLevel: 10, unlocks: 'La placa se amplía, brotan cristales y un charco de caldo nutritivo.' },
  { stage: 3, name: 'Biofilm organizado', radius: 7, minLevel: 18, unlocks: 'Valla de hifas luminosas, farolas de esporas y más habitantes.' },
  { stage: 4, name: 'Megacolonia', radius: 8, minLevel: 28, unlocks: 'Árboles-hongo gigantes, borde dorado y esporas flotando.' }
];

export function colonyStageFor(colonyLevel: number): ColonyStage {
  let s = COLONY_STAGES[0];
  for (const st of COLONY_STAGES) if (colonyLevel >= st.minLevel) s = st;
  return s;
}

/* ---------------------------- Instalaciones ---------------------------- */
export interface BuildingPalette {
  main: string;
  light: string;
  deep: string;
  line: string;
}

export const BUILDING_PALETTES: Record<string, BuildingPalette> = {
  INFIRMARY: { main: '#34d399', light: '#d1fae5', deep: '#047857', line: '#052e22' },
  BIO_EXTRACTOR: { main: '#fbbf24', light: '#fef3c7', deep: '#b45309', line: '#3b1503' },
  TRAINING_DOJO: { main: '#fb7185', light: '#ffe4e6', deep: '#be123c', line: '#4c0519' },
  COMMAND_POST: { main: '#22d3ee', light: '#cffafe', deep: '#0e7490', line: '#082f3a' }
};
export const paletteFor = (type: string) => BUILDING_PALETTES[type] ?? BUILDING_PALETTES.COMMAND_POST;

/** Centro (en casillas) de la parcela 3×3 de cada instalación. La torre va detrás por ser la más alta. */
export const BUILDING_SLOTS: Record<string, { gx: number; gy: number }> = {
  COMMAND_POST: { gx: -4, gy: 0 }, // arriba-izquierda
  BIO_EXTRACTOR: { gx: 0, gy: -4 }, // arriba-derecha
  INFIRMARY: { gx: 0, gy: 4 }, // abajo-izquierda
  TRAINING_DOJO: { gx: 4, gy: 0 } // abajo-derecha
};
const FALLBACK_SLOTS = [
  { gx: -4, gy: 0 },
  { gx: 0, gy: -4 },
  { gx: 0, gy: 4 },
  { gx: 4, gy: 0 }
];
export const slotFor = (type: string, idx: number) => BUILDING_SLOTS[type] ?? FALLBACK_SLOTS[idx % 4];

/* ---------------------------- Aleatoriedad determinista ---------------------------- */
export function makeRng(seed: number) {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (min: number, max: number) => min + (max - min) * next(), int: (min: number, max: number) => Math.floor(min + (max - min + 1) * next()) };
}
