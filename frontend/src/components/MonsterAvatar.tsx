import React, { useId, useMemo, useRef } from 'react';
import { typeMeta, rarityMeta } from '../theme';

/* ==========================================================================
   Generador procedural de microbios (SVG vectorial determinista por semilla)
   --------------------------------------------------------------------------
   Cada semilla produce siempre el mismo monstruo. La anatomía depende del
   tipo de patógeno y los detalles extra dependen de la rareza:

     VIRAL      → coronavirus con espículas, bacteriófago o virión espinoso
     BACTERIAL  → bacilo con flagelos, coco con pili o cadena de estreptococos
     FUNGAL     → seta, bejín que suelta esporas o moho con hifas

   Al ser SVG + CSS no consume contextos WebGL, así que se pueden pintar
   cientos de avatares a la vez (inventario, escuadrones, chat...).
   ========================================================================== */

interface MonsterAvatarProps {
  seed: string;
  diseaseType?: 'VIRAL' | 'BACTERIAL' | 'FUNGAL' | string;
  rarity?: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | string;
  /** Tamaño predefinido o lado en píxeles */
  size?: 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
  animated?: boolean;
  actionState?: 'idle' | 'attack' | 'hit' | 'victory';
  showBadge?: boolean;
  /** Sin placa de fondo ni marco (para colocarlo sobre escenas propias) */
  frameless?: boolean;
}

const SIZES = { sm: 72, md: 130, lg: 190, xl: 270 } as const;

/* ---------- Aleatoriedad determinista ---------- */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: string) {
  let a = hashString(seed || 'microbe');
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min: number, max: number) => min + (max - min) * next(),
    int: (min: number, max: number) => Math.floor(min + (max - min + 1) * next()),
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
    chance: (p: number) => next() < p
  };
}
type Rng = ReturnType<typeof makeRng>;

/* ---------- Geometría ---------- */
const f = (n: number) => n.toFixed(1);
type Pt = [number, number];

/** Curva cerrada suave (Catmull-Rom → Bézier) que pasa por todos los puntos */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Membrana orgánica: círculo deformado por armónicos aleatorios */
function blobPath(cx: number, cy: number, rx: number, ry: number, rng: Rng, lobes: number, amp: number, n = 36): string {
  const ph1 = rng.range(0, Math.PI * 2);
  const ph2 = rng.range(0, Math.PI * 2);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + amp * Math.sin(lobes * a + ph1) + amp * 0.45 * Math.sin((lobes + 2) * a + ph2);
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smoothClosed(pts);
}

type Shape =
  | { t: 'c'; cx: number; cy: number; r: number }
  | { t: 'p'; d: string }
  | { t: 'r'; x: number; y: number; w: number; h: number; rx: number };

function renderShape(s: Shape, key: number, props: React.SVGProps<SVGElement> = {}) {
  const p = props as any;
  if (s.t === 'c') return <circle key={key} cx={s.cx} cy={s.cy} r={s.r} {...p} />;
  if (s.t === 'r') return <rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...p} />;
  return <path key={key} d={s.d} {...p} />;
}

/* ---------- Paletas por tipo ---------- */
interface Palette {
  body: string;
  light: string;
  deep: string;
  line: string;
  accent: string;
  cap: string;
  iris: string;
  blush: string;
}

const PALETTES: Record<string, Palette[]> = {
  VIRAL: [
    { body: '#fb7185', light: '#ffe4e6', deep: '#be123c', line: '#4c0519', accent: '#fde047', cap: '#f43f5e', iris: '#facc15', blush: '#fecdd3' },
    { body: '#fb923c', light: '#ffedd5', deep: '#c2410c', line: '#431407', accent: '#fb7185', cap: '#ea580c', iris: '#a3e635', blush: '#fecaca' },
    { body: '#f43f5e', light: '#fecdd3', deep: '#881337', line: '#3f0714', accent: '#fdba74', cap: '#be123c', iris: '#fde047', blush: '#fda4af' }
  ],
  BACTERIAL: [
    { body: '#22d3ee', light: '#cffafe', deep: '#0e7490', line: '#082f3a', accent: '#a5f3fc', cap: '#06b6d4', iris: '#f472b6', blush: '#f9a8d4' },
    { body: '#2dd4bf', light: '#ccfbf1', deep: '#0f766e', line: '#042f2e', accent: '#99f6e4', cap: '#14b8a6', iris: '#fbbf24', blush: '#fda4af' },
    { body: '#60a5fa', light: '#dbeafe', deep: '#1d4ed8', line: '#172554', accent: '#93c5fd', cap: '#3b82f6', iris: '#a3e635', blush: '#f9a8d4' }
  ],
  FUNGAL: [
    { body: '#c4b5fd', light: '#ede9fe', deep: '#6d28d9', line: '#2e1065', accent: '#f0abfc', cap: '#d946ef', iris: '#fde047', blush: '#f9a8d4' },
    { body: '#e9d5ff', light: '#faf5ff', deep: '#9333ea', line: '#3b0764', accent: '#c084fc', cap: '#a855f7', iris: '#4ade80', blush: '#f0abfc' },
    { body: '#f0abfc', light: '#fdf4ff', deep: '#a21caf', line: '#4a044e', accent: '#e879f9', cap: '#7e22ce', iris: '#fde047', blush: '#fda4af' }
  ]
};

