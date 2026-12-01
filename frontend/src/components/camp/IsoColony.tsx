import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Coins, Heart, Plus, Minus, Maximize2, MousePointerClick, Sparkles } from 'lucide-react';
import { MonsterAvatar } from '../MonsterAvatar';
import { ART, hubArt } from './IsoBuildings';
import { TH, TW, colonyStageFor, diamond, iso, makeRng, paletteFor, pts, slotFor, tierFor, BUILDING_PALETTES } from './colonyModel';

/* ==========================================================================
   Colonia isométrica (SVG)
   --------------------------------------------------------------------------
   Vista 2.5D a lo "juego de construir base": una isla de agar en rejilla
   isométrica con las instalaciones, el núcleo de la colonia, adornos que
   aparecen según la etapa y los monstruos del jugador paseando.

   · Arrastrar para desplazar, botones +/− para el zoom (la rueda sigue
     desplazando la página).
   · Las etiquetas y burbujas de recolección son HTML superpuesto, así se
     leen igual a cualquier zoom.
   ========================================================================== */

export interface ColonyBuilding {
  id: string;
  type: string;
  name: string;
  level: number;
  /** Producción lista para recoger */
  ready?: 'coins' | 'food' | null;
}

export interface ColonyMonster {
  id: string;
  seed: string;
  diseaseType: string;
  rarity: string;
}

interface IsoColonyProps {
  buildings: ColonyBuilding[];
  monsters?: ColonyMonster[];
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
  onCollect?: (id: string) => void;
  className?: string;
}

const GROUND_LINE = '#04130f';

interface Drawable {
  depth: number;
  key: string;
  node: React.ReactNode;
}

/* ---------------------------- Adornos ---------------------------- */
type DecorKind = 'mushroom' | 'pebbles' | 'bubbles' | 'crystal' | 'sprout' | 'lamp' | 'tree';

