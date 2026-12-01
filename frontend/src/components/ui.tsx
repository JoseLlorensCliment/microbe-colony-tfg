import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { typeMeta, rarityMeta, TYPE_META, DiseaseType } from '../theme';

/* Insignia de tipo de patógeno */
export const TypeBadge: React.FC<{ type?: string; className?: string }> = ({ type, className = '' }) => {
  const m = typeMeta(type);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${m.badge} ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.hex, boxShadow: `0 0 6px ${m.hex}` }} />
      {m.label}
    </span>
  );
};

/* Insignia de rareza */
export const RarityBadge: React.FC<{ rarity?: string; className?: string }> = ({ rarity, className = '' }) => {
  const m = rarityMeta(rarity);
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${m.badge} ${className}`}>
      {m.tier >= 3 ? '★ ' : ''}
      {m.label}
    </span>
  );
};

/* Cabecera de sección coherente en todas las vistas */
export const SectionHeader: React.FC<{
  eyebrow: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
}> = ({ eyebrow, title, description, icon, right }) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex items-start gap-3.5">
      {icon && (
        <div className="hidden sm:block mt-1 p-2.5 rounded-xl bg-bio-500/10 border border-bio-400/25 text-bio-300 shadow-[0_0_24px_-6px_rgba(31,213,142,.5)]">
          {icon}
        </div>
      )}
      <div>
        <span className="lab-eyebrow">{eyebrow}</span>
        <h2 className="font-display text-2xl md:text-[28px] font-bold text-white leading-tight">{title}</h2>
        {description && <p className="text-sm text-slate-400 mt-1 max-w-2xl">{description}</p>}
      </div>
    </div>
    {right}
  </div>
);

/* Aviso de éxito / error */
export const Notice: React.FC<{ kind: 'success' | 'error'; children: React.ReactNode; onClose?: () => void }> = ({
  kind,
  children,
  onClose
}) => (
  <div
    className={`animate-fadeIn px-4 py-3 rounded-xl border text-sm flex items-center gap-3 ${
      kind === 'success'
        ? 'bg-bio-500/10 border-bio-400/30 text-bio-200'
        : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
    }`}
  >
    {kind === 'success' ? (
      <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-bio-400" />
    ) : (
      <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
    )}
    <span className="flex-1">{children}</span>
    {onClose && (
      <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Cerrar aviso">
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

/* Barra de progreso */
export const Bar: React.FC<{ value: number; color: string; className?: string }> = ({ value, color, className = '' }) => (
  <div className={`lab-bar ${className}`}>
    <span style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color, boxShadow: `0 0 10px ${color}66` }} />
  </div>
);

export const hpColor = (pct: number) =>
  pct > 50 ? 'linear-gradient(90deg,#1fd58e,#86f7c5)' : pct > 20 ? 'linear-gradient(90deg,#f59e0b,#fcd34d)' : 'linear-gradient(90deg,#e11d48,#fb7185)';

/* Ciclo de afinidad: VIRAL > FÚNGICO > BACTERIANO > VIRAL */
export const AffinityCycle: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const order: DiseaseType[] = ['VIRAL', 'FUNGAL', 'BACTERIAL'];
  const size = compact ? 132 : 168;
  const r = size * 0.33;
  const c = size / 2;
  const pts = order.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
      <defs>
        <marker id="aff-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#81999f" />
        </marker>
      </defs>
      <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(129,168,176,.12)" strokeDasharray="3 5" />
      {pts.map((p, i) => {
        const q = pts[(i + 1) % 3];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy);
        const off = compact ? 17 : 21;
        return (
          <line
            key={i}
            x1={p.x + (dx / len) * off}
            y1={p.y + (dy / len) * off}
            x2={q.x - (dx / len) * off}
            y2={q.y - (dy / len) * off}
            stroke="#81999f"
            strokeWidth="1.5"
            markerEnd="url(#aff-arrow)"
          />
        );
      })}
      {order.map((t, i) => {
        const m = TYPE_META[t];
        return (
          <g key={t}>
            <circle cx={pts[i].x} cy={pts[i].y} r={compact ? 14 : 17} fill="#081114" stroke={m.hex} strokeWidth="2" style={{ filter: `drop-shadow(0 0 6px ${m.hex})` }} />
            <text x={pts[i].x} y={pts[i].y + 3.5} textAnchor="middle" fontSize={compact ? 8.5 : 10} fontWeight={800} fill={m.hex} fontFamily="JetBrains Mono, monospace">
              {m.short}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* Envoltorio de modal coherente */
export const Modal: React.FC<{ children: React.ReactNode; onClose?: () => void; className?: string }> = ({ children, onClose, className = '' }) => (
  <div
    className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4 bg-[#03080a]/85 backdrop-blur-md animate-fadeIn"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget && onClose) onClose();
    }}
  >
    <div className={`lab-panel w-full shadow-2xl overflow-hidden flex flex-col animate-popIn ${className}`}>{children}</div>
  </div>
);
