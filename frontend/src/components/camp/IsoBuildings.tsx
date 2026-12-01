import React from 'react';
import { BuildingPalette, Pt, diamond, iso, pts, tierFor, TIER_STARTS } from './colonyModel';

/* ==========================================================================
   Arte isométrico de las instalaciones (SVG)
   --------------------------------------------------------------------------
   Estructuras de laboratorio de bioseguridad: módulos de paneles, cristal,
   biorreactores y metal, con contorno grueso y acentos bioluminiscentes del
   color de cada instalación (el mismo lenguaje visual que la interfaz).
   Cada instalación se dibuja con el origen en el centro de su parcela,
   a ras de suelo, y devuelve su altura para colocar la etiqueta.
   ========================================================================== */

export interface Art {
  node: React.ReactNode;
  height: number;
}

interface ArtProps {
  level: number;
  P: BuildingPalette;
  uid: string;
}

const SW = 3.5; // grosor del contorno
const GOLD = '#fcd34d';
const LINE = '#0b1a1d';
const PANEL = { top: '#e3efed', left: '#bcd3d0', right: '#89a7a4' };
const METAL = { top: '#a9c1c6', left: '#7d989e', right: '#566f75' };
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const up = (p: Pt, z: number): Pt => ({ x: p.x, y: p.y - z });

/* ---------------------------- Primitivas ---------------------------- */

/** Prisma isométrico de semiejes a × b casillas, altura h, apoyado a altura z */
export function IsoBox({
  a,
  b = a,
  h,
  z = 0,
  ox = 0,
  oy = 0,
  top,
  left,
  right,
  line = LINE,
  sw = SW
}: {
  a: number;
  b?: number;
  h: number;
  z?: number;
  ox?: number;
  oy?: number;
  top: string;
  left: string;
  right: string;
  line?: string;
  sw?: number;
}) {
  const [, E, S, W] = diamond(ox, oy, a, b, z);
  const T = diamond(ox, oy, a, b, z + h);
  return (
    <g strokeLinejoin="round" stroke={line} strokeWidth={sw}>
      <polygon points={pts([W, S, up(S, h), up(W, h)])} fill={left} />
      <polygon points={pts([S, E, up(E, h), up(S, h)])} fill={right} />
      <polygon points={pts(T)} fill={top} />
    </g>
  );
}

/** Cuadrilátero pegado a la cara izquierda (L) o derecha (R) de un prisma */
function faceQuad(side: 'L' | 'R', a: number, b: number, t1: number, t2: number, z1: number, z2: number, ox = 0, oy = 0): string {
  const [, E, S, W] = diamond(ox, oy, a, b, 0);
  const [p, q] = side === 'L' ? [W, S] : [S, E];
  const A = lerp(p, q, t1);
  const B = lerp(p, q, t2);
  return pts([up(A, z1), up(B, z1), up(B, z2), up(A, z2)]);
}

/** Franja que rodea las dos caras visibles de un prisma a una altura z */
function band(a: number, b: number, z: number, color: string, width = 5, ox = 0, oy = 0) {
  const [, E, S, W] = diamond(ox, oy, a, b, z);
  return <polyline points={pts([W, S, E])} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />;
}

/** Cilindro vertical de radio r (px), altura h, base a altura z */
function Cyl({ x = 0, y = 0, r, h, z = 0, fill, top, line = LINE, sw = SW }: { x?: number; y?: number; r: number; h: number; z?: number; fill: string; top: string; line?: string; sw?: number }) {
  const by = y - z;
  const ty = by - h;
  return (
    <g stroke={line} strokeWidth={sw} strokeLinejoin="round">
      <path d={`M${x - r} ${ty} L${x - r} ${by} A${r} ${r / 2} 0 0 0 ${x + r} ${by} L${x + r} ${ty} Z`} fill={fill} />
      <ellipse cx={x} cy={ty} rx={r} ry={r / 2} fill={top} />
    </g>
  );
}

/** Arco delantero de un aro alrededor de un cilindro */
const ringFront = (x: number, y: number, r: number) => `M${x - r} ${y} A${r} ${r / 2} 0 0 0 ${x + r} ${y}`;

/** Cúpula de cristal: media esfera con base elíptica 2:1 */
const domePath = (x: number, y: number, r: number, k = 0.95) => `M${x - r} ${y} A${r} ${r * k} 0 0 1 ${x + r} ${y} A${r} ${r / 2} 0 0 1 ${x - r} ${y} Z`;

