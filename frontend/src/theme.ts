// Fuente única de verdad para los colores y textos de tipos de patógeno y rarezas.
// Todas las vistas leen de aquí para que un mismo tipo se vea igual en toda la app.

export type DiseaseType = 'VIRAL' | 'BACTERIAL' | 'FUNGAL';
export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export interface TypeMeta {
  label: string;
  short: string;
  hex: string;
  /** Clases Tailwind para insignias (fondo + texto + borde) */
  badge: string;
  text: string;
  beats: DiseaseType;
  weakTo: DiseaseType;
  flavor: string;
}

export const TYPE_META: Record<DiseaseType, TypeMeta> = {
  VIRAL: {
    label: 'Viral',
    short: 'VIR',
    hex: '#fb7185',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
    text: 'text-rose-300',
    beats: 'FUNGAL',
    weakTo: 'BACTERIAL',
    flavor: 'Infiltración y lisis celular'
  },
  BACTERIAL: {
    label: 'Bacteriano',
    short: 'BAC',
    hex: '#22d3ee',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40',
    text: 'text-cyan-300',
    beats: 'VIRAL',
    weakTo: 'FUNGAL',
    flavor: 'Pared de peptidoglicano y bloqueo de fagos'
  },
  FUNGAL: {
    label: 'Fúngico',
    short: 'FUN',
    hex: '#c084fc',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-400/40',
    text: 'text-purple-300',
    beats: 'BACTERIAL',
    weakTo: 'VIRAL',
    flavor: 'Micotoxinas y antibióticos naturales'
  }
};

export interface RarityMeta {
  label: string;
  hex: string;
  badge: string;
  text: string;
  /** Orden para ordenaciones y para decidir detalles extra en el avatar */
  tier: number;
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  COMMON: { label: 'Común', hex: '#81999f', badge: 'bg-slate-500/15 text-slate-300 border-slate-400/30', text: 'text-slate-300', tier: 0 },
  RARE: { label: 'Raro', hex: '#38bdf8', badge: 'bg-sky-500/15 text-sky-300 border-sky-400/40', text: 'text-sky-300', tier: 1 },
  EPIC: { label: 'Épico', hex: '#d946ef', badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/40', text: 'text-fuchsia-300', tier: 2 },
  LEGENDARY: { label: 'Legendario', hex: '#fbbf24', badge: 'bg-amber-400/15 text-amber-300 border-amber-400/50', text: 'text-amber-300', tier: 3 }
};

export const typeMeta = (t?: string): TypeMeta => TYPE_META[(t as DiseaseType)] ?? TYPE_META.VIRAL;
export const rarityMeta = (r?: string): RarityMeta => RARITY_META[(r as Rarity)] ?? RARITY_META.COMMON;