/* ---------- Formas corporales ---------- */
interface Form {
  shapes: Shape[];
  back: React.ReactNode;
  front?: React.ReactNode;
  inner: { cx: number; cy: number; rx: number; ry: number };
  face: { x: number; y: number; s: number };
  top: number;
  groundY: number;
}

const delay = (rng: Rng, max = 4) => ({ animationDelay: `-${rng.range(0, max).toFixed(2)}s` });

function viralForm(variant: number, P: Palette, rng: Rng): Form {
  if (variant === 0) {
    // Coronavirus: cápside esférica con espículas de proteína S
    const cx = 100, cy = 104, R = 45;
    const n = rng.int(9, 13);
    const spikes = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.08, 0.08);
      const len = rng.range(16, 22);
      const x1 = cx + Math.cos(a) * (R - 6), y1 = cy + Math.sin(a) * (R - 6);
      const x2 = cx + Math.cos(a) * (R + len), y2 = cy + Math.sin(a) * (R + len);
      return (
        <g key={i}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.line} strokeWidth={6.5} strokeLinecap="round" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.deep} strokeWidth={2.8} strokeLinecap="round" />
          <circle cx={x2} cy={y2} r={6.6} fill={P.accent} stroke={P.line} strokeWidth={2.6} />
          <circle cx={x2 - 1.8} cy={y2 - 1.9} r={1.8} fill="#fff" opacity={0.75} />
        </g>
      );
    });
    return {
      shapes: [{ t: 'p', d: blobPath(cx, cy, R, R, rng, 3, 0.025) }],
      back: <g className="mx-spin" style={{ transformOrigin: `${cx}px ${cy}px`, ...delay(rng, 40) }}>{spikes}</g>,
      inner: { cx, cy, rx: R * 0.8, ry: R * 0.8 },
      face: { x: 100, y: 107, s: 1 },
      top: cy - R - 24,
      groundY: 176
    };
  }

  if (variant === 1) {
    // Bacteriófago: cabeza icosaédrica, cola contráctil y fibras de anclaje
    const cx = 100, cy = 74, R = 42;
    const verts: Pt[] = Array.from({ length: 6 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      return [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
    });
    const hex = 'M' + verts.map((v) => `${f(v[0])} ${f(v[1])}`).join(' L') + 'Z';
    const legs: React.ReactNode[] = [];
    [-1, 1].forEach((side) =>
      [0, 1, 2].forEach((k) => {
        const sx = 100 + side * (8 + k * 6), sy = 156;
        const kx = 100 + side * (30 + k * 9), ky = 146 + k * 3;
        const fx = 100 + side * (36 + k * 11), fy = 180;
        const d = `M${sx} ${sy} L${kx} ${ky} L${fx} ${fy}`;
        legs.push(
          <g key={`${side}${k}`}>
            <path d={d} fill="none" stroke={P.line} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
            <path d={d} fill="none" stroke={P.deep} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={fx} cy={fy} r={2.6} fill={P.accent} stroke={P.line} strokeWidth={1.5} />
          </g>
        );
      })
    );
    return {
      shapes: [{ t: 'p', d: hex }],
      back: (
        <g>
          <g className="mx-wave" style={{ transformOrigin: '50% 0%', animationDuration: '2.6s', ...delay(rng) }}>{legs}</g>
          <rect x={77} y={149} width={46} height={9} rx={4} fill={P.deep} stroke={P.line} strokeWidth={3} />
          <rect x={90} y={118} width={20} height={34} rx={5} fill={P.body} stroke={P.line} strokeWidth={3} />
          {[126, 133, 140].map((y) => (
            <line key={y} x1={91.5} x2={108.5} y1={y} y2={y} stroke={P.deep} strokeWidth={2} opacity={0.8} />
          ))}
          <rect x={84} y={112} width={32} height={9} rx={3.5} fill={P.accent} stroke={P.line} strokeWidth={3} />
        </g>
      ),
      inner: { cx, cy, rx: 32, ry: 32 },
      face: { x: 100, y: 78, s: 0.9 },
      top: cy - R,
      groundY: 182
    };
  }

  // Virión espinoso: membrana irregular con espinas glicoproteicas
  const cx = 100, cy = 106, R = 46;
  const n = rng.int(7, 10);
  const thorns = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const len = rng.range(62, 70);
    const w = 0.17;
    const p1: Pt = [cx + Math.cos(a - w) * 38, cy + Math.sin(a - w) * 38];
    const p2: Pt = [cx + Math.cos(a + w) * 38, cy + Math.sin(a + w) * 38];
    const tip: Pt = [cx + Math.cos(a) * len, cy + Math.sin(a) * len];
    return (
      <path
        key={i}
        d={`M${f(p1[0])} ${f(p1[1])} Q${f((p1[0] + tip[0]) / 2 + Math.cos(a + 1.2) * 3)} ${f((p1[1] + tip[1]) / 2 + Math.sin(a + 1.2) * 3)} ${f(tip[0])} ${f(tip[1])} L${f(p2[0])} ${f(p2[1])}Z`}
        fill={P.deep}
        stroke={P.line}
        strokeWidth={3}
        strokeLinejoin="round"
      />
    );
  });
  return {
    shapes: [{ t: 'p', d: blobPath(cx, cy, R, R, rng, 5, 0.06) }],
    back: <g className="mx-spin-rev" style={{ transformOrigin: `${cx}px ${cy}px`, ...delay(rng, 50) }}>{thorns}</g>,
    inner: { cx, cy, rx: 36, ry: 36 },
    face: { x: 100, y: 108, s: 1 },
    top: cy - 68,
    groundY: 176
  };
}