/** Losa base de la parcela con un aro del color de la instalación */
function Pad({ a, h = 10, P, tier, round = false }: { a: number; h?: number; P: BuildingPalette; tier: number; round?: boolean }) {
  const trim = tier >= 4 ? GOLD : P.main;
  if (round) {
    const rx = a * 96;
    return (
      <g stroke="#04130f" strokeWidth={SW}>
        <path d={`M${-rx} ${-h} L${-rx} 0 A${rx} ${rx / 2} 0 0 0 ${rx} 0 L${rx} ${-h} Z`} fill="#26363a" />
        <ellipse cx={0} cy={-h} rx={rx} ry={rx / 2} fill="#3a4f54" />
        <ellipse cx={0} cy={-h} rx={rx - 9} ry={rx / 2 - 4.5} fill="none" stroke={trim} strokeWidth={3} opacity={0.85} />
      </g>
    );
  }
  const top = diamond(0, 0, a - 0.12, a - 0.12, h);
  return (
    <g>
      <IsoBox a={a} h={h} top="#3a4f54" left="#26363a" right="#1a2629" line="#04130f" />
      <polygon points={pts(top)} fill="none" stroke={trim} strokeWidth={3} strokeLinejoin="round" opacity={0.85} />
    </g>
  );
}

/** Luz de señalización (parpadea) */
const Beacon = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <g>
    <circle cx={x} cy={y} r={11} fill={color} opacity={0.25} className="animate-glow" />
    <circle cx={x} cy={y} r={4.5} fill={color} stroke={LINE} strokeWidth={2} />
  </g>
);

/** Destellos dorados para las instalaciones en fase Ápice */
function Sparkles({ spots }: { spots: [number, number, number][] }) {
  return (
    <g>
      {spots.map(([x, y, s], i) => (
        <path
          key={i}
          className="mx-twinkle"
          style={{ animationDelay: `-${(i * 0.5).toFixed(1)}s` }}
          d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
          fill="#fef3c7"
        />
      ))}
    </g>
  );
}

const glare = (x: number, y: number, rx: number, ry: number) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={0.4} transform={`rotate(-25 ${x} ${y})`} />;

/** Crecimiento suave dentro de una misma fase */
const within = (level: number) => level - TIER_STARTS[tierFor(level) - 1];

/** Cápsula de regeneración / tanque de cristal con líquido */
function GlassTank({ x, y, r, h, P, liquid = 0.6 }: { x: number; y: number; r: number; h: number; P: BuildingPalette; liquid?: number }) {
  const lh = h * liquid;
  return (
    <g>
      <ellipse cx={x} cy={y + 2} rx={r + 4} ry={(r + 4) / 2} fill="#000" opacity={0.3} />
      <Cyl x={x} y={y} r={r} h={h} fill={`${P.light}40`} top={`${P.light}66`} sw={SW - 0.5} />
      <path d={`M${x - r + 3} ${y - 3} L${x - r + 3} ${y - lh} A${r - 3} ${(r - 3) / 2} 0 0 0 ${x + r - 3} ${y - lh} L${x + r - 3} ${y - 3} A${r - 3} ${(r - 3) / 2} 0 0 1 ${x - r + 3} ${y - 3} Z`} fill={P.main} opacity={0.85} />
      {[0, 1].map((i) => (
        <circle key={i} cx={x - 3 + i * 6} cy={y - lh + 4} r={2} fill={P.light} className="mx-float" style={{ animationDelay: `-${i * 1.4}s`, animationDuration: '2.8s' }} />
      ))}
      <line x1={x - r * 0.45} y1={y - h * 0.85} x2={x - r * 0.45} y2={y - h * 0.2} stroke="#fff" strokeOpacity={0.5} strokeWidth={2.5} strokeLinecap="round" />
      <Cyl x={x} y={y} z={h} r={r + 2} h={5} fill={METAL.left} top={METAL.top} sw={SW - 0.5} />
    </g>
  );
}

/* ==========================================================================
   Enfermería · módulo clínico con invernadero de cristal y cápsulas
   ========================================================================== */
