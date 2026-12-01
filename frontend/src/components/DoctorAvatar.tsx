import React, { useId, useMemo } from 'react';
import { typeMeta } from '../theme';

/* ==========================================================================
   Médico rival procedural (SVG determinista por semilla)
   --------------------------------------------------------------------------
   Mismo lenguaje visual que los microbios (contorno grueso, degradados) pero
   humano: bata, pijama quirúrgico del color de su especialidad, gorro, gafas…
   La pose cambia con la acción: mascarilla puesta al protegerse, jeringa en
   alto al vacunar, vial burbujeando al preparar una dosis.
   ========================================================================== */

export type DoctorPose = 'idle' | 'prepare' | 'vaccinate' | 'mask' | 'quarantine' | 'broad' | 'hit' | 'defeated';

interface Props {
  seed: string;
  diseaseType?: string;
  isBoss?: boolean;
  pose?: DoctorPose;
  size?: number;
  className?: string;
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SKIN = ['#f6d3b3', '#e9b98f', '#c98f62', '#a86b43', '#7a4a2b', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3825', '#a0622d', '#d9b26f', '#1c1c22', '#8c8c94', '#e8e3d6'];
const LINE = '#0b1a1d';

export const DoctorAvatar: React.FC<Props> = ({ seed, diseaseType, isBoss = false, pose = 'idle', size = 140, className = '' }) => {
  const uid = 'dr' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const T = typeMeta(diseaseType);
  const look = useMemo(() => {
    const h = hash(seed || 'doctor');
    const pick = <T,>(arr: T[], shift: number) => arr[(h >>> shift) % arr.length];
    return {
      skin: pick(SKIN, 0),
      hair: pick(HAIR, 4),
      hairStyle: (h >>> 8) % 4, // 0 corto · 1 moño · 2 rizado · 3 calvo
      cap: ((h >>> 11) & 1) === 1,
      glasses: (h >>> 13) % 3 === 0,
      beard: (h >>> 15) % 5 === 0
    };
  }, [seed]);

  const masked = pose === 'mask' || pose === 'broad';
  const state = pose === 'vaccinate' || pose === 'broad' ? 'mx-state-attack' : pose === 'hit' ? 'mx-state-hit' : '';
  const scrub = T.hex;

  return (
    <div className={`relative inline-flex select-none ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} className="mx-svg overflow-visible">
        <defs>
          <linearGradient id={`${uid}-coat`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#e6eef0" />
            <stop offset="1" stopColor="#b9c9cd" />
          </linearGradient>
          <radialGradient id={`${uid}-skin`} cx="38%" cy="32%" r="75%">
            <stop offset="0" stopColor="#fff" stopOpacity={0.35} />
            <stop offset="0.35" stopColor={look.skin} />
            <stop offset="1" stopColor={look.skin} />
          </radialGradient>
        </defs>

        {/* Aura del jefe */}
        {isBoss && <circle cx={100} cy={100} r={92} fill="#fbbf24" fillOpacity={0.16} className="mx-pulse" />}
        <ellipse cx={100} cy={188} rx={58} ry={8} fill="#000" opacity={0.4} />

        <g className={state} style={{ opacity: pose === 'defeated' ? 0.45 : 1, filter: pose === 'defeated' ? 'grayscale(1)' : undefined }}>
          <g className="mx-bob">
            {/* Cuerpo: bata blanca sobre pijama quirúrgico */}
            <path d="M42 188 Q44 128 100 122 Q156 128 158 188 Z" fill={`url(#${uid}-coat)`} stroke={LINE} strokeWidth={5} strokeLinejoin="round" />
            <path d="M82 124 L100 160 L118 124 Q100 130 82 124 Z" fill={scrub} stroke={LINE} strokeWidth={3.5} strokeLinejoin="round" />
            <path d="M82 124 L74 150 L92 146 Z M118 124 L126 150 L108 146 Z" fill="#dfe8ea" stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
            <line x1={100} y1={160} x2={100} y2={188} stroke={LINE} strokeWidth={3} />
            {/* Bolsillo con bolígrafos e identificación */}
            <rect x={116} y={158} width={22} height={18} rx={3} fill="#eef4f5" stroke={LINE} strokeWidth={2.5} />
            <line x1={121} y1={152} x2={121} y2={162} stroke="#2563eb" strokeWidth={3} strokeLinecap="round" />
            <line x1={127} y1={153} x2={127} y2={162} stroke="#e11d48" strokeWidth={3} strokeLinecap="round" />
            <rect x={62} y={156} width={20} height={13} rx={2.5} fill={isBoss ? '#fbbf24' : scrub} stroke={LINE} strokeWidth={2.2} />
            {/* Fonendoscopio */}
            <path d="M88 126 Q78 150 92 160 Q104 166 108 150" fill="none" stroke="#334155" strokeWidth={4} strokeLinecap="round" />
            <circle cx={108} cy={148} r={5} fill="#94a3b8" stroke={LINE} strokeWidth={2} />

            {/* Cabeza */}
            <rect x={90} y={110} width={20} height={16} fill={look.skin} stroke={LINE} strokeWidth={4} />
            {look.hairStyle === 1 && <circle cx={100} cy={44} r={14} fill={look.hair} stroke={LINE} strokeWidth={4.5} />}
            {look.hairStyle === 2 && <circle cx={100} cy={74} r={44} fill={look.hair} stroke={LINE} strokeWidth={4.5} />}
            <ellipse cx={100} cy={80} rx={36} ry={38} fill={`url(#${uid}-skin)`} stroke={LINE} strokeWidth={5} />
            {/* Pelo o gorro quirúrgico */}
            {look.cap ? (
              <path d="M62 74 Q60 36 100 36 Q140 36 138 74 Q120 62 100 64 Q80 62 62 74 Z" fill={scrub} stroke={LINE} strokeWidth={4.5} strokeLinejoin="round" />
            ) : look.hairStyle !== 3 ? (
              <path d="M64 76 Q60 40 100 40 Q140 40 136 76 Q128 58 104 58 Q84 60 74 70 Z" fill={look.hair} stroke={LINE} strokeWidth={4.5} strokeLinejoin="round" />
            ) : null}
            {/* Espejo frontal (jefe) */}
            {isBoss && (
              <g>
                <path d="M66 62 Q100 50 134 62" fill="none" stroke="#475569" strokeWidth={4} />
                <circle cx={100} cy={52} r={11} fill="#e2e8f0" stroke={LINE} strokeWidth={3.5} />
                <circle cx={100} cy={52} r={5} fill="#fbbf24" className="animate-glow" />
              </g>
            )}
            {/* Ojos y cejas */}
            <g className="mx-blink">
              <ellipse cx={86} cy={80} rx={4.2} ry={5.2} fill={LINE} />
              <ellipse cx={114} cy={80} rx={4.2} ry={5.2} fill={LINE} />
              <circle cx={84.8} cy={78.4} r={1.4} fill="#fff" />
              <circle cx={112.8} cy={78.4} r={1.4} fill="#fff" />
            </g>
            <g stroke={LINE} strokeWidth={3.2} strokeLinecap="round">
              <line x1={78} y1={pose === 'vaccinate' || pose === 'broad' ? 72 : 69} x2={92} y2={pose === 'vaccinate' || pose === 'broad' ? 74 : 69} />
              <line x1={122} y1={pose === 'vaccinate' || pose === 'broad' ? 72 : 69} x2={108} y2={pose === 'vaccinate' || pose === 'broad' ? 74 : 69} />
            </g>
            {look.glasses && (
              <g fill="#bae6fd" fillOpacity={0.25} stroke={LINE} strokeWidth={3}>
                <rect x={75} y={72} width={21} height={16} rx={6} />
                <rect x={104} y={72} width={21} height={16} rx={6} />
                <line x1={96} y1={79} x2={104} y2={79} />
              </g>
            )}
            {look.beard && !masked && <path d="M72 92 Q100 124 128 92 Q116 110 100 110 Q84 110 72 92 Z" fill={look.hair} stroke={LINE} strokeWidth={3.5} />}
            {/* Boca o mascarilla */}
            {masked ? (
              <g>
                <path d="M70 88 Q100 82 130 88 L126 108 Q100 120 74 108 Z" fill="#bfe3f2" stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
                <path d="M76 95 Q100 90 124 95 M76 102 Q100 98 124 102" fill="none" stroke="#7fb7cc" strokeWidth={2} />
                <line x1={70} y1={90} x2={62} y2={82} stroke="#e2e8f0" strokeWidth={3} />
                <line x1={130} y1={90} x2={138} y2={82} stroke="#e2e8f0" strokeWidth={3} />
              </g>
            ) : pose === 'hit' || pose === 'defeated' ? (
              <path d="M90 100 Q100 94 110 100" fill="none" stroke={LINE} strokeWidth={3.5} strokeLinecap="round" />
            ) : (
              <path d="M90 98 Q100 104 110 98" fill="none" stroke={LINE} strokeWidth={3.5} strokeLinecap="round" />
            )}

            {/* Mano derecha: jeringa / vial / megáfono de cuarentena */}
            {(pose === 'vaccinate' || pose === 'broad') && (
              <g transform="translate(150 96) rotate(-35)">
                <rect x={-6} y={-4} width={46} height={14} rx={3} fill="#e0f2fe" stroke={LINE} strokeWidth={3.5} />
                <rect x={-2} y={-1} width={pose === 'broad' ? 34 : 24} height={8} rx={2} fill={pose === 'broad' ? '#facc15' : scrub} />
                <rect x={-16} y={-1} width={10} height={8} fill="#94a3b8" stroke={LINE} strokeWidth={2.5} />
                <line x1={40} y1={3} x2={58} y2={3} stroke="#64748b" strokeWidth={3} strokeLinecap="round" />
                <circle cx={-4} cy={18} r={11} fill={look.skin} stroke={LINE} strokeWidth={3.5} />
              </g>
            )}
            {pose === 'prepare' && (
              <g transform="translate(152 128)">
                <path d="M-9 -30 L9 -30 L9 -10 L16 6 Q18 12 12 12 L-12 12 Q-18 12 -16 6 L-9 -10 Z" fill="#e0f2fe" fillOpacity={0.6} stroke={LINE} strokeWidth={3.5} strokeLinejoin="round" />
                <path d="M-13 2 L13 2 L15 8 Q16 11 12 11 L-12 11 Q-16 11 -15 8 Z" fill={scrub} />
                {[0, 1, 2].map((i) => (
                  <circle key={i} cx={-4 + i * 4} cy={-6} r={2.2} fill={scrub} className="mx-float" style={{ animationDelay: `-${i * 0.6}s`, animationDuration: '1.6s' }} />
                ))}
                <circle cx={0} cy={20} r={11} fill={look.skin} stroke={LINE} strokeWidth={3.5} />
              </g>
            )}
            {pose === 'quarantine' && (
              <g transform="translate(150 70)">
                <path d="M-8 -10 L22 -24 L22 24 L-8 10 Z" fill="#fbbf24" stroke={LINE} strokeWidth={3.5} strokeLinejoin="round" />
                <rect x={-18} y={-10} width={12} height={20} rx={3} fill="#f8fafc" stroke={LINE} strokeWidth={3} />
                <path d="M30 -16 Q40 0 30 16 M38 -24 Q52 0 38 24" fill="none" stroke="#fbbf24" strokeWidth={3.5} strokeLinecap="round" className="animate-glow" />
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
};