function bacterialForm(variant: number, P: Palette, rng: Rng): Form {
  if (variant === 0) {
    // Bacilo: cápsula alargada con pili y flagelos que ondean
    const cx = 108, cy = 108;
    const pili = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      const ex = Math.cos(a) * 58, ey = Math.sin(a) * 37;
      return (
        <line key={i} x1={cx + ex * 0.9} y1={cy + ey * 0.9} x2={cx + ex * 1.17} y2={cy + ey * 1.2} stroke={P.line} strokeWidth={2.2} strokeLinecap="round" />
      );
    });
    const nF = rng.int(2, 3);
    const flagella = Array.from({ length: nF }, (_, j) => {
      const y = 94 + j * (28 / Math.max(1, nF - 1)) + rng.range(-3, 3);
      const d = `M56 ${f(y)} C44 ${f(y - 14)} 36 ${f(y + 14)} 24 ${f(y)} S8 ${f(y - 11)} 2 ${f(y + 3)}`;
      return (
        <g key={j} className="mx-wave" style={{ transformOrigin: '100% 50%', ...delay(rng, 2) }}>
          <path d={d} fill="none" stroke={P.line} strokeWidth={5} strokeLinecap="round" />
          <path d={d} fill="none" stroke={P.accent} strokeWidth={2.2} strokeLinecap="round" />
        </g>
      );
    });
    return {
      shapes: [{ t: 'r', x: 52, y: 73, w: 112, h: 70, rx: 35 }],
      back: (
        <g>
          {pili}
          {flagella}
        </g>
      ),
      inner: { cx, cy, rx: 48, ry: 28 },
      face: { x: 118, y: 105, s: 0.95 },
      top: 66,
      groundY: 170
    };
  }

  if (variant === 1) {
    // Coco: esfera peluda de pili con pequeñas células hijas en gemación
    const cx = 100, cy = 106, R = 44;
    const pili = Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2 + rng.range(-0.05, 0.05);
      const l = rng.range(9, 14);
      return (
        <line key={i} x1={cx + Math.cos(a) * (R - 4)} y1={cy + Math.sin(a) * (R - 4)} x2={cx + Math.cos(a) * (R + l)} y2={cy + Math.sin(a) * (R + l)} stroke={P.line} strokeWidth={2.2} strokeLinecap="round" />
      );
    });
    const spots: Shape[] = [
      { t: 'c', cx: 52, cy: 136, r: 18 },
      { t: 'c', cx: 150, cy: 140, r: 16 },
      { t: 'c', cx: 152, cy: 66, r: 14 }
    ];
    const buddies = spots.filter(() => rng.chance(0.5)).slice(0, 2);
    if (buddies.length === 0) buddies.push(spots[0]);
    return {
      shapes: [{ t: 'p', d: blobPath(cx, cy, R, R, rng, 3, 0.025) }, ...buddies],
      back: <g className="mx-spin" style={{ transformOrigin: `${cx}px ${cy}px`, animationDuration: '70s' }}>{pili}</g>,
      inner: { cx, cy, rx: 34, ry: 34 },
      face: { x: 101, y: 105, s: 1 },
      top: cy - R - 14,
      groundY: 172
    };
  }

  // Estreptococo: cadena de cocos unidos con un flagelo
  const d = `M168 118 C180 106 186 130 196 116`;
  return {
    shapes: [
      { t: 'c', cx: 56, cy: 120, r: 24 },
      { t: 'c', cx: 100, cy: 104, r: 37 },
      { t: 'c', cx: 145, cy: 118, r: 27 }
    ],
    back: (
      <g className="mx-wave" style={{ transformOrigin: '0% 50%', ...delay(rng, 2) }}>
        <path d={d} fill="none" stroke={P.line} strokeWidth={5} strokeLinecap="round" />
        <path d={d} fill="none" stroke={P.accent} strokeWidth={2.2} strokeLinecap="round" />
      </g>
    ),
    inner: { cx: 100, cy: 108, rx: 62, ry: 24 },
    face: { x: 100, y: 102, s: 0.86 },
    top: 66,
    groundY: 166
  };
}