export function infirmaryArt({ level, P }: ArtProps): Art {
  const tier = tierFor(level);
  const w = within(level);
  const z0 = 10;
  const a = 0.72;
  const b = 0.58;
  const mh = [0, 38, 46, 52, 58][tier] + w * 2;
  const roofY = -(z0 + mh);
  const roofC = iso(0, 0, z0 + mh);
  const domeR = 30 + tier * 3;

  const pods: Pt[] = [iso(1.0, -0.2), iso(0.95, 0.45), iso(0.35, 0.98)].slice(0, Math.max(0, tier - 1));

  const node = (
    <g>
      <Pad a={1.2} P={P} tier={tier} />
      {/* Ala trasera (fase Colonia) */}
      {tier >= 3 && (
        <g>
          <IsoBox a={0.42} b={0.32} h={mh * 0.62} z={z0} ox={-0.25} oy={-0.82} {...PANEL} />
          {band(0.42, 0.32, z0 + mh * 0.62 - 6, P.main, 4, -0.25, -0.82)}
        </g>
      )}
      {/* Módulo principal */}
      <IsoBox a={a} b={b} h={mh} z={z0} {...PANEL} />
      {band(a, b, z0 + mh * 0.22, P.main)}
      {tier >= 4 && band(a, b, z0 + mh - 1, GOLD, 4)}
      {/* Puerta y ventanas (cara izquierda) */}
      <polygon points={faceQuad('L', a, b, 0.4, 0.62, z0, z0 + 22)} fill="#0d3b2e" stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />
      <polygon points={faceQuad('L', a, b, 0.4, 0.62, z0 + 18, z0 + 22)} fill={P.main} />
      {[
        [0.1, 0.3],
        [0.72, 0.9]
      ].map(([t1, t2], i) => (
        <polygon key={i} points={faceQuad('L', a, b, t1, t2, z0 + mh * 0.48, z0 + mh * 0.48 + 12)} fill={P.light} stroke={LINE} strokeWidth={2} className={i ? 'mx-pulse' : ''} />
      ))}
      {/* Rótulo con la cruz (cara derecha) */}
      <polygon points={faceQuad('R', a, b, 0.28, 0.72, z0 + mh * 0.38, z0 + mh * 0.86)} fill="#f8fffd" stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />
      <polygon points={faceQuad('R', a, b, 0.36, 0.64, z0 + mh * 0.58, z0 + mh * 0.66)} fill={P.main} />
      <polygon points={faceQuad('R', a, b, 0.455, 0.545, z0 + mh * 0.44, z0 + mh * 0.8)} fill={P.main} />
      {/* Cubierta */}
      {tier === 1 && <IsoBox a={0.16} h={10} z={z0 + mh} ox={-0.3} oy={0.15} {...METAL} sw={SW - 1} />}
      {tier >= 2 && (
        <g>
          <ellipse cx={roofC.x} cy={roofY} rx={domeR + 4} ry={(domeR + 4) / 2} fill={METAL.left} stroke={LINE} strokeWidth={SW - 0.5} />
          <path d={domePath(roofC.x, roofY - 2, domeR)} fill={`${P.main}40`} stroke={LINE} strokeWidth={SW} />
          {/* Plantas medicinales dentro del invernadero */}
          {[-0.45, -0.05, 0.38].map((f, i) => (
            <ellipse key={i} cx={roofC.x + f * domeR} cy={roofY - 8 - (i % 2) * 6} rx={domeR * 0.2} ry={domeR * 0.28} fill={i % 2 ? '#22c55e' : P.deep} opacity={0.8} />
          ))}
          {/* Nervios de la cúpula */}
          <path d={`M${roofC.x} ${roofY - 2 - domeR * 0.95} Q${roofC.x - domeR * 0.15} ${roofY - domeR * 0.4} ${roofC.x} ${roofY - 2 + domeR / 2}`} fill="none" stroke={LINE} strokeOpacity={0.5} strokeWidth={2} />
          <path d={`M${roofC.x - domeR} ${roofY - 2} A${domeR} ${domeR * 0.3} 0 0 0 ${roofC.x + domeR} ${roofY - 2}`} fill="none" stroke={LINE} strokeOpacity={0.5} strokeWidth={2} transform={`translate(0 ${-domeR * 0.45})`} />
          {glare(roofC.x - domeR * 0.45, roofY - domeR * 0.65, domeR * 0.22, domeR * 0.09)}
          {tier >= 4 && <Beacon x={roofC.x} y={roofY - domeR - 8} color={GOLD} />}
        </g>
      )}
      {/* Cápsulas de regeneración */}
      {pods.length > 0 && (
        <path d={`M${pods[0].x} ${pods[0].y - 14} Q${pods[0].x - 14} ${pods[0].y - 30} ${iso(a, 0).x - 4} ${iso(a, 0).y - z0 - 18}`} fill="none" stroke={LINE} strokeWidth={7} strokeLinecap="round" />
      )}
      {pods.map((p, i) => (
        <GlassTank key={`p${i}`} x={p.x} y={p.y - 10} r={10} h={30} P={P} liquid={0.55} />
      ))}
      {tier >= 4 && (
        <Sparkles
          spots={[
            [-70, roofY - 4, 5],
            [64, roofY - 24, 4]
          ]}
        />
      )}
    </g>
  );
  return { node, height: -roofY + (tier >= 2 ? domeR + (tier >= 4 ? 20 : 10) : 22) };
}