function decorNode(kind: DecorKind, x: number, y: number, v: number, key: string): React.ReactNode {
  const L = GROUND_LINE;
  switch (kind) {
    case 'mushroom': {
      const cap = ['#c084fc', '#fb7185', '#fbbf24'][Math.floor(v * 3)];
      const s = 0.8 + v * 0.5;
      return (
        <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx={0} cy={1} rx={10} ry={4} fill="#000" opacity={0.3} />
          <rect x={-3.5} y={-14} width={7} height={14} rx={3} fill="#f5e9cf" stroke={L} strokeWidth={2.2} />
          <path d="M-12 -12 Q0 -30 12 -12 Z" fill={cap} stroke={L} strokeWidth={2.4} strokeLinejoin="round" />
          <circle cx={-4} cy={-17} r={2} fill="#fff7e0" />
          <circle cx={4} cy={-20} r={1.6} fill="#fff7e0" />
        </g>
      );
    }
    case 'pebbles':
      return (
        <g key={key} transform={`translate(${x} ${y})`} stroke={L} strokeWidth={2}>
          <ellipse cx={-6} cy={-2} rx={7} ry={4.5} fill="#5f8a7a" />
          <ellipse cx={5} cy={1} rx={5} ry={3.2} fill="#7fa898" />
          <ellipse cx={-6} cy={-4} rx={3} ry={1.2} fill="#fff" opacity={0.3} stroke="none" />
        </g>
      );
    case 'bubbles':
      return (
        <g key={key} transform={`translate(${x} ${y})`}>
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={-6 + i * 6}
              cy={-4 - i * 3}
              r={4 - i}
              fill="#9bf7cf33"
              stroke="#9bf7cf"
              strokeWidth={1.5}
              className="mx-float"
              style={{ animationDelay: `-${(v * 4 + i * 1.3).toFixed(1)}s`, animationDuration: '3.6s' }}
            />
          ))}
        </g>
      );
    case 'crystal': {
      const c = ['#22d3ee', '#c084fc', '#34d399'][Math.floor(v * 3)];
      return (
        <g key={key} transform={`translate(${x} ${y})`} stroke={L} strokeWidth={2.2} strokeLinejoin="round">
          <ellipse cx={0} cy={1} rx={12} ry={4.5} fill="#000" opacity={0.3} stroke="none" />
          <polygon points="-9,0 -12,-14 -6,-22 -3,-2" fill={c} opacity={0.85} />
          <polygon points="-3,1 -2,-30 5,-38 8,-1" fill={c} />
          <polygon points="6,0 9,-18 14,-14 12,1" fill={c} opacity={0.8} />
          <polygon points="-2,-30 5,-38 3,-12" fill="#fff" opacity={0.35} stroke="none" />
          <circle cx={3} cy={-20} r={14} fill={c} opacity={0.12} stroke="none" className="mx-pulse" />
        </g>
      );
    }
    case 'sprout':
      return (
        <g key={key} transform={`translate(${x} ${y})`} stroke={L} strokeWidth={2} strokeLinecap="round" className="mx-sway">
          <path d="M0 0 Q-2 -10 -8 -16" fill="none" stroke="#2f9e6e" strokeWidth={3} />
          <path d="M0 0 Q2 -12 8 -18" fill="none" stroke="#2f9e6e" strokeWidth={3} />
          <circle cx={-8} cy={-17} r={3} fill="#9bf7cf" />
          <circle cx={8} cy={-19} r={3} fill="#fde68a" />
        </g>
      );
    case 'lamp':
      return (
        <g key={key} transform={`translate(${x} ${y})`}>
          <ellipse cx={0} cy={1} rx={8} ry={3.5} fill="#000" opacity={0.35} />
          <rect x={-2.5} y={-40} width={5} height={40} rx={2} fill="#3f5e66" stroke={L} strokeWidth={2} />
          <circle cx={0} cy={-46} r={16} fill="#9bf7cf" opacity={0.15} className="mx-pulse" />
          <circle cx={0} cy={-46} r={7} fill="#c9fde6" stroke={L} strokeWidth={2.2} />
        </g>
      );
    case 'tree': {
      const cap = v > 0.5 ? '#c084fc' : '#fb7185';
      return (
        <g key={key} transform={`translate(${x} ${y})`} strokeLinejoin="round">
          <ellipse cx={0} cy={2} rx={34} ry={13} fill="#000" opacity={0.35} />
          <path d="M-10 0 Q-14 -50 -6 -90 L8 -90 Q14 -50 12 0 Z" fill="#efe3c8" stroke={L} strokeWidth={3} />
          <path d="M-46 -84 C-46 -150 46 -150 46 -84 A46 14 0 0 1 -46 -84 Z" fill={cap} stroke={L} strokeWidth={3} />
          <ellipse cx={-18} cy={-112} rx={7} ry={4.5} fill="#fff7e0" stroke={L} strokeWidth={1.6} />
          <ellipse cx={14} cy={-120} rx={6} ry={4} fill="#fff7e0" stroke={L} strokeWidth={1.6} />
          <ellipse cx={24} cy={-96} rx={5} ry={3} fill="#fff7e0" stroke={L} strokeWidth={1.6} />
          <ellipse cx={-3} cy={-50} rx={2.5} ry={14} fill="#fff" opacity={0.35} />
        </g>
      );
    }
  }
}

/* ========================================================================== */

