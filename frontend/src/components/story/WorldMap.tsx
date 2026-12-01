import React, { useEffect, useId, useRef, useState } from 'react';
import { TYPE_META, typeMeta, DiseaseType } from '../../theme';
import { CONTINENT_BOUNDS, CONTINENT_LABEL, CONTINENT_PATHS, GRATICULE, WATER_PATHS, project } from './worldShapes';
import { Continent, Province } from './types';

/* ==========================================================================
   Mapamundi de la pandemia (SVG)
   --------------------------------------------------------------------------
   - Vista global: continentes con su % de infección y chinchetas pequeñas.
   - Clic en un continente (o en una chincheta) → zoom suave al continente.
   - Clic en una provincia → se abre su ficha encima de la chincheta
     (en móvil, debajo del mapa) con el botón «Desplegar virus».
   ========================================================================== */

const GLOBAL_VB = { x: 0, y: 12, w: 1000, h: 470 };

interface Props {
  continents: Continent[];
  focus: Continent | null;
  selected: Province | null;
  onContinent: (c: Continent | null) => void;
  onProvince: (c: Continent, p: Province | null) => void;
  /** Ficha de la provincia seleccionada (se coloca sobre su chincheta) */
  popover?: React.ReactNode;
}

/** Chincheta: cabeza redonda centrada en (0, -15) y punta en (0, 0) */
const PIN = 'M0 0 C-3 -5 -9 -9 -9 -15 A9 9 0 1 1 9 -15 C9 -9 3 -5 0 0Z';

function PinIcon({ p }: { p: Province }) {
  if (p.isInfected) {
    // Biohazard simplificado: tres lóbulos y un núcleo
    return (
      <g fill="#04110d">
        {[0, 120, 240].map((a) => (
          <circle key={a} cx={Math.sin((a * Math.PI) / 180) * 3.4} cy={-15 - Math.cos((a * Math.PI) / 180) * 3.4} r={2.5} />
        ))}
        <circle cx={0} cy={-15} r={1.6} fill="#fff" />
      </g>
    );
  }
  if (!p.isUnlocked) {
    return (
      <g fill="none" stroke="#9fb2b8" strokeWidth={1.6}>
        <rect x={-3.5} y={-15} width={7} height={5.5} rx={1} fill="#9fb2b8" stroke="none" />
        <path d="M-2.2 -15 V-17.5 A2.2 2.2 0 0 1 2.2 -17.5 V-15" />
      </g>
    );
  }
  // Disponible: cruz médica (hay un médico protegiéndola)
  return <path d="M-1.6 -20.5 h3.2 v4 h4 v3.2 h-4 v4 h-3.2 v-4 h-4 v-3.2 h4 z" fill={p.isBoss ? '#fff' : '#e11d48'} />;
}