/* ==========================================================================
   Extractor de biomasa · biorreactor industrial con tanques y chimenea
   ========================================================================== */
export function extractorArt({ level, P, uid }: ArtProps): Art {
  const tier = tierFor(level);
  const w = within(level);
  const z0 = 10;
  const r = [0, 28, 33, 37, 41][tier];
  const vh = [0, 46, 58, 68, 76][tier] + w * 3;
  const by = -z0;
  const ty = by - vh;
  const bandCol = tier >= 4 ? GOLD : P.deep;
  const coneTop = ty - r * 0.6;

  const node = (
    <g>
      <IsoBox a={1.05} h={z0} top="#3a4f54" left="#26363a" right="#1a2629" line="#04130f" />
      <polygon points={pts(diamond(0, 0, 0.93, 0.93, z0))} fill="none" stroke={tier >= 4 ? GOLD : P.main} strokeWidth={3} strokeLinejoin="round" opacity={0.85} />
      {/* Tanque trasero (fase Colonia) */}
      {tier >= 3 && (
        <g>
          <path d={`M${iso(-0.6, -0.5).x + 12} ${iso(-0.6, -0.5).y - 30} L${-r + 2} ${by - vh * 0.6}`} stroke={LINE} strokeWidth={7} strokeLinecap="round" />
          <GlassTank x={iso(-0.6, -0.5).x} y={iso(-0.6, -0.5).y - z0} r={15} h={40} P={P} liquid={0.7} />
        </g>
      )}
      {/* Cuba principal */}
      <Cyl r={r} h={vh} z={z0} fill={`url(#${uid}-metal)`} top={METAL.top} />
      {[0.18, 0.92].concat(tier >= 3 ? [0.55] : []).map((f, i) => (
        <path key={i} d={ringFront(0, by - vh * f, r)} fill="none" stroke={bandCol} strokeWidth={5} />
      ))}
      {/* Mirilla con la biomasa burbujeando */}
      <rect x={-r * 0.38} y={by - vh * 0.82} width={r * 0.76} height={vh * 0.56} rx={r * 0.3} fill="#1a1205" stroke={LINE} strokeWidth={2.5} />
      <rect x={-r * 0.38 + 3} y={by - vh * 0.82 + vh * 0.56 * 0.35} width={r * 0.76 - 6} height={vh * 0.56 * 0.65 - 3} rx={r * 0.22} fill={P.main} className="mx-pulse" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={-r * 0.15 + i * r * 0.15} cy={by - vh * 0.35} r={2.2} fill={P.light} className="mx-float" style={{ animationDelay: `-${i * 0.9}s`, animationDuration: '2.4s' }} />
      ))}
      {/* Escalerilla (fase Colonia) */}
      {tier >= 3 && (
        <g stroke={LINE} strokeWidth={2}>
          <line x1={-r * 0.82} y1={by + 4} x2={-r * 0.82} y2={ty + 6} />
          <line x1={-r * 0.62} y1={by + 6} x2={-r * 0.62} y2={ty + 8} />
          {Array.from({ length: Math.floor(vh / 9) }, (_, i) => (
            <line key={i} x1={-r * 0.82} y1={by - i * 9} x2={-r * 0.62} y2={by - i * 9 + 1} />
          ))}
        </g>
      )}
      {/* Tejado cónico y chimenea */}
      <path d={`M${-r} ${ty} L0 ${coneTop} L${r} ${ty} A${r} ${r / 2} 0 0 1 ${-r} ${ty} Z`} fill={METAL.left} stroke={LINE} strokeWidth={SW} strokeLinejoin="round" />
      <path d={`M0 ${coneTop} L${r} ${ty} A${r} ${r / 2} 0 0 1 ${r * 0.2} ${ty + r * 0.48} Z`} fill={METAL.right} opacity={0.7} />
      {[r * 0.35].concat(tier >= 4 ? [-r * 0.4] : []).map((cx, k) => (
        <g key={k}>
          <Cyl x={cx} y={ty - r * 0.25} r={6} h={20 + tier * 2} fill={METAL.left} top="#2a3437" sw={SW - 1} />
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={cx + (i - 1) * 3}
              cy={ty - r * 0.25 - 26 - tier * 2}
              r={5 + i}
              fill={i === 1 ? P.light : '#e8eef0'}
              opacity={0.75}
              className="mx-float"
              style={{ animationDelay: `-${(i * 1.4 + k).toFixed(1)}s`, animationDuration: '4s' }}
            />
          ))}
        </g>
      ))}
      {/* Tanque delantero y tubería (fase Cultivo) */}
      {tier >= 2 && (
        <g>
          <path d={`M${iso(0.78, 0.4).x - 12} ${iso(0.78, 0.4).y - z0 - 26} Q${r + 8} ${by - 34} ${r - 2} ${by - vh * 0.4}`} fill="none" stroke={LINE} strokeWidth={8} strokeLinecap="round" />
          <path d={`M${iso(0.78, 0.4).x - 12} ${iso(0.78, 0.4).y - z0 - 26} Q${r + 8} ${by - 34} ${r - 2} ${by - vh * 0.4}`} fill="none" stroke={P.main} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="6 8" className="iso-flow" />
          <GlassTank x={iso(0.78, 0.4).x} y={iso(0.78, 0.4).y - z0} r={14} h={36} P={P} liquid={0.65} />
        </g>
      )}
      {/* Palés de material (fase Ápice) */}
      {tier >= 4 && (
        <g>
          <IsoBox a={0.18} h={12} z={z0} ox={-0.6} oy={0.7} top="#d6a85a" left="#a87b32" right="#7c5a22" />
          <IsoBox a={0.14} h={10} z={z0 + 12} ox={-0.6} oy={0.7} top="#d6a85a" left="#a87b32" right="#7c5a22" />
          <Sparkles
            spots={[
              [-r - 26, ty, 5],
              [r + 22, coneTop, 4]
            ]}
          />
        </g>
      )}
    </g>
  );
  return { node, height: -coneTop + 40 + tier * 2 };
}