function fungalForm(variant: number, P: Palette, rng: Rng, uid: string): Form {
  if (variant === 0) {
    // Seta: sombrero moteado sobre un cuerpo regordete
    const cap =
      'M34 102 C34 52 68 32 100 32 C132 32 166 52 166 102 Q150 111 133 104 Q116 113 100 106 Q84 113 67 104 Q50 111 34 102 Z';
    const spots = Array.from({ length: rng.int(4, 6) }, (_, i) => (
      <circle key={i} cx={rng.range(48, 152)} cy={rng.range(44, 92)} r={rng.range(5, 10)} fill="#fff" opacity={0.85} />
    ));
    return {
      shapes: [{ t: 'p', d: blobPath(100, 132, 38, 34, rng, 3, 0.03) }],
      back: null,
      front: (
        <g className="mx-sway-soft" style={delay(rng)}>
          <ellipse cx={100} cy={104} rx={58} ry={8} fill={P.deep} opacity={0.55} />
          <path d={cap} fill={P.line} stroke={P.line} strokeWidth={7} strokeLinejoin="round" />
          <path d={cap} fill={`url(#${uid}-cap)`} />
          <clipPath id={`${uid}-capclip`}>
            <path d={cap} />
          </clipPath>
          <g clipPath={`url(#${uid}-capclip)`}>
            {spots}
            <ellipse cx={74} cy={50} rx={18} ry={7} fill="#fff" opacity={0.35} transform="rotate(-20 74 50)" />
          </g>
        </g>
      ),
      inner: { cx: 100, cy: 140, rx: 28, ry: 20 },
      face: { x: 100, y: 136, s: 0.8 },
      top: 32,
      groundY: 172
    };
  }

  if (variant === 1) {
    // Bejín (puffball): cuerpo abollonado que libera esporas
    const spores = Array.from({ length: 7 }, (_, i) => (
      <circle
        key={i}
        className="mx-float"
        cx={rng.range(78, 122)}
        cy={rng.range(58, 66)}
        r={rng.range(2.2, 4.2)}
        fill={P.accent}
        stroke={P.line}
        strokeWidth={1}
        style={{ animationDelay: `-${(i * 0.6 + rng.range(0, 0.5)).toFixed(2)}s` }}
      />
    ));
    return {
      shapes: [{ t: 'p', d: blobPath(100, 110, 48, 46, rng, rng.int(8, 11), 0.055, 48) }],
      back: null,
      front: (
        <g>
          <ellipse cx={100} cy={66} rx={7} ry={3.5} fill={P.line} opacity={0.75} />
          {spores}
        </g>
      ),
      inner: { cx: 100, cy: 110, rx: 38, ry: 36 },
      face: { x: 100, y: 114, s: 1 },
      top: 62,
      groundY: 172
    };
  }

  // Moho: cuerpo con hifas que terminan en conidióforos cargados de esporas
  const n = rng.int(5, 7);
  const hyphae = Array.from({ length: n }, (_, i) => {
    const bx = 100 + (i - (n - 1) / 2) * 11 + rng.range(-3, 3);
    const by = 86;
    const tx = bx + (bx - 100) * 0.9 + rng.range(-10, 10);
    const ty = rng.range(24, 48);
    const qx = (bx + tx) / 2 + rng.range(-12, 12);
    const qy = (by + ty) / 2;
    const d = `M${f(bx)} ${f(by)} Q${f(qx)} ${f(qy)} ${f(tx)} ${f(ty)}`;
    return (
      <g key={i} className="mx-sway" style={{ animationDuration: `${rng.range(3, 5).toFixed(1)}s`, ...delay(rng) }}>
        <path d={d} fill="none" stroke={P.line} strokeWidth={5} strokeLinecap="round" />
        <path d={d} fill="none" stroke={P.body} strokeWidth={2.2} strokeLinecap="round" />
        <circle cx={tx} cy={ty} r={6.2} fill={P.cap} stroke={P.line} strokeWidth={2.4} />
        {[0, 1, 2].map((k) => (
          <circle key={k} cx={tx + (k - 1) * 5} cy={ty - 8 - (k === 1 ? 3 : 0)} r={2.4} fill={P.accent} stroke={P.line} strokeWidth={1} />
        ))}
      </g>
    );
  });
  return {
    shapes: [{ t: 'p', d: blobPath(100, 120, 44, 42, rng, 4, 0.045) }],
    back: <g>{hyphae}</g>,
    inner: { cx: 100, cy: 120, rx: 34, ry: 32 },
    face: { x: 100, y: 122, s: 0.95 },
    top: 20,
    groundY: 172
  };
}