export const IsoColony: React.FC<IsoColonyProps> = ({ buildings, monsters = [], selectedId, hoveredId, onSelect, onHover, onCollect, className = '' }) => {
  const uid = 'iso' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 540 });
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);

  const colonyLevel = buildings.reduce((s, b) => s + b.level, 0);
  const stage = colonyStageFor(colonyLevel);
  const R = stage.radius;

  /* ---- Tamaño del contenedor ---- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 900, h: el.clientHeight || 540 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---- Animación al subir de nivel ---- */
  const prevLevels = useRef<Map<string, number>>(new Map());
  const [popping, setPopping] = useState<Record<string, { evolved: boolean; level: number }>>({});
  useEffect(() => {
    const ups: Record<string, { evolved: boolean; level: number }> = {};
    buildings.forEach((b) => {
      const prev = prevLevels.current.get(b.id);
      if (prev !== undefined && b.level > prev) ups[b.id] = { evolved: tierFor(b.level) > tierFor(prev), level: b.level };
      prevLevels.current.set(b.id, b.level);
    });
    if (Object.keys(ups).length === 0) return;
    setPopping((p) => ({ ...p, ...ups }));
    const t = setTimeout(() => setPopping((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !(k in ups)))), 2200);
    return () => clearTimeout(t);
  }, [buildings]);

  /* ---- Mundo: límites y encuadre ---- */
  const bounds = useMemo(() => {
    const halfW = (R + 0.5) * TW + 30;
    // La torre (detrás) y, en la etapa 4, el árbol-hongo de la esquina trasera son lo más alto
    const top = Math.min(-(R + 0.5) * TH - 40, -2 * TH - 260, stage.stage >= 4 ? -(R - 1) * TH - 165 : 0) - 16;
    const bottom = (R + 0.5) * TH + 70;
    return { minX: -halfW, maxX: halfW, minY: top, maxY: bottom };
  }, [R, stage.stage]);
  const worldW = bounds.maxX - bounds.minX;
  const worldH = bounds.maxY - bounds.minY;
  // En pantallas estrechas se encuadra más cerca y los lados se ven arrastrando
  const fit = Math.min((size.w * (size.w < 640 ? 1.55 : 1)) / worldW, size.h / worldH);
  const scale = fit * view.zoom;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const tx = size.w / 2 + view.x - cx * scale;
  const ty = size.h / 2 + view.y - cy * scale;
  const toScreen = (p: { x: number; y: number }) => ({ x: tx + p.x * scale, y: ty + p.y * scale });

  const clampView = (v: { zoom: number; x: number; y: number }) => {
    const z = Math.min(2.6, Math.max(0.75, v.zoom));
    const limX = Math.max(0, (worldW * fit * z - size.w) / 2) + 60;
    const limY = Math.max(0, (worldH * fit * z - size.h) / 2) + 60;
    return { zoom: z, x: Math.max(-limX, Math.min(limX, v.x)), y: Math.max(-limY, Math.min(limY, v.y)) };
  };
  const zoomBy = (f: number) => setView((v) => clampView({ zoom: v.zoom * f, x: v.x * f, y: v.y * f }));

  /* ---- Suelo (sólo depende de la etapa) ---- */
  const ground = useMemo(() => {
    const rng = makeRng(1234 + R);
    const tiles: React.ReactNode[] = [];
    for (let gx = -R; gx <= R; gx++) {
      for (let gy = -R; gy <= R; gy++) {
        const road = (gx === 0 || gy === 0) && !(Math.abs(gx) <= 1 && Math.abs(gy) <= 1);
        const checker = (gx + gy) & 1;
        const shade = rng.next();
        const fill = road ? (checker ? '#8fbfa0' : '#86b797') : checker ? (shade > 0.85 ? '#24684f' : '#21604a') : shade > 0.85 ? '#1f5c46' : '#1c5542';
        tiles.push(<polygon key={`${gx},${gy}`} points={pts(diamond(gx, gy))} fill={fill} stroke={road ? '#5f9478' : '#17493a'} strokeWidth={1} />);
        // Motitas de "hierba" de agar
        if (!road && shade < 0.35) {
          const p = iso(gx + rng.range(-0.3, 0.3), gy + rng.range(-0.3, 0.3));
          tiles.push(
            <path key={`g${gx},${gy}`} d={`M${p.x - 4} ${p.y} l2 -6 l2 6 l2 -8 l2 8`} fill="none" stroke="#3fa27a" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          );
        }
      }
    }
    const E = R + 0.5;
    const top = iso(-E, -E);
    const right = iso(E, -E);
    const bottom = iso(E, E);
    const left = iso(-E, E);
    const D = 46;
    const dn = (p: { x: number; y: number }, d: number) => ({ x: p.x, y: p.y + d });
    return (
      <g>
        {/* Halo bajo la isla */}
        <ellipse cx={0} cy={bottom.y * 0.12} rx={right.x * 1.15} ry={bottom.y * 1.2} fill={`url(#${uid}-halo)`} />
        {/* Caras laterales: estratos de agar */}
        <g stroke={GROUND_LINE} strokeWidth={4} strokeLinejoin="round">
          <polygon points={pts([left, bottom, dn(bottom, D), dn(left, D)])} fill="#0f3b2e" />
          <polygon points={pts([bottom, right, dn(right, D), dn(bottom, D)])} fill="#0a2a21" />
        </g>
        <polyline points={pts([dn(left, 14), dn(bottom, 14), dn(right, 14)])} fill="none" stroke="#1fd58e" strokeOpacity={0.35} strokeWidth={3} />
        <polyline points={pts([dn(left, 30), dn(bottom, 30), dn(right, 30)])} fill="none" stroke="#0b1f19" strokeWidth={2} strokeDasharray="10 14" />
        {/* Gotas que caen del borde */}
        {[0.2, 0.55, 0.8].map((f, i) => {
          const p = i < 2 ? { x: left.x + (bottom.x - left.x) * f, y: left.y + (bottom.y - left.y) * f + D } : { x: bottom.x + (right.x - bottom.x) * f, y: bottom.y + (right.y - bottom.y) * f + D };
          return <path key={i} d={`M${p.x - 6} ${p.y - 2} Q${p.x} ${p.y + 16} ${p.x + 6} ${p.y - 2}`} fill="#0f3b2e" stroke={GROUND_LINE} strokeWidth={3} />;
        })}
        {tiles}
        <polygon points={pts([top, right, bottom, left])} fill="none" stroke={stage.stage >= 4 ? '#fcd34d' : GROUND_LINE} strokeWidth={stage.stage >= 4 ? 5 : 4} strokeLinejoin="round" className={stage.stage >= 4 ? 'mx-pulse' : ''} />
        {/* Charco de caldo nutritivo (etapa 2+) */}
        {stage.stage >= 2 && (
          <g>
            <ellipse cx={iso(-3, -3).x} cy={iso(-3, -3).y} rx={62} ry={28} fill="#0d4a5a" stroke={GROUND_LINE} strokeWidth={3} />
            <ellipse cx={iso(-3, -3).x - 8} cy={iso(-3, -3).y - 4} rx={44} ry={17} fill="#22d3ee" opacity={0.35} />
            <ellipse cx={iso(-3, -3).x - 18} cy={iso(-3, -3).y - 8} rx={12} ry={4} fill="#fff" opacity={0.35} />
          </g>
        )}
      </g>
    );
  }, [R, stage.stage, uid]);

  /* ---- Ocupación de la rejilla ---- */
  const slots = useMemo(() => buildings.map((b, i) => ({ b, ...slotFor(b.type, i) })), [buildings]);

  const monsterSpots = useMemo(
    () =>
      [
        [2.8, 2.8],
        [2.8, -2.8],
        [-2.8, 2.8],
        [-2.2, -2.2],
        [6, 2.6],
        [2.6, 6]
      ].filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= R - 0.5),
    [R]
  );
  const monsterCount = Math.min(monsters.length, [0, 2, 3, 4, 6][stage.stage]);

  /* ---- Adornos (dependen de la etapa) ---- */
  const decor = useMemo<Drawable[]>(() => {
    const rng = makeRng(99 + stage.stage * 7);
    const out: Drawable[] = [];
    const occupied = (gx: number, gy: number) => {
      if (gx === 0 || gy === 0) return true;
      if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) return true;
      if (Object.values({ a: [-4, 0], b: [0, -4], c: [0, 4], d: [4, 0] }).some(([sx, sy]) => Math.abs(gx - sx) <= 1 && Math.abs(gy - sy) <= 1)) return true;
      if (stage.stage >= 2 && Math.abs(gx + 3) <= 1 && Math.abs(gy + 3) <= 1) return true; // charco
      if (monsterSpots.some(([mx, my]) => Math.hypot(gx - mx, gy - my) < 1.3)) return true;
      if (stage.stage >= 4 && [R - 1, -(R - 1)].some((c1) => [R - 1, -(R - 1)].some((c2) => Math.abs(gx - c1) <= 1 && Math.abs(gy - c2) <= 1))) return true;
      return false;
    };
    const free: [number, number][] = [];
    for (let gx = -R; gx <= R; gx++) for (let gy = -R; gy <= R; gy++) if (!occupied(gx, gy)) free.push([gx, gy]);
    // Barajado determinista
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    const pool: DecorKind[] = ['mushroom', 'pebbles', 'bubbles', 'sprout'];
    if (stage.stage >= 2) pool.push('crystal', 'crystal', 'mushroom');
    const n = Math.min(free.length, [0, 12, 18, 26, 34][stage.stage]);
    for (let i = 0; i < n; i++) {
      const [gx, gy] = free[i];
      const ox = rng.range(-0.2, 0.2);
      const oy = rng.range(-0.2, 0.2);
      const p = iso(gx + ox, gy + oy);
      const kind = pool[Math.floor(rng.next() * pool.length)];
      out.push({ depth: gx + gy + ox + oy, key: `d${i}`, node: decorNode(kind, p.x, p.y, rng.next(), `d${i}`) });
    }
    // Farolas de esporas a los lados de los caminos (etapa 3+)
    if (stage.stage >= 3) {
      [
        [0.62, -2],
        [-0.62, 2],
        [2, 0.62],
        [-2, -0.62],
        [0.62, -(R - 1)],
        [-0.62, R - 1],
        [R - 1, 0.62],
        [-(R - 1), -0.62]
      ].forEach(([gx, gy], i) => {
        const q = iso(gx, gy);
        out.push({ depth: gx + gy, key: `l${i}`, node: decorNode('lamp', q.x, q.y, 0, `l${i}`) });
      });
    }
    // Árboles-hongo gigantes en las esquinas (etapa 4)
    if (stage.stage >= 4) {
      [
        [R - 1, R - 1],
        [-(R - 1), -(R - 1)],
        [R - 1, -(R - 1)],
        [-(R - 1), R - 1]
      ].forEach(([gx, gy], i) => {
        const p = iso(gx, gy);
        out.push({ depth: gx + gy, key: `t${i}`, node: decorNode('tree', p.x, p.y, i / 4, `t${i}`) });
      });
    }
    // Valla de hifas con postes luminosos (etapa 3+), abierta donde salen los caminos
    if (stage.stage >= 3) {
      const E = R + 0.32;
      const edges: [number, number, number, number][] = [];
      for (let t = -R; t < R; t++) {
        edges.push([t + 0.5, -E, t + 1.5, -E], [E, t + 0.5, E, t + 1.5], [t + 0.5, E, t + 1.5, E], [-E, t + 0.5, -E, t + 1.5]);
      }
      edges.forEach(([ax, ay, bx, by], i) => {
        if (Math.abs(ax) < 0.6 || Math.abs(ay) < 0.6) return; // puerta en el camino
        const a = iso(ax, ay);
        const b = iso(bx, by);
        const lastSeg = Math.abs(bx) > R + 0.1 || Math.abs(by) > R + 0.1;
        const gold = stage.stage >= 4;
        out.push({
          depth: ax + ay - 0.01,
          key: `f${i}`,
          node: (
            <g key={`f${i}`}>
              {!lastSeg && !(Math.abs(bx) < 0.6 || Math.abs(by) < 0.6) && (
                <path d={`M${a.x} ${a.y - 16} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 6} ${b.x} ${b.y - 16}`} fill="none" stroke="#9bf7cf" strokeOpacity={0.7} strokeWidth={2.5} />
              )}
              <rect x={a.x - 3} y={a.y - 22} width={6} height={22} rx={3} fill="#2f6b57" stroke={GROUND_LINE} strokeWidth={2} />
              <circle cx={a.x} cy={a.y - 24} r={4} fill={gold ? '#fcd34d' : '#9bf7cf'} stroke={GROUND_LINE} strokeWidth={1.8} />
            </g>
          )
        });
      });
    }
    return out;
  }, [stage.stage, R, monsterSpots]);

  /* ---- Instalaciones y núcleo ---- */
  const arts = useMemo(
    () =>
      slots.map(({ b, gx, gy }) => {
        const art = (ART[b.type] ?? ART.COMMAND_POST)({ level: b.level, P: paletteFor(b.type), uid });
        return { b, gx, gy, art };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots.map((s) => `${s.b.id}:${s.b.type}:${s.b.level}`).join('|'), uid]
  );
  const hub = useMemo(() => hubArt(stage.stage, uid), [stage.stage, uid]);

  const handleClick = (id: string) => {
    if (suppressClick.current) return;
    onSelect?.(id);
  };

  const drawables: Drawable[] = [
    ...decor,
    { depth: 0, key: 'hub', node: <g key="hub">{hub.node}</g> },
    ...arts.map(({ b, gx, gy, art }) => {
      const p = iso(gx, gy);
      const pop = popping[b.id];
      return {
        depth: gx + gy,
        key: b.id,
        node: (
          <g
            key={b.id}
            transform={`translate(${p.x} ${p.y})`}
            className={`iso-bld ${hoveredId === b.id ? 'is-hover' : ''}`}
            data-sfx="select"
            style={{ cursor: 'pointer' }}
            onClick={() => handleClick(b.id)}
            onPointerEnter={() => onHover?.(b.id)}
            onPointerLeave={() => onHover?.(null)}
          >
            <polygon points={pts(diamond(0, 0, 1.5))} fill="transparent" />
            <g className={`iso-lift ${pop ? 'iso-levelup' : ''}`}>{art.node}</g>
            {pop && (
              <g pointerEvents="none">
                <ellipse cx={0} cy={0} rx={130} ry={65} fill="none" stroke={pop.evolved ? '#fcd34d' : paletteFor(b.type).main} strokeWidth={6} className="iso-burst" />
                <ellipse cx={0} cy={0} rx={90} ry={45} fill="none" stroke="#fff" strokeWidth={3} className="iso-burst" style={{ animationDelay: '.15s' }} />
              </g>
            )}
          </g>
        )
      };
    }),
    ...monsters.slice(0, monsterCount).map((m, i) => {
      const [gx, gy] = monsterSpots[i];
      const p = iso(gx, gy);
      return {
        depth: gx + gy,
        key: `m${m.id}`,
        node: (
          <g key={`m${m.id}`} transform={`translate(${p.x} ${p.y})`} pointerEvents="none">
            <g className="iso-wander" style={{ animationDuration: `${9 + (i % 3) * 2.5}s`, animationDelay: `-${i * 1.7}s` }}>
              <ellipse cx={0} cy={0} rx={18} ry={7} fill="#000" opacity={0.35} />
              <foreignObject x={-32} y={-60} width={64} height={64} style={{ overflow: 'visible' }}>
                <MonsterAvatar seed={m.seed || m.id} diseaseType={m.diseaseType} rarity={m.rarity} size={64} frameless showBadge={false} />
              </foreignObject>
            </g>
          </g>
        )
      };
    })
  ].sort((a, b) => a.depth - b.depth);

  /* ---- Esporas flotando (etapa 4) ---- */
  const spores = useMemo(() => {
    if (stage.stage < 4) return null;
    const rng = makeRng(4242);
    return Array.from({ length: 26 }, (_, i) => {
      const p = iso(rng.range(-R, R), rng.range(-R, R));
      return (
        <circle
          key={i}
          cx={p.x}
          cy={p.y - rng.range(20, 120)}
          r={rng.range(2, 4)}
          fill={rng.next() > 0.5 ? '#fde68a' : '#9bf7cf'}
          className="mx-float"
          style={{ animationDelay: `-${rng.range(0, 6).toFixed(1)}s`, animationDuration: `${rng.range(5, 8).toFixed(1)}s` }}
        />
      );
    });
  }, [stage.stage, R]);

  /* ---- Arrastre para desplazar ---- */
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, id: e.pointerId };
    suppressClick.current = false;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      suppressClick.current = true;
      containerRef.current?.setPointerCapture(d.id);
    }
    setView((v) => clampView({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const endDrag = () => {
    if (drag.current?.moved) setTimeout(() => (suppressClick.current = false), 0);
    drag.current = null;
  };

  const hubAnchor = toScreen(iso(0, 0, hub.height));

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none overflow-hidden ${className}`}
      style={{ cursor: drag.current?.moved ? 'grabbing' : 'grab', touchAction: view.zoom > 1.01 ? 'none' : 'pan-y' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <svg width={size.w} height={size.h} className="absolute inset-0 block" style={{ overflow: 'hidden' }}>
        <defs>
          <radialGradient id={`${uid}-halo`}>
            <stop offset="0" stopColor="#1fd58e" stopOpacity={0.22} />
            <stop offset="1" stopColor="#1fd58e" stopOpacity={0} />
          </radialGradient>
          {Object.entries(BUILDING_PALETTES).map(([type, P]) => (
            <React.Fragment key={type}>
              <radialGradient id={`${uid}-${type}-body`} cx="36%" cy="30%" r="80%">
                <stop offset="0" stopColor={P.light} stopOpacity={type === 'INFIRMARY' ? 0.95 : 1} />
                <stop offset="0.45" stopColor={P.main} stopOpacity={type === 'INFIRMARY' ? 0.85 : 1} />
                <stop offset="1" stopColor={P.deep} stopOpacity={type === 'INFIRMARY' ? 0.9 : 1} />
              </radialGradient>
              <linearGradient id={`${uid}-${type}-left`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={P.main} />
                <stop offset="1" stopColor={P.deep} />
              </linearGradient>
            </React.Fragment>
          ))}
          <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e6f1f3" />
            <stop offset="0.35" stopColor="#b7cdd1" />
            <stop offset="1" stopColor="#5f7b81" />
          </linearGradient>
          <radialGradient id={`${uid}-hub-body`} cx="36%" cy="30%" r="80%">
            <stop offset="0" stopColor="#d9fff0" />
            <stop offset="0.45" stopColor="#34e3a0" />
            <stop offset="1" stopColor="#0b8a5c" />
          </radialGradient>
        </defs>

        <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${scale.toFixed(4)})`}>
          {ground}
          {/* Marcadores de selección / hover sobre el suelo */}
          {slots.map(({ b, gx, gy }) => {
            const isSel = b.id === selectedId;
            const isHov = b.id === hoveredId;
            if (!isSel && !isHov) return null;
            const col = paletteFor(b.type).main;
            return (
              <polygon
                key={`sel-${b.id}`}
                points={pts(diamond(gx, gy, 1.55))}
                fill={col}
                fillOpacity={isSel ? 0.16 : 0.08}
                stroke={col}
                strokeWidth={isSel ? 4 : 2.5}
                strokeDasharray={isSel ? '18 10' : undefined}
                strokeLinejoin="round"
                className={isSel ? 'iso-flow' : ''}
              />
            );
          })}
          {drawables.map((d) => d.node)}
          {spores}
        </g>
      </svg>

      {/* Etiquetas de las instalaciones */}
      {arts.map(({ b, gx, gy, art }) => {
        const s = toScreen(iso(gx, gy, art.height));
        const isSel = b.id === selectedId;
        const isHov = b.id === hoveredId;
        const col = paletteFor(b.type).main;
        const pop = popping[b.id];
        return (
          <div key={`lbl-${b.id}`} className="absolute left-0 top-0 z-10 flex flex-col items-center gap-1" style={{ transform: `translate(-50%, -100%) translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)` }}>
            {pop && (
              <span className="animate-popIn rounded-full border-2 border-[#3b1503] bg-amber-300 px-2.5 py-0.5 text-[11px] font-black text-[#3b1503] shadow-lg whitespace-nowrap">
                {pop.evolved ? '¡Evolución!' : `¡Nivel ${pop.level}!`}
              </span>
            )}
            {b.ready && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onCollect?.(b.id)}
                data-sfx="none"
                className="iso-collect grid h-9 w-9 place-items-center rounded-full border-[3px] shadow-lg transition hover:scale-110"
                style={{ background: b.ready === 'coins' ? '#fbbf24' : '#34d399', borderColor: '#0a1512' }}
                title="Recolectar producción"
                aria-label={`Recolectar producción de ${b.name}`}
              >
                {b.ready === 'coins' ? <Coins className="h-5 w-5 text-[#3b1503]" strokeWidth={2.6} /> : <Heart className="h-5 w-5 text-[#052e22]" strokeWidth={2.6} fill="#d1fae5" />}
              </button>
            )}
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onSelect?.(b.id)}
              onPointerEnter={() => onHover?.(b.id)}
              onPointerLeave={() => onHover?.(null)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 p-0.5 ${isSel || isHov ? 'pr-2.5' : ''} text-[11px] font-bold backdrop-blur-md transition ${isSel ? 'bg-[#060d10]/90 text-white scale-105' : 'bg-[#060d10]/70 text-slate-200'}`}
              style={{ borderColor: isSel || isHov ? col : `${col}55`, boxShadow: isSel ? `0 0 16px -4px ${col}` : undefined }}
            >
              <span className="grid h-5 min-w-[20px] place-items-center rounded-full px-1 font-mono text-[10px] font-black text-[#060d10]" style={{ background: col }}>
                {b.level}
              </span>
              {(isSel || isHov) && <span>{b.name}</span>}
            </button>
          </div>
        );
      })}

      {/* Núcleo de la colonia */}
      <div className="pointer-events-none absolute left-0 top-0 z-10" style={{ transform: `translate(-50%, -100%) translate(${hubAnchor.x.toFixed(1)}px, ${hubAnchor.y.toFixed(1)}px)` }}>
        <span className="flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-bio-400/60 bg-[#060d10]/75 px-2 py-0.5 text-[10px] font-bold text-bio-300 backdrop-blur-md">
          <Sparkles className="h-3 w-3" /> Colonia Nv. {colonyLevel}
        </span>
      </div>

      {/* Controles */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2 rounded-lg border border-white/10 bg-[#060d10]/70 px-2.5 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
        <MousePointerClick className="h-3.5 w-3.5 text-bio-400" />
        <span>Arrastra para moverte · clic para inspeccionar</span>
      </div>
      <div className="absolute bottom-3 right-3 z-20 flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#060d10]/75 backdrop-blur-md" onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={() => zoomBy(1.2)} className="p-2 text-slate-300 hover:bg-white/5 hover:text-white" aria-label="Acercar">
          <Plus className="h-4 w-4" />
        </button>
        <span className="h-px bg-white/10" />
        <button onClick={() => zoomBy(1 / 1.2)} className="p-2 text-slate-300 hover:bg-white/5 hover:text-white" aria-label="Alejar">
          <Minus className="h-4 w-4" />
        </button>
        <span className="h-px bg-white/10" />
        <button onClick={() => setView({ zoom: 1, x: 0, y: 0 })} className="p-2 text-slate-300 hover:bg-white/5 hover:text-white" aria-label="Encuadrar colonia">
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