/* ==========================================================================
   Incubadora de entrenamiento · arena con diana / dron holográfico
   ========================================================================== */
export function dojoArt({ level, P, uid }: ArtProps): Art {
  const tier = tierFor(level);
  const w = within(level);
  const h1 = 12;
  const h2 = tier >= 3 ? 14 : 0;
  const floor = h1 + h2;
  const pillarH = 44 + tier * 8 + w * 3;
  const s = 13 + tier * 2 + w;
  const dy = -floor - 58 - tier * 5;
  const accent = tier >= 4 ? GOLD : P.main;

  const pillar = (gx: number, gy: number, key: string, banner = false) => {
    const b = iso(gx, gy, floor);
    return (
      <g key={key}>
        <IsoBox a={0.13} h={pillarH} z={floor} ox={gx} oy={gy} {...METAL} sw={SW - 0.5} />
        {banner && (
          <path
            d={`M${b.x} ${b.y - pillarH + 8} l0 28 l${gx < 0 ? 10 : -10} -6 l${gx < 0 ? 10 : -10} 6 l0 -28 z`}
            fill={accent}
            stroke={LINE}
            strokeWidth={2.5}
            strokeLinejoin="round"
            className="mx-sway-soft"
          />
        )}
        <Beacon x={b.x} y={b.y - pillarH - 6} color={accent} />
      </g>
    );
  };

  const node = (
    <g>
      <IsoBox a={1.3} h={h1} top="#3a4f54" left="#26363a" right="#1a2629" line="#04130f" />
      {tier >= 3 && <IsoBox a={1.0} h={h2} z={h1} top="#46333b" left="#33252b" right="#251a1f" line="#04130f" />}
      {/* Marcas de la arena */}
      <ellipse cx={0} cy={-floor} rx={58} ry={29} fill="none" stroke={P.main} strokeWidth={3.5} strokeDasharray="14 9" className="iso-flow" opacity={0.9} />
      <ellipse cx={0} cy={-floor} rx={36} ry={18} fill={P.main} opacity={0.15} />
      <polyline points={pts([iso(-1.15, 0, floor), iso(-0.75, 0, floor)])} stroke={P.main} strokeWidth={3} opacity={0.6} />
      <polyline points={pts([iso(0.75, 0, floor), iso(1.15, 0, floor)])} stroke={P.main} strokeWidth={3} opacity={0.6} />
      {tier >= 3 && pillar(-0.85, -0.85, 'pn')}
      {tier >= 2 && pillar(-0.85, 0.85, 'pw', tier >= 3)}
      {tier >= 2 && pillar(0.85, -0.85, 'pe', tier >= 3)}

      {tier === 1 ? (
        /* Diana de entrenamiento sobre un poste */
        <g>
          <ellipse cx={0} cy={-floor} rx={12} ry={5} fill="#000" opacity={0.35} />
          <rect x={-3.5} y={-floor - 46} width={7} height={46} fill="#7d989e" stroke={LINE} strokeWidth={2.5} />
          <g transform={`translate(0 ${-floor - 54})`}>
            <ellipse rx={22} ry={24} fill="#f8fafc" stroke={LINE} strokeWidth={SW} />
            <ellipse rx={15} ry={16.5} fill={P.main} />
            <ellipse rx={9} ry={10} fill="#f8fafc" />
            <ellipse rx={4} ry={4.5} fill={P.deep} />
          </g>
        </g>
      ) : (
        /* Emisor y dron holográfico de prácticas */
        <g>
          <polygon points={`-9,${-floor - 6} 9,${-floor - 6} ${s * 1.1},${dy} ${-s * 1.1},${dy}`} fill={P.main} opacity={0.16} />
          <Cyl r={13} h={8} z={floor} fill={METAL.left} top="#2a3437" />
          <ellipse cx={0} cy={-floor - 8} rx={8} ry={4} fill={P.main} className="animate-glow" />
          <g className="mx-bob">
            <ellipse cx={0} cy={dy} rx={s * 1.9} ry={s * 0.6} fill="none" stroke={accent} strokeWidth={2.5} strokeDasharray="6 6" className="iso-flow" />
            <polygon points={`${-s},${dy} 0,${dy - s * 1.4} ${s},${dy}`} fill={P.light} stroke={LINE} strokeWidth={SW - 0.5} strokeLinejoin="round" />
            <polygon points={`0,${dy - s * 1.4} ${s},${dy} 0,${dy + s * 0.25}`} fill={P.main} opacity={0.55} />
            <polygon points={`${-s},${dy} ${s},${dy} 0,${dy + s * 1.4}`} fill={`url(#${uid}-TRAINING_DOJO-body)`} stroke={LINE} strokeWidth={SW - 0.5} strokeLinejoin="round" />
            <circle cx={0} cy={dy + 1} r={s * 0.28} fill="#fff" stroke={LINE} strokeWidth={2} className="animate-glow" />
          </g>
        </g>
      )}
      {tier >= 3 && pillar(0.85, 0.85, 'ps')}
      {tier >= 4 && (
        <Sparkles
          spots={[
            [-70, dy, 5],
            [66, dy - 20, 4],
            [0, dy - s * 1.4 - 18, 4.5]
          ]}
        />
      )}
    </g>
  );
  return { node, height: tier === 1 ? floor + 84 : -dy + s * 1.4 + 18 };
}