/* ---------- Cara ---------- */
type EyeStyle = 'round' | 'slit' | 'glow' | 'sleepy' | 'happy';
type MouthStyle = 'fang' | 'open' | 'grin' | 'cat' | 'o';

function renderFace(form: Form, P: Palette, rng: Rng, tier: number, uid: string) {
  const { x: fx, y: fy, s } = form.face;
  const countRoll = rng.next();
  const eyeCount = countRoll < 0.18 ? 1 : countRoll < (tier >= 2 ? 0.7 : 0.84) ? 2 : 3;
  const styles: EyeStyle[] = tier >= 2 ? ['round', 'slit', 'glow', 'glow', 'sleepy'] : ['round', 'round', 'slit', 'sleepy', 'happy'];
  const eyeStyle = rng.pick(styles);
  const mouth = rng.pick<MouthStyle>(['fang', 'open', 'grin', 'cat', 'o', 'fang']);
  const blink = delay(rng, 5);

  const eyes: { x: number; y: number; rx: number; ry: number }[] = [];
  if (eyeCount === 1) {
    const r = rng.range(17, 20);
    eyes.push({ x: 0, y: -6, rx: r, ry: r * 1.05 });
  } else {
    const gap = rng.range(15, 18);
    const r = rng.range(10, 12.5);
    eyes.push({ x: -gap, y: -5, rx: r, ry: r * 1.12 }, { x: gap, y: -5, rx: r, ry: r * 1.12 });
    if (eyeCount === 3) eyes.push({ x: 0, y: -24, rx: r * 0.68, ry: r * 0.74 });
  }

  const eyeNodes = eyes.map((e, i) => {
    const m = Math.min(e.rx, e.ry);
    const id = `${uid}-eye${i}`;
    if (eyeStyle === 'happy') {
      return (
        <path
          key={i}
          d={`M${f(e.x - e.rx * 0.85)} ${f(e.y + 2)} Q${f(e.x)} ${f(e.y - e.ry * 1.1)} ${f(e.x + e.rx * 0.85)} ${f(e.y + 2)}`}
          fill="none"
          stroke={P.line}
          strokeWidth={3.6}
          strokeLinecap="round"
        />
      );
    }
    const glow = eyeStyle === 'glow';
    return (
      <g key={i} className="mx-blink" style={blink}>
        <clipPath id={id}>
          <ellipse cx={e.x} cy={e.y} rx={e.rx} ry={e.ry} />
        </clipPath>
        <ellipse cx={e.x} cy={e.y} rx={e.rx} ry={e.ry} fill={glow ? '#0b1215' : '#f8fafc'} stroke={P.line} strokeWidth={2.6} />
        <g clipPath={`url(#${id})`}>
          <g className="mx-pupil">
            <circle cx={e.x} cy={e.y + 1} r={m * 0.64} fill={glow ? P.accent : P.iris} filter={glow ? `url(#${uid}-glow)` : undefined} />
            {eyeStyle === 'slit' ? (
              <ellipse cx={e.x} cy={e.y + 1} rx={m * 0.14} ry={m * 0.55} fill="#0b1215" />
            ) : glow ? (
              <circle cx={e.x} cy={e.y + 1} r={m * 0.22} fill="#fff" />
            ) : (
              <circle cx={e.x} cy={e.y + 1} r={m * 0.36} fill="#0b1215" />
            )}
            <circle cx={e.x - m * 0.28} cy={e.y - m * 0.28} r={m * 0.24} fill="#fff" opacity={0.95} />
            <circle cx={e.x + m * 0.24} cy={e.y + m * 0.3} r={m * 0.1} fill="#fff" opacity={0.85} />
          </g>
          {eyeStyle === 'sleepy' && (
            <rect x={e.x - e.rx - 2} y={e.y - e.ry - 2} width={e.rx * 2 + 4} height={e.ry * 0.95} fill={P.body} />
          )}
        </g>
        {eyeStyle === 'sleepy' && (
          <line x1={e.x - e.rx} x2={e.x + e.rx} y1={e.y - e.ry * 0.07} y2={e.y - e.ry * 0.07} stroke={P.line} strokeWidth={2.6} strokeLinecap="round" />
        )}
      </g>
    );
  });

  // Cejas de enfado (más probables en rarezas altas: los jefes miran mal)
  const brows =
    eyeCount >= 2 && eyeStyle !== 'happy' && rng.chance(tier >= 2 ? 0.55 : 0.25)
      ? eyes.slice(0, 2).map((e, i) => {
          const dir = i === 0 ? 1 : -1;
          return (
            <line
              key={`b${i}`}
              x1={e.x - e.rx * 0.9}
              y1={e.y - e.ry - 4 - (dir > 0 ? 0 : 5)}
              x2={e.x + e.rx * 0.9}
              y2={e.y - e.ry - 4 - (dir > 0 ? 5 : 0)}
              stroke={P.line}
              strokeWidth={3.6}
              strokeLinecap="round"
            />
          );
        })
      : null;

  const my = eyeCount === 1 ? 20 : 15;
  let mouthNode: React.ReactNode;
  switch (mouth) {
    case 'fang':
      mouthNode = (
        <g>
          <path d={`M-12 ${my} Q0 ${my + 10} 12 ${my}`} fill="none" stroke={P.line} strokeWidth={3.2} strokeLinecap="round" />
          <path d={`M4 ${my + 3.5} L8.5 ${my + 2.2} L6.8 ${my + 9}Z`} fill="#fff" stroke={P.line} strokeWidth={1.6} strokeLinejoin="round" />
        </g>
      );
      break;
    case 'open':
      mouthNode = (
        <g>
          <path d={`M-11 ${my - 1} Q0 ${my + 16} 11 ${my - 1}Z`} fill="#3b0a14" stroke={P.line} strokeWidth={2.8} strokeLinejoin="round" />
          <ellipse cx={0} cy={my + 7} rx={5.5} ry={3} fill="#fb7185" />
          <path d={`M-6 ${my - 0.5} l2 4 l2 -4 M2 ${my - 0.5} l2 4 l2 -4`} fill="#fff" />
        </g>
      );
      break;
    case 'grin': {
      const teeth = Array.from({ length: 6 }, (_, i) => {
        const x0 = -14 + i * 4.7;
        return `M${f(x0)} ${f(my)} l2.35 4.5 l2.35 -4.5`;
      }).join(' ');
      mouthNode = (
        <g>
          <path d={`M-16 ${my - 1} Q0 ${my + 17} 16 ${my - 1} Q0 ${my + 3} -16 ${my - 1}Z`} fill="#1a0a10" stroke={P.line} strokeWidth={2.8} strokeLinejoin="round" />
          <path d={teeth} fill="#fff" />
        </g>
      );
      break;
    }
    case 'cat':
      mouthNode = (
        <path d={`M-9 ${my} q4.5 5.5 9 0 q4.5 5.5 9 0`} fill="none" stroke={P.line} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      );
      break;
    default:
      mouthNode = <ellipse cx={0} cy={my + 3} rx={4.6} ry={5.6} fill="#3b0a14" stroke={P.line} strokeWidth={2.6} />;
  }

  const cheeks = rng.chance(0.65) ? (
    <g opacity={0.6}>
      <ellipse cx={-25} cy={my - 3} rx={6.5} ry={3.6} fill={P.blush} />
      <ellipse cx={25} cy={my - 3} rx={6.5} ry={3.6} fill={P.blush} />
    </g>
  ) : null;

  return (
    <g transform={`translate(${fx} ${fy}) scale(${s})`}>
      {cheeks}
      {eyeNodes}
      {brows}
      {mouthNode}
    </g>
  );
}