export const WorldMap: React.FC<Props> = ({ continents, focus, selected, onContinent, onProvince, popover }) => {
  const uid = 'wm' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1000, h: 500 });
  const [vb, setVb] = useState(GLOBAL_VB);
  const vbRef = useRef(vb);
  vbRef.current = vb;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Zoom suave hacia el continente enfocado
  useEffect(() => {
    let target = GLOBAL_VB;
    if (focus) {
      const b = CONTINENT_BOUNDS[focus.mapKey];
      if (b) {
        const ratio = GLOBAL_VB.w / GLOBAL_VB.h;
        const w = Math.min(1000, Math.max(b.w + 90, (b.h + 70) * ratio, 260));
        const h = w / ratio;
        target = { x: Math.max(0, Math.min(1000 - w, b.x + b.w / 2 - w / 2)), y: Math.max(0, Math.min(500 - h, b.y + b.h / 2 - h / 2)), w, h };
      }
    }
    const from = vbRef.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 600);
      const e = 1 - Math.pow(1 - t, 3);
      setVb({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e });
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [focus?.mapKey]);

  const k = vb.w / 1000; // mantiene chinchetas y textos con tamaño constante en pantalla
  const zoomed = !!focus;
  const narrow = box.w < 640;

  // Píxel de pantalla de un punto del mapa (para colocar la ficha)
  const s = Math.min(box.w / vb.w, box.h / vb.h);
  const toPx = (x: number, y: number) => ({ x: (box.w - vb.w * s) / 2 + (x - vb.x) * s, y: (box.h - vb.h * s) / 2 + (y - vb.y) * s });

  let popStyle: React.CSSProperties | null = null;
  if (selected && popover && !narrow) {
    const p = toPx(selected.mapX, selected.mapY);
    // Al lado de la chincheta (derecha si cabe, si no izquierda) para no tapar las provincias vecinas
    const W = 290;
    const H = 300;
    const right = p.x + 26 + W < box.w - 8;
    const left = right ? p.x + 26 : Math.max(8, p.x - 26 - W);
    const top = Math.max(8, Math.min(box.h - H - 8, p.y - H / 2 - 12));
    popStyle = { left, top, width: W };
  }

  return (
    <div>
      <div ref={boxRef} className="relative aspect-[2.1/1] min-h-[240px] w-full overflow-hidden">
        <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="absolute inset-0 block h-full w-full" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id={`${uid}-ocean`} cx="50%" cy="45%" r="75%">
              <stop offset="0" stopColor="#0b2a31" />
              <stop offset="1" stopColor="#040e12" />
            </radialGradient>
            <linearGradient id={`${uid}-land`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2f6b55" />
              <stop offset="1" stopColor="#1b4538" />
            </linearGradient>
            <linearGradient id={`${uid}-locked`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#25343a" />
              <stop offset="1" stopColor="#18242a" />
            </linearGradient>
            {(Object.keys(TYPE_META) as DiseaseType[]).map((t) => (
              <radialGradient key={t} id={`${uid}-inf-${t}`}>
                <stop offset="0" stopColor={TYPE_META[t].hex} stopOpacity={0.95} />
                <stop offset="0.6" stopColor={TYPE_META[t].hex} stopOpacity={0.6} />
                <stop offset="1" stopColor={TYPE_META[t].hex} stopOpacity={0} />
              </radialGradient>
            ))}
            {continents.map((c) => (
              <clipPath key={c.id} id={`${uid}-clip-${c.mapKey}`}>
                {(CONTINENT_PATHS[c.mapKey] ?? []).map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </clipPath>
            ))}
          </defs>

          {/* Océano con paralelos y meridianos */}
          <rect x={-100} y={-100} width={1200} height={700} fill={`url(#${uid}-ocean)`} data-sfx={selected || focus ? 'back' : 'none'} onClick={() => (selected ? onProvince(focus!, null) : onContinent(null))} />
          <path d={GRATICULE} fill="none" stroke="#5eead4" strokeOpacity={0.08} strokeWidth={0.8 * k} strokeDasharray={`${3 * k} ${4 * k}`} pointerEvents="none" />

          {/* Continentes */}
          {continents.map((c) => {
            const paths = CONTINENT_PATHS[c.mapKey] ?? [];
            const isFocus = focus?.id === c.id;
            const dim = zoomed && !isFocus;
            const glow = c.isCompleted ? typeMeta(c.diseaseType).hex : c.isUnlocked ? '#1fd58e' : '#3b5a63';
            return (
              <g key={c.id} opacity={dim ? 0.4 : 1} style={{ transition: 'opacity .4s' }}>
                {/* Resplandor de costa */}
                {/* Resplandor de costa: dos trazos anchos semitransparentes (sin filtros, que son caros de repintar) */}
                <g pointerEvents="none" fill="none" stroke={glow} strokeLinejoin="round">
                  {paths.map((d, i) => (
                    <React.Fragment key={i}>
                      <path d={d} strokeWidth={7 * k} strokeOpacity={c.isUnlocked ? 0.1 : 0.05} />
                      <path d={d} strokeWidth={3.5 * k} strokeOpacity={c.isUnlocked ? 0.22 : 0.1} />
                    </React.Fragment>
                  ))}
                </g>
                <g onClick={() => onContinent(c)} style={{ cursor: 'pointer' }} className="wm-continent" data-sfx={focus?.id === c.id ? 'none' : 'zoom'}>
                  {paths.map((d, i) => (
                    <path key={i} d={d} fill={c.isUnlocked ? `url(#${uid}-land)` : `url(#${uid}-locked)`} stroke={c.isUnlocked ? '#4cecaa' : '#3b4f56'} strokeOpacity={c.isUnlocked ? 0.7 : 1} strokeWidth={1.1 * k} strokeLinejoin="round" />
                  ))}
                </g>
                {/* Mancha de infección alrededor de cada provincia infectada */}
                <g clipPath={`url(#${uid}-clip-${c.mapKey})`} pointerEvents="none">
                  {c.missions
                    .filter((m) => m.isInfected)
                    .map((m) => (
                      <circle key={m.id} cx={m.mapX} cy={m.mapY} r={m.isBoss ? 70 : 46} fill={`url(#${uid}-inf-${m.infectedBy ?? 'VIRAL'})`} className="wm-spread" />
                    ))}
                </g>
              </g>
            );
          })}
          {WATER_PATHS.map((d, i) => (
            <path key={i} d={d} fill="#0a2329" stroke="#4cecaa" strokeOpacity={0.3} strokeWidth={0.8 * k} pointerEvents="none" />
          ))}

          {/* Rutas de contagio entre provincias vecinas (continente enfocado) */}
          {focus &&
            (() => {
              const byKey = new Map(focus.missions.map((m) => [m.regionKey, m]));
              const seen = new Set<string>();
              const out: React.ReactNode[] = [];
              focus.missions.forEach((m) =>
                m.links.forEach((key) => {
                  const n = byKey.get(key);
                  const id = [m.regionKey, key].sort().join('|');
                  if (!n || seen.has(id)) return;
                  seen.add(id);
                  const both = m.isInfected && n.isInfected;
                  const mx = (m.mapX + n.mapX) / 2;
                  const my = (m.mapY + n.mapY) / 2 - 12 * k;
                  out.push(
                    <path
                      key={id}
                      d={`M${m.mapX} ${m.mapY} Q${mx} ${my} ${n.mapX} ${n.mapY}`}
                      fill="none"
                      stroke={both ? typeMeta(m.infectedBy ?? 'VIRAL').hex : '#e2fff4'}
                      strokeOpacity={both ? 0.85 : 0.35}
                      strokeWidth={1.8 * k}
                      strokeDasharray={both ? undefined : `${4 * k} ${4 * k}`}
                      pointerEvents="none"
                    />
                  );
                })
              );
              return out;
            })()}

          {/* Chinchetas */}
          {continents.map((c) => {
            if (!c.isUnlocked && focus?.id !== c.id) return null;
            const isFocus = focus?.id === c.id;
            return c.missions.map((m) => {
              const isSel = selected?.id === m.id;
              const sc = k * (isFocus ? (m.isBoss ? 1.35 : 1) : m.isBoss ? 0.7 : 0.55) * (isSel ? 1.25 : 1);
              const col = m.isInfected ? typeMeta(m.infectedBy ?? 'VIRAL').hex : !m.isUnlocked ? '#4b5d63' : m.isBoss ? '#e11d48' : '#f1fffa';
              return (
                <g
                  key={m.id}
                  transform={`translate(${m.mapX} ${m.mapY})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onProvince(c, m);
                  }}
                  style={{ cursor: 'pointer' }}
                  className="wm-pin"
                  data-sfx={isFocus ? 'pop' : 'zoom'}
                >
                  {isFocus && m.isUnlocked && !m.isInfected && <ellipse cx={0} cy={0} rx={12 * k} ry={5 * k} fill="none" stroke={m.isBoss ? '#fb7185' : '#1fd58e'} strokeWidth={2 * k} className="wm-ping" />}
                  {isSel && <ellipse cx={0} cy={0} rx={13 * k} ry={5.5 * k} fill="#fbbf24" fillOpacity={0.35} stroke="#fbbf24" strokeWidth={1.6 * k} />}
                  <ellipse cx={0} cy={0} rx={5 * sc} ry={2 * sc} fill="#000" opacity={0.45} />
                  <g transform={`scale(${sc})`}>
                    {/* Zona de clic generosa (la chincheta es pequeña en pantalla) */}
                    <circle cx={0} cy={-12} r={isFocus ? 17 : 22} fill="transparent" />
                    <path d={PIN} fill={col} stroke="#04110d" strokeWidth={2.2} strokeLinejoin="round" />
                    <PinIcon p={m} />
                  </g>
                  {isFocus && (
                    <text
                      x={0}
                      y={13 * k}
                      textAnchor="middle"
                      fontSize={10.5 * k}
                      fontWeight={700}
                      fill={m.isUnlocked || m.isInfected ? '#e3ecee' : '#7b8f95'}
                      stroke="#04110d"
                      strokeWidth={3 * k}
                      paintOrder="stroke"
                      style={{ pointerEvents: 'none' }}
                    >
                      {m.title}
                    </text>
                  )}
                </g>
              );
            });
          })}

          {/* Nombres de continente en la vista global */}
          {!zoomed &&
            continents.map((c) => {
              const ll = CONTINENT_LABEL[c.mapKey];
              if (!ll) return null;
              const p = project(ll);
              const pct = Math.round((c.infectedCount / Math.max(1, c.totalProvinces)) * 100);
              return (
                <g key={`l-${c.id}`} style={{ pointerEvents: 'none' }}>
                  <text x={p.x} y={p.y} textAnchor="middle" fontSize={15} fontWeight={800} letterSpacing={1} fill={c.isUnlocked ? '#f0fffa' : '#6b8087'} stroke="#04110d" strokeWidth={4} paintOrder="stroke" fontFamily="Chakra Petch, Inter, sans-serif">
                    {c.isUnlocked ? c.name.toUpperCase() : c.isSecret ? '???' : `🔒 ${c.name.toUpperCase()}`}
                  </text>
                  {c.isUnlocked && (
                    <text x={p.x} y={p.y + 15} textAnchor="middle" fontSize={10} fontWeight={700} fill={c.isCompleted ? '#fbbf24' : '#9bf7cf'} stroke="#04110d" strokeWidth={3} paintOrder="stroke">
                      {c.isCompleted ? 'INFECTADO' : `${pct}% infectado`}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>

        {popStyle && (
          <div className="absolute z-20 animate-popIn" style={popStyle} onClick={(e) => e.stopPropagation()}>
            {popover}
          </div>
        )}
      </div>
      {/* En pantallas estrechas la ficha va debajo del mapa */}
      {selected && popover && narrow && <div className="border-t border-white/[0.06] p-3">{popover}</div>}
    </div>
  );
};