/* ==========================================================================
   Torre de mando · torre de vigilancia con cabina de cristal y radar
   ========================================================================== */
export function commandArt({ level, P, uid }: ArtProps): Art {
  const tier = tierFor(level);
  const w = within(level);
  const a = 0.4;
  const z0 = 10;
  const towerH = [0, 48, 72, 96, 114][tier] + w * 4;
  const deckZ = z0 + towerH;
  const cabH = 24;
  const roofZ = deckZ + cabH;
  const roofTopY = -(roofZ + 7);
  const cabMid = lerp(iso(-0.5, 0.5), iso(0.5, 0.5), 0.5);

  // Ventanas iluminadas en la cara izquierda (una por nivel)
  const rows = Math.max(1, Math.ceil(level / 2));
  const windows = Array.from({ length: level }, (_, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const t1 = 0.18 + col * 0.42;
    const zz = z0 + 10 + row * ((towerH - 18) / rows);
    return <polygon key={i} points={faceQuad('L', a, a, t1, t1 + 0.22, zz, zz + 8)} fill="#fef9c3" stroke={LINE} strokeWidth={1.5} className={i % 3 === 0 ? 'mx-pulse' : ''} />;
  });

  const node = (
    <g>
      <Pad a={1.2} P={P} tier={tier} />
      {/* Antena con baliza (fase Colonia), detrás */}
      {tier >= 3 && (
        <g>
          <line x1={-30} y1={roofTopY + 4} x2={-30} y2={roofTopY - 44} stroke={LINE} strokeWidth={5} strokeLinecap="round" />
          <line x1={-30} y1={roofTopY + 4} x2={-30} y2={roofTopY - 44} stroke="#cfe9ee" strokeWidth={2} strokeLinecap="round" />
          <Beacon x={-30} y={roofTopY - 48} color="#fb7185" />
        </g>
      )}
      {/* Fuste */}
      <IsoBox a={a} h={towerH} z={z0} top={METAL.top} left={`url(#${uid}-COMMAND_POST-left)`} right={P.deep} />
      {windows}
      {tier >= 2 && [0.35, 0.7].slice(0, tier - 1).map((f, i) => <React.Fragment key={i}>{band(a, a, z0 + towerH * f, tier >= 4 ? GOLD : P.main, 5)}</React.Fragment>)}
      {/* Anexo (fase Colonia) */}
      {tier >= 3 && (
        <g>
          <IsoBox a={0.3} b={0.36} h={30} z={z0} ox={0.75} oy={0.35} {...PANEL} />
          <polygon points={faceQuad('L', 0.3, 0.36, 0.25, 0.75, z0 + 12, z0 + 20, 0.75, 0.35)} fill={P.light} stroke={LINE} strokeWidth={2} className="mx-pulse" />
        </g>
      )}
      {/* Cabina de observación acristalada */}
      <IsoBox a={0.56} h={5} z={deckZ - 5} {...METAL} />
      <IsoBox a={0.5} h={cabH} z={deckZ} top="none" left={`${P.main}55`} right={`${P.deep}88`} />
      <polygon points={faceQuad('L', 0.5, 0.5, 0.08, 0.92, deckZ + 6, deckZ + cabH - 6)} fill={P.light} opacity={0.35} className="mx-pulse" />
      {/* Montante central de la cabina */}
      <line x1={cabMid.x} y1={cabMid.y - deckZ} x2={cabMid.x} y2={cabMid.y - deckZ - cabH} stroke={LINE} strokeWidth={2.5} />
      <IsoBox a={0.62} h={7} z={roofZ} top={tier >= 4 ? GOLD : '#5b7f88'} left="#3f5e66" right="#2c464d" />
      {/* Antena corta (fase Brote) o radar giratorio (fase Cultivo+) */}
      {tier === 1 ? (
        <g>
          <line x1={10} y1={roofTopY + 2} x2={10} y2={roofTopY - 22} stroke={LINE} strokeWidth={4} strokeLinecap="round" />
          <Beacon x={10} y={roofTopY - 25} color={P.main} />
        </g>
      ) : (
        <g transform={`translate(8 ${roofTopY + 2})`}>
          <line x1={0} y1={0} x2={0} y2={-16} stroke={LINE} strokeWidth={5} />
          <g className="iso-radar">
            <path d={`M-${16 + tier * 2} -26 Q0 -2 ${16 + tier * 2} -26 Q0 -14 -${16 + tier * 2} -26 Z`} fill="#e2f3f6" stroke={LINE} strokeWidth={2.6} strokeLinejoin="round" />
            <circle cx={0} cy={-28} r={3} fill={P.main} stroke={LINE} strokeWidth={1.6} />
          </g>
        </g>
      )}
      {/* Anillo holográfico y bandera (fase Ápice) */}
      {tier >= 4 && (
        <g>
          <ellipse cx={0} cy={-(deckZ + cabH / 2)} rx={54} ry={20} fill="none" stroke={GOLD} strokeWidth={3} strokeDasharray="10 8" className="iso-flow" />
          <line x1={-44} y1={-(z0 + 4)} x2={-44} y2={-(z0 + 64)} stroke={LINE} strokeWidth={3.5} />
          <path d={`M-44 ${-(z0 + 64)} l26 7 l-26 7 z`} fill={P.main} stroke={LINE} strokeWidth={2} className="mx-sway-soft" />
          <Sparkles
            spots={[
              [-60, roofTopY, 4.5],
              [50, roofTopY - 30, 5]
            ]}
          />
        </g>
      )}
    </g>
  );
  return { node, height: -roofTopY + (tier === 1 ? 34 : 36) + (tier >= 3 ? 10 : 0) };
}