/* ---------- Textura interior (orgánulos) ---------- */
function renderInterior(form: Form, P: Palette, rng: Rng, type: string) {
  const { cx, cy, rx, ry } = form.inner;
  const inside = (): Pt => {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * 0.85;
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
  };
  const organelles = Array.from({ length: rng.int(3, 5) }, (_, i) => {
    const [x, y] = inside();
    const r = rng.range(3, 8);
    return <ellipse key={i} cx={x} cy={y} rx={r * 1.2} ry={r} fill={P.light} fillOpacity={0.2} stroke={P.light} strokeOpacity={0.35} strokeWidth={1.4} />;
  });

  let detail: React.ReactNode = null;
  if (type === 'VIRAL') {
    // Hebra de ARN serpenteando por dentro
    const pts: string[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push(`${f(cx - rx * 0.8 + t * rx * 1.6)} ${f(cy + ry * 0.35 + Math.sin(t * Math.PI * 4 + rng.range(0, 0.4)) * 6)}`);
    }
    detail = <polyline points={pts.join(' ')} fill="none" stroke={P.accent} strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />;
  } else if (type === 'BACTERIAL') {
    // Nucleoide enmarañado y ribosomas
    detail = (
      <g>
        <path d={blobPath(cx - rx * 0.3, cy + ry * 0.25, rx * 0.28, ry * 0.3, rng, 4, 0.25, 20)} fill="none" stroke={P.light} strokeOpacity={0.45} strokeWidth={1.6} />
        {Array.from({ length: 10 }, (_, i) => {
          const [x, y] = inside();
          return <circle key={i} cx={x} cy={y} r={1.4} fill={P.line} opacity={0.28} />;
        })}
      </g>
    );
  } else {
    detail = (
      <g>
        {Array.from({ length: 4 }, (_, i) => {
          const [x, y] = inside();
          return <circle key={i} cx={x} cy={y} r={rng.range(5, 10)} fill={P.deep} opacity={0.14} />;
        })}
      </g>
    );
  }

  return (
    <g>
      {organelles}
      {detail}
      {/* Sombra inferior y brillo especular para dar volumen */}
      <ellipse cx={cx + rx * 0.15} cy={cy + ry * 1.35} rx={rx * 1.5} ry={ry * 0.85} fill={P.deep} opacity={0.32} />
      <ellipse
        cx={cx - rx * 0.48}
        cy={cy - ry * 0.68}
        rx={rx * 0.32}
        ry={ry * 0.16}
        fill="#fff"
        opacity={0.5}
        transform={`rotate(-28 ${f(cx - rx * 0.48)} ${f(cy - ry * 0.68)})`}
      />
      <circle cx={cx - rx * 0.12} cy={cy - ry * 0.82} r={2.4} fill="#fff" opacity={0.7} />
    </g>
  );
}

