/* ==========================================================================
   Efectos de sonido sintetizados (Web Audio API)
   --------------------------------------------------------------------------
   Todos los sonidos se generan en el momento con osciladores y ruido, al
   estilo de los videojuegos clásicos de 8/16 bits: no hay ficheros de audio
   que descargar ni dependencias. El volumen y el silencio se guardan en el
   navegador del jugador.

   Uso:
     sfx('coin')                         → reproduce un sonido
     <button data-sfx="confirm">         → sonido al pulsar (ver installClickSounds)
     <button data-sfx="none">            → botón mudo (su lógica ya suena)
   ========================================================================== */

export type Sfx =
  | 'click'
  | 'select'
  | 'confirm'
  | 'back'
  | 'error'
  | 'pop'
  | 'zoom'
  | 'coin'
  | 'levelup'
  | 'upgrade'
  | 'heal'
  | 'equip'
  | 'purchase'
  | 'gacha'
  | 'rare'
  | 'legendary'
  | 'incubate'
  | 'infect'
  | 'shield'
  | 'block'
  | 'hit'
  | 'hurt'
  | 'clash'
  | 'faint'
  | 'swap'
  | 'reveal'
  | 'alarm'
  | 'victory'
  | 'defeat';

const MUTE_KEY = 'mc_sfx_muted';
const VOL_KEY = 'mc_sfx_volume';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* almacenamiento no disponible: el ajuste dura sólo esta sesión */
  }
};

let muted = read(MUTE_KEY) === '1';
let volume = Number(read(VOL_KEY) ?? '0.6') || 0.6;
const listeners = new Set<() => void>();

export const isMuted = () => muted;
export const getVolume = () => volume;
export function setMuted(m: boolean) {
  muted = m;
  write(MUTE_KEY, m ? '1' : '0');
  listeners.forEach((l) => l());
}
export function setVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  write(VOL_KEY, String(volume));
  if (master) master.gain.value = volume * 0.5;
  listeners.forEach((l) => l());
}
export const onSfxSettings = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume * 0.5;
    // Compresor suave para que los sonidos que se solapan no saturen
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/* ---------------------------- Primitivas ---------------------------- */
interface ToneOpts {
  freq: number;
  to?: number; // glissando hasta esta frecuencia
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  attack?: number;
  vibrato?: number; // Hz
}
function tone(o: ToneOpts) {
  const c = ctx!;
  const t = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.dur);
  if (o.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = o.vibrato;
    lg.gain.value = o.freq * 0.03;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + o.dur);
  }
  const v = o.vol ?? 0.25;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(g).connect(master!);
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