export const ART: Record<string, (p: ArtProps) => Art> = {
  INFIRMARY: infirmaryArt,
  BIO_EXTRACTOR: extractorArt,
  TRAINING_DOJO: dojoArt,
  COMMAND_POST: commandArt
};

/* ==========================================================================
   Núcleo de la colonia · reactor de contención que crece con la etapa
   ========================================================================== */
export function hubArt(stage: number, uid: string): Art {
  const r = [0, 26, 30, 34, 38][stage];
  const ch = [0, 50, 58, 66, 74][stage];
  const z0 = 12;
  const baseH = 14;
  const by = -(z0 + baseH);
  const ty = by - ch;
  const accent = stage >= 4 ? GOLD : '#1fd58e';
  const P = { main: '#1fd58e', light: '#c9fde6', deep: '#0b6b47', line: LINE };

  const pylon = (gx: number, gy: number, key: string) => {
    const b = iso(gx, gy, z0);
    return (
      <g key={key}>
        <IsoBox a={0.09} h={38} z={z0} ox={gx} oy={gy} {...METAL} sw={SW - 1} />
        <Beacon x={b.x} y={b.y - 44} color={accent} />
      </g>
    );
  };

  const node = (
    <g>
      <Pad a={1.1} h={z0} P={P} tier={stage} round />
      {/* Conductos de energía hacia los caminos */}
      {stage >= 2 &&
        [
          [-1, 0],
          [0, -1],
          [1, 0],
          [0, 1]
        ].map(([gx, gy], i) => {
          const p = iso(gx * 1.05, gy * 1.05, z0);
          return <line key={i} x1={0} y1={-z0} x2={p.x} y2={p.y} stroke={P.main} strokeWidth={4} strokeDasharray="6 8" className="iso-flow" opacity={0.8} />;
        })}
      {stage >= 3 && [pylon(-0.75, -0.75, 'a'), pylon(0.75, -0.75, 'b'), pylon(-0.75, 0.75, 'c')]}
      {/* Base metálica */}
      <Cyl r={r + 14} h={baseH} z={z0} fill={`url(#${uid}-metal)`} top={METAL.top} />
      <path d={ringFront(0, by + baseH * 0.5, r + 14)} fill="none" stroke={accent} strokeWidth={3} />
      {/* Columna de contención de cristal con el núcleo */}
      <path d={`M${-r} ${ty} L${-r} ${by} A${r} ${r / 2} 0 0 0 ${r} ${by} L${r} ${ty} Z`} fill="#1fd58e2e" stroke={LINE} strokeWidth={SW} />
      <circle cx={0} cy={(by + ty) / 2} r={r * 0.95} fill="#1fd58e" opacity={0.2} className="mx-pulse" />
      <circle cx={0} cy={(by + ty) / 2} r={r * 0.55} fill={`url(#${uid}-hub-body)`} stroke={LINE} strokeWidth={2.5} className="mx-breathe" />
      {[0.25, 0.75].map((f, i) => (
        <path key={i} d={ringFront(0, by - ch * f, r)} fill="none" stroke={P.light} strokeOpacity={0.5} strokeWidth={2} />
      ))}
      <line x1={-r * 0.6} y1={ty + 8} x2={-r * 0.6} y2={by - 4} stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" />
      {/* Tapa superior */}
      <Cyl r={r + 6} h={10} z={z0 + baseH + ch} fill={`url(#${uid}-metal)`} top={METAL.top} />
      <ellipse cx={0} cy={ty - 10} rx={r * 0.45} ry={r * 0.22} fill={accent} className="animate-glow" />
      {stage >= 3 && pylon(0.75, 0.75, 'd')}
      {/* Partículas en órbita */}
      {stage >= 2 && (
        <g transform={`translate(0 ${(by + ty) / 2}) scale(1 0.42)`}>
          <g className="iso-orbit">
            <circle r={r + 30} fill="none" stroke="#9bf7cf" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="4 8" />
            {Array.from({ length: stage + 1 }, (_, i) => {
              const ang = (i / (stage + 1)) * Math.PI * 2;
              return <circle key={i} cx={Math.cos(ang) * (r + 30)} cy={Math.sin(ang) * (r + 30)} r={5.5} fill={['#fb7185', '#22d3ee', '#c084fc', '#fbbf24', '#34d399'][i % 5]} stroke={LINE} strokeWidth={2.2} />;
            })}
          </g>
        </g>
      )}
      {stage >= 4 && <ellipse cx={0} cy={ty - 28} rx={26} ry={8} fill="none" stroke={GOLD} strokeWidth={4} className="mx-pulse" />}
    </g>
  );
  return { node, height: -ty + (stage >= 4 ? 44 : 26) };
}