/* ---------- Componente ---------- */
export const MonsterAvatar: React.FC<MonsterAvatarProps> = ({
  seed,
  diseaseType = 'VIRAL',
  rarity = 'COMMON',
  size = 'md',
  className = '',
  actionState = 'idle',
  showBadge = true,
  frameless = false
}) => {
  const px = typeof size === 'number' ? size : SIZES[size] ?? SIZES.md;
  const uid = 'mx' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const wrapRef = useRef<HTMLDivElement>(null);
  const T = typeMeta(diseaseType);
  const R = rarityMeta(rarity);
  const tier = R.tier;

  const art = useMemo(() => {
    const type = PALETTES[diseaseType] ? diseaseType : 'VIRAL';
    const rng = makeRng(`${seed}|${type}`);
    const P = rng.pick(PALETTES[type]);
    const variant = rng.int(0, 2);
    const form =
      type === 'VIRAL' ? viralForm(variant, P, rng) : type === 'BACTERIAL' ? bacterialForm(variant, P, rng) : fungalForm(variant, P, rng, uid);

    const orbit =
      tier >= 2
        ? Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return <circle key={i} cx={100 + Math.cos(a) * 84} cy={100 + Math.sin(a) * 84} r={i % 2 ? 2 : 3.2} fill={R.hex} opacity={0.85} />;
          })
        : null;

    const sparkles =
      tier >= 3
        ? Array.from({ length: 5 }, (_, i) => {
            const x = rng.range(24, 176);
            const y = rng.range(20, 150);
            const s = rng.range(3, 5.5);
            return (
              <path
                key={i}
                className="mx-twinkle"
                style={{ animationDelay: `-${(i * 0.45).toFixed(2)}s` }}
                d={`M${f(x)} ${f(y - s)} Q${f(x)} ${f(y)} ${f(x + s)} ${f(y)} Q${f(x)} ${f(y)} ${f(x)} ${f(y + s)} Q${f(x)} ${f(y)} ${f(x - s)} ${f(y)} Q${f(x)} ${f(y)} ${f(x)} ${f(y - s)}Z`}
                fill="#fef3c7"
              />
            );
          })
        : null;

    return {
      P,
      form,
      bob: delay(rng, 3),
      interior: renderInterior(form, P, rng, type),
      face: renderFace(form, P, rng, tier, uid),
      orbit,
      sparkles
    };
  }, [seed, diseaseType, tier, uid, R.hex]);

  const { P, form } = art;
  const stateClass = actionState !== 'idle' ? `mx-state-${actionState}` : '';

  const handleMove = (e: React.MouseEvent) => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
    el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
  };
  const handleLeave = () => {
    wrapRef.current?.style.setProperty('--px', '0');
    wrapRef.current?.style.setProperty('--py', '0');
  };

  return (
    <div
      ref={wrapRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`${/\babsolute\b/.test(className) ? '' : 'relative'} inline-flex flex-shrink-0 items-center justify-center rounded-2xl overflow-hidden select-none ${className}`}
      style={
        frameless
          ? { width: px, height: px, overflow: 'visible' }
          : {
              width: px,
              height: px,
              background: `radial-gradient(circle at 50% 44%, ${T.hex}30 0%, ${T.hex}0f 42%, transparent 70%), linear-gradient(180deg, #0f1d21 0%, #060d10 100%)`,
              boxShadow: `inset 0 0 0 1px ${R.hex}${tier >= 1 ? '80' : '30'}${tier >= 2 ? `, 0 0 ${tier * 7}px -2px ${R.hex}99` : ''}`
            }
      }
      title={`${T.label} · ${R.label}`}
    >
      {/* Aro de placa de Petri */}
      {!frameless && <div className="absolute inset-[5%] rounded-full border border-white/[0.05] pointer-events-none" />}
      {tier >= 3 && !frameless && (
        <div className="absolute inset-[3%] rounded-full border-2 border-dashed border-amber-300/40 animate-spin-slow pointer-events-none" />
      )}

      <svg viewBox="0 0 200 200" width={px} height={px} className="mx-svg relative" aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-body`} cx="36%" cy="30%" r="78%">
            <stop offset="0" stopColor={P.light} />
            <stop offset="0.4" stopColor={P.body} />
            <stop offset="1" stopColor={P.deep} />
          </radialGradient>
          <linearGradient id={`${uid}-cap`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={P.accent} />
            <stop offset="0.55" stopColor={P.cap} />
            <stop offset="1" stopColor={P.deep} />
          </linearGradient>
          <radialGradient id={`${uid}-aura`}>
            <stop offset="0" stopColor={tier >= 1 ? R.hex : T.hex} stopOpacity={0.55} />
            <stop offset="1" stopColor={tier >= 1 ? R.hex : T.hex} stopOpacity={0} />
          </radialGradient>
          <filter id={`${uid}-glow`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id={`${uid}-clip`}>{form.shapes.map((s, i) => renderShape(s, i))}</clipPath>
        </defs>

        <circle cx={100} cy={104} r={92} fill={`url(#${uid}-aura)`} className="mx-pulse" opacity={0.25 + tier * 0.15} />
        {art.orbit && (
          <g className="mx-spin-rev" style={{ transformOrigin: '100px 100px', animationDuration: '24s' }}>
            {art.orbit}
          </g>
        )}
        <ellipse cx={100} cy={form.groundY} rx={44} ry={6} fill="#000" opacity={0.4} />

        <g className={stateClass}>
          <g className="mx-bob" style={art.bob}>
            {tier >= 3 && (
              <ellipse
                cx={100}
                cy={Math.max(14, form.top - 9)}
                rx={24}
                ry={6.5}
                fill="none"
                stroke="#fcd34d"
                strokeWidth={3.4}
                filter={`url(#${uid}-glow)`}
                className="mx-pulse"
              />
            )}
            {form.back}
            <g className="mx-breathe">
              {form.shapes.map((s, i) => renderShape(s, i, { fill: P.line, stroke: P.line, strokeWidth: 7, strokeLinejoin: 'round' } as any))}
              {form.shapes.map((s, i) => renderShape(s, i + 100, { fill: `url(#${uid}-body)` } as any))}
              <g clipPath={`url(#${uid}-clip)`}>{art.interior}</g>
              {art.face}
            </g>
            {form.front}
          </g>
        </g>
        {art.sparkles}
      </svg>

      {showBadge && !frameless && px >= 100 && (
        <span
          className="absolute bottom-1.5 right-1.5 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md border pointer-events-none"
          style={{ color: T.hex, borderColor: `${T.hex}55`, background: '#060d10d9' }}
        >
          {T.short}
        </span>
      )}
    </div>
  );
};