interface NoiseOpts {
  dur: number;
  vol?: number;
  delay?: number;
  filter?: BiquadFilterType;
  freq?: number;
  to?: number;
  q?: number;
}
function noise(o: NoiseOpts) {
  const c = ctx!;
  const t = c.currentTime + (o.delay ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = o.filter ?? 'lowpass';
  f.frequency.setValueAtTime(o.freq ?? 2000, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(o.vol ?? 0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t);
  src.stop(t + o.dur + 0.02);
}

const arp = (notes: number[], step: number, o: Omit<ToneOpts, 'freq' | 'delay'> & { delay?: number }) =>
  notes.forEach((n, i) => tone({ ...o, freq: n, delay: (o.delay ?? 0) + i * step }));

// Notas (Hz)
const N = { C4: 261.6, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, E6: 1318.5, G6: 1568 };

/* ---------------------------- Catálogo ---------------------------- */
const SOUNDS: Record<Sfx, () => void> = {
  // Interfaz
  click: () => tone({ freq: 720, to: 560, dur: 0.05, type: 'square', vol: 0.12 }),
  select: () => arp([N.E5, N.A5], 0.045, { dur: 0.07, type: 'square', vol: 0.11 }),
  confirm: () => arp([N.C5, N.E5, N.G5], 0.05, { dur: 0.09, type: 'square', vol: 0.12 }),
  back: () => arp([N.G5, N.D5], 0.05, { dur: 0.07, type: 'triangle', vol: 0.18 }),
  error: () => {
    tone({ freq: 160, dur: 0.09, type: 'square', vol: 0.13 });
    tone({ freq: 150, dur: 0.12, type: 'square', vol: 0.13, delay: 0.11 });
  },
  pop: () => tone({ freq: 380, to: 980, dur: 0.09, type: 'sine', vol: 0.3 }),
  zoom: () => {
    noise({ dur: 0.35, filter: 'bandpass', freq: 400, to: 2400, q: 2, vol: 0.18 });
    tone({ freq: 220, to: 440, dur: 0.3, type: 'sine', vol: 0.08 });
  },

  // Recursos y progreso
  coin: () => {
    tone({ freq: N.B5, dur: 0.07, type: 'square', vol: 0.14 });
    tone({ freq: N.E6, dur: 0.32, type: 'square', vol: 0.14, delay: 0.07 });
  },
  levelup: () => {
    arp([N.C5, N.E5, N.G5, N.C6], 0.07, { dur: 0.12, type: 'square', vol: 0.12 });
    tone({ freq: N.E6, dur: 0.45, type: 'triangle', vol: 0.2, delay: 0.3, vibrato: 7 });
  },
  upgrade: () => {
    [0, 0.12, 0.24].forEach((d) => noise({ dur: 0.07, filter: 'bandpass', freq: 1800, q: 3, vol: 0.35, delay: d }));
    tone({ freq: N.G4, to: N.G5, dur: 0.35, type: 'square', vol: 0.1, delay: 0.32 });
    arp([N.C6, N.E6, N.G6], 0.06, { dur: 0.15, type: 'triangle', vol: 0.15, delay: 0.62 });
  },
  heal: () => arp([N.C5, N.E5, N.G5, N.C6], 0.06, { dur: 0.3, type: 'sine', vol: 0.18, vibrato: 6 }),
  equip: () => {
    noise({ dur: 0.08, filter: 'highpass', freq: 3000, vol: 0.2 });
    tone({ freq: 1200, to: 1600, dur: 0.12, type: 'triangle', vol: 0.15, delay: 0.03 });
  },
  purchase: () => {
    tone({ freq: N.B5, dur: 0.06, type: 'square', vol: 0.12 });
    tone({ freq: N.E6, dur: 0.12, type: 'square', vol: 0.12, delay: 0.06 });
    tone({ freq: N.B5, dur: 0.06, type: 'square', vol: 0.12, delay: 0.2 });
    tone({ freq: N.E6, dur: 0.28, type: 'square', vol: 0.12, delay: 0.26 });
  },
  gacha: () => {
    tone({ freq: 180, to: 1400, dur: 1.2, type: 'sawtooth', vol: 0.07 });
    noise({ dur: 1.2, filter: 'bandpass', freq: 300, to: 5000, q: 1.5, vol: 0.12 });
    [0.3, 0.55, 0.75, 0.9, 1.02, 1.12].forEach((d, i) => tone({ freq: 1400 + i * 180, dur: 0.06, type: 'triangle', vol: 0.08, delay: d }));
  },
  rare: () => arp([N.E5, N.G5, N.B5, N.E6], 0.07, { dur: 0.22, type: 'triangle', vol: 0.18 }),
  legendary: () => {
    arp([N.C5, N.E5, N.G5, N.C6, N.E6, N.G6], 0.08, { dur: 0.25, type: 'square', vol: 0.1 });
    tone({ freq: N.C6, dur: 1.1, type: 'triangle', vol: 0.2, delay: 0.5, vibrato: 6 });
    tone({ freq: N.G5, dur: 1.1, type: 'triangle', vol: 0.15, delay: 0.5, vibrato: 6 });
  },

  // Combate Contagio
  incubate: () => [0, 0.08, 0.16].forEach((d, i) => tone({ freq: 260 + i * 90, to: 520 + i * 140, dur: 0.08, type: 'sine', vol: 0.25, delay: d })),
  infect: () => {
    noise({ dur: 0.22, filter: 'lowpass', freq: 3000, to: 300, vol: 0.35 });
    tone({ freq: 520, to: 90, dur: 0.22, type: 'sawtooth', vol: 0.12 });
  },
  shield: () => {
    tone({ freq: 440, to: 880, dur: 0.18, type: 'triangle', vol: 0.2 });
    tone({ freq: 660, to: 1320, dur: 0.22, type: 'sine', vol: 0.12, delay: 0.03 });
  },
  block: () => {
    tone({ freq: 1760, dur: 0.18, type: 'triangle', vol: 0.18 });
    tone({ freq: 2637, dur: 0.25, type: 'sine', vol: 0.1, delay: 0.01 });
    noise({ dur: 0.05, filter: 'highpass', freq: 4000, vol: 0.2 });
  },
  hit: () => {
    noise({ dur: 0.14, filter: 'lowpass', freq: 1600, to: 200, vol: 0.5 });
    tone({ freq: 160, to: 55, dur: 0.16, type: 'square', vol: 0.18 });
  },
  hurt: () => {
    tone({ freq: 420, to: 140, dur: 0.2, type: 'square', vol: 0.14 });
    noise({ dur: 0.1, filter: 'bandpass', freq: 900, vol: 0.25 });
  },
  clash: () => {
    noise({ dur: 0.3, filter: 'bandpass', freq: 2500, to: 600, q: 2, vol: 0.45 });
    tone({ freq: 880, to: 220, dur: 0.25, type: 'square', vol: 0.12 });
    tone({ freq: 1320, to: 330, dur: 0.25, type: 'square', vol: 0.08, delay: 0.02 });
  },
  faint: () => tone({ freq: 600, to: 60, dur: 0.7, type: 'square', vol: 0.12 }),
  swap: () => noise({ dur: 0.28, filter: 'bandpass', freq: 600, to: 3200, q: 3, vol: 0.3 }),
  reveal: () => {
    noise({ dur: 0.06, filter: 'highpass', freq: 2500, vol: 0.2 });
    noise({ dur: 0.06, filter: 'highpass', freq: 2500, vol: 0.2, delay: 0.08 });
  },
  alarm: () => [0, 0.22].forEach((d) => tone({ freq: 880, to: 620, dur: 0.2, type: 'sawtooth', vol: 0.08, delay: d })),
  victory: () => {
    arp([N.G4, N.C5, N.E5, N.G5], 0.11, { dur: 0.14, type: 'square', vol: 0.12 });
    tone({ freq: N.E5, dur: 0.12, type: 'square', vol: 0.12, delay: 0.48 });
    tone({ freq: N.G5, dur: 0.7, type: 'square', vol: 0.12, delay: 0.6, vibrato: 6 });
    tone({ freq: N.C5, dur: 0.7, type: 'triangle', vol: 0.2, delay: 0.6 });
  },
  defeat: () => arp([N.G4, 370, 349.2, N.E4 * 0.9], 0.22, { dur: 0.3, type: 'triangle', vol: 0.22 })
};

let last: Record<string, number> = {};

/** Reproduce un efecto (ignorado si el jugador ha silenciado el juego) */
export function sfx(name: Sfx) {
  if (muted) return;
  const c = audio();
  if (!c || !master) return;
  // Evita que el mismo sonido se dispare dos veces en el mismo instante
  const now = performance.now();
  if (now - (last[name] ?? 0) < 35) return;
  last[name] = now;
  try {
    SOUNDS[name]();
  } catch {
    /* el audio nunca debe romper la partida */
  }
}

/* ---------------------------- Sonido automático en cada clic ---------------------------- */
const CLICKABLE = 'button, a[href], [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"], select, [data-sfx]';

/** Elige el sonido de un elemento: data-sfx manda; si no, se deduce de su estilo */
function soundFor(el: Element): Sfx | 'none' {
  const explicit = el.getAttribute('data-sfx');
  if (explicit) return explicit as Sfx | 'none';
  const cls = el.getAttribute('class') ?? '';
  const label = (el.getAttribute('aria-label') ?? el.getAttribute('title') ?? '').toLowerCase();
  if (/cerrar|cancelar|volver|minimizar/.test(label)) return 'back';
  if (/\bbtn-(bio|gold)\b/.test(cls)) return 'confirm';
  if (/\bbtn-danger\b/.test(cls)) return 'alarm';
  if (/\bbtn-ghost\b/.test(cls)) return 'select';
  return 'click';
}

/**
 * Engancha un único listener global: cualquier botón suena al pulsarlo y los
 * botones deshabilitados emiten un "error" para que se note que no se puede.
 */
export function installClickSounds() {
  const onDown = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.(CLICKABLE);
    if (el && (el as HTMLButtonElement).disabled) sfx('error');
  };
  const onClick = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.(CLICKABLE);
    if (!el || (el as HTMLButtonElement).disabled) return;
    const s = soundFor(el);
    if (s !== 'none') sfx(s);
  };
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('click', onClick, true);
  return () => {
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('click', onClick, true);
  };
}
