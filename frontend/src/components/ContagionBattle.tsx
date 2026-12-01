import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Biohazard,
  Dna,
  ShieldPlus,
  Syringe,
  FlaskConical,
  Siren,
  Zap,
  HeartPulse,
  Repeat,
  Sparkles,
  Flag,
  Minimize2,
  Eye,
  HelpCircle,
  X,
  FastForward,
  Play,
  Pause,
  LucideIcon
} from 'lucide-react';
import { api } from '../services/api';
import { sfx } from '../services/sfx';
import { MonsterAvatar } from './MonsterAvatar';
import { DoctorAvatar, DoctorPose } from './DoctorAvatar';
import { BattleSummary, BattleResultData } from './BattleSummary';
import { TypeBadge } from './ui';
import { TYPE_META, DiseaseType, typeMeta } from '../theme';

/* ==========================================================================
   Combate "Contagio" (pistolero): tú y el médico elegís a la vez.
   El servidor elige la acción del médico sin ver la tuya y devuelve la ronda
   resuelta; aquí se escenifica: cartas boca abajo → revelación → impacto.
   La misma arena reproduce las expediciones automáticas (ContagionReplay).
   ========================================================================== */

export type PlayerAction = 'incubate' | 'infect' | 'encyst' | 'skill' | 'serum' | 'swap';
export type DoctorAction = 'prepare' | 'vaccinate' | 'mask' | 'quarantine' | 'broad';

export interface FighterView {
  id: string;
  name: string;
  diseaseType: string;
  level: number;
  maxPv: number;
  pv: number;
  dmg: number;
  speed: number;
  maxLoad: number;
  load: number;
  guardStreak: number;
  skillUsed: boolean;
  alive: boolean;
  seed?: string;
  rarity?: string;
  skill?: { name: string; description: string };
}

export interface DoctorView {
  name: string;
  diseaseType: string;
  pv: number;
  maxPv: number;
  dmg: number;
  doses: number;
  maxDoses: number;
  guardStreak: number;
  speed: number;
  personality: string;
  isBoss: boolean;
  bossSkill: string;
  skillReady?: boolean;
  seed: string;
}

export interface RoundRecord {
  round: number;
  unitId: string;
  player: PlayerAction;
  doctor: DoctorAction;
  unitDamage: { id: string; amount: number }[];
  doctorDamage: number;
  playerBlocked: boolean;
  doctorBlocked: boolean;
  reflected: number;
  healed: number;
  clash: boolean;
  survivedBySpeed: 'unit' | 'doctor' | null;
  swappedTo: string | null;
  fainted: string[];
  autoSwapTo: string | null;
  text: string;
  snapshot: {
    units: Record<string, { pv: number; load: number; guardStreak: number; alive: boolean; skillUsed: boolean }>;
    activeId: string | null;
    doctor: { pv: number; doses: number; guardStreak: number };
    quarantine: number;
  };
}

export interface ContagionView {
  id: string;
  status: 'ACTIVE' | 'VICTORY' | 'DEFEAT' | 'FLED';
  mission: { id: string; title: string; enemyName: string; enemyDiseaseType: string; isBoss: boolean; difficulty: string };
  round: number;
  maxRounds: number;
  guardLimit: number;
  activeId: string | null;
  units: FighterView[];
  doctor: DoctorView;
  quarantine: number;
  available: {
    incubate: boolean;
    infect: boolean;
    encyst: boolean;
    skill: boolean;
    serum: boolean;
    swap: string[];
    reasons: Partial<Record<PlayerAction, string>>;
  } | null;
  serumsLeft: number;
  insight: 0 | 1 | 2;
  likely: DoctorAction | null;
  odds: Partial<Record<DoctorAction, number>> | null;
  rounds: RoundRecord[];
  history: string[];
  result: (BattleResultData & { turns: number }) | null;
}

interface Frame {
  units: FighterView[];
  activeId: string | null;
  doctor: DoctorView;
  quarantine: number;
}
type Phase = 'reveal' | 'impact';

/* ---------------------------- Textos e iconos ---------------------------- */
export const PLAYER_ACTIONS: Record<PlayerAction, { label: string; icon: LucideIcon; hint: string }> = {
  incubate: { label: 'Incubar', icon: Dna, hint: '+1 carga vírica' },
  infect: { label: 'Infectar', icon: Biohazard, hint: 'Gasta 1 carga y hace daño' },
  encyst: { label: 'Enquistarse', icon: ShieldPlus, hint: 'Bloquea la vacuna' },
  skill: { label: 'Habilidad', icon: Sparkles, hint: 'Una vez por combate' },
  serum: { label: 'Suero', icon: HeartPulse, hint: '+1 PV · gasta una curación' },
  swap: { label: 'Relevo', icon: Repeat, hint: 'Cambia de monstruo (el que entra recibe el golpe)' }
};
export const DOCTOR_ACTIONS: Record<DoctorAction, { label: string; icon: LucideIcon; color: string }> = {
  prepare: { label: 'Prepara vacuna', icon: FlaskConical, color: '#7dd3fc' },
  vaccinate: { label: 'Vacuna', icon: Syringe, color: '#fb7185' },
  mask: { label: 'Mascarilla', icon: ShieldPlus, color: '#a5f3fc' },
  quarantine: { label: 'Cuarentena', icon: Siren, color: '#fbbf24' },
  broad: { label: 'Amplio espectro', icon: Zap, color: '#facc15' }
};
const PERSONALITY: Record<string, string> = { cautious: 'Cauteloso', aggressive: 'Agresivo', calculating: 'Calculador', boss: 'Jefe de servicio' };
const BOSS_SKILL: Record<string, string> = { quarantine: 'Cuarentena', broad: 'Amplio espectro', both: 'Cuarentena y Amplio espectro' };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const typeBonus = (a: string, d: string) => (TYPE_META[a as DiseaseType]?.beats === d ? 1 : TYPE_META[d as DiseaseType]?.beats === a ? -1 : 0);

const frameOf = (v: { units: FighterView[]; activeId: string | null; doctor: DoctorView; quarantine: number }): Frame => ({
  units: v.units,
  activeId: v.activeId,
  doctor: v.doctor,
  quarantine: v.quarantine
});
function applySnapshot(f: Frame, r: RoundRecord): Frame {
  const s = r.snapshot;
  return {
    units: f.units.map((u) => ({ ...u, ...(s.units[u.id] ?? {}) })),
    activeId: s.activeId ?? f.activeId,
    doctor: { ...f.doctor, ...s.doctor },
    quarantine: s.quarantine
  };
}

/* ---------------------------- Sonido de cada ronda ---------------------------- */
/** Encadena los efectos del impacto de una ronda (acción propia, choque, golpes, bajas) */
function roundSfx(r: RoundRecord, unitType?: string) {
  const later = (ms: number, f: () => void) => setTimeout(f, ms);
  // Lo que hace tu cepa
  if (r.player === 'incubate' || (r.player === 'skill' && unitType === 'FUNGAL')) sfx('incubate');
  if (r.player === 'encyst' || (r.player === 'skill' && unitType === 'BACTERIAL')) sfx('shield');
  if (r.player === 'serum') sfx('heal');
  if (r.player === 'swap') sfx('swap');
  if (r.doctor === 'quarantine') sfx('alarm');
  if (r.doctor === 'mask' && !r.playerBlocked) later(60, () => sfx('shield'));
  // Resultado de los ataques
  if (r.clash) later(90, () => sfx('clash'));
  else if (r.doctorDamage > 0) {
    sfx('infect');
    later(140, () => sfx('hit'));
  }
  if (r.playerBlocked || r.doctorBlocked) later(110, () => sfx('block'));
  if (r.unitDamage.length > 0 && !r.clash) later(160, () => sfx('hurt'));
  if (r.fainted.length) later(450, () => sfx('faint'));
  if (r.autoSwapTo) later(900, () => sfx('swap'));
}

/* ---------------------------- Piezas visuales ---------------------------- */

/** Puntos de vida como células */
const Cells: React.FC<{ value: number; max: number; color: string; size?: number }> = ({ value, max, color, size = 14 }) => (
  <span className="inline-flex flex-wrap gap-1" aria-label={`${value} de ${max} PV`}>
    {Array.from({ length: max }, (_, i) => (
      <span
        key={i}
        className="rounded-full border-2 transition-all duration-300"
        style={{
          width: size,
          height: size,
          borderColor: i < value ? color : 'rgba(129,168,176,.25)',
          background: i < value ? `radial-gradient(circle at 35% 30%, #fff8, ${color} 55%)` : 'transparent',
          boxShadow: i < value ? `0 0 8px ${color}88` : undefined,
          transform: i < value ? 'scale(1)' : 'scale(.8)'
        }}
      />
    ))}
  </span>
);

/** Cargas víricas / dosis de vacuna como viales */
const Vials: React.FC<{ value: number; max: number; color: string; label: string }> = ({ value, max, color, label }) => (
  <span className="inline-flex items-end gap-1" aria-label={`${label}: ${value} de ${max}`} title={`${label}: ${value}/${max}`}>
    {Array.from({ length: Math.max(max, value) }, (_, i) => (
      <span key={i} className="relative h-6 w-3 rounded-b-md rounded-t-sm border-2 overflow-hidden" style={{ borderColor: i < value ? color : 'rgba(129,168,176,.3)' }}>
        <span className="absolute inset-x-0 bottom-0 transition-all duration-500" style={{ height: i < value ? '80%' : '0%', background: color, boxShadow: `0 0 8px ${color}` }} />
      </span>
    ))}
  </span>
);

const Streak: React.FC<{ value: number; limit: number; label: string }> = ({ value, limit, label }) => (
  <span className={`text-[10px] font-mono ${value >= limit ? 'text-rose-300' : 'text-slate-500'}`} title={`No se puede usar más de ${limit} rondas seguidas`}>
    {label} {value}/{limit}
  </span>
);

const ActionCard: React.FC<{ who: string; label?: string; icon?: LucideIcon; color: string; hidden: boolean }> = ({ who, label, icon: Icon, color, hidden }) => (
  <div className="flex flex-col items-center gap-1">
    <span className="lab-eyebrow text-[9px]">{who}</span>
    <div
      className={`grid h-24 w-20 md:h-28 md:w-24 place-items-center rounded-xl border-2 transition-all duration-300 ${hidden ? 'bg-[#0b1619]' : 'animate-popIn'}`}
      style={{ borderColor: hidden ? 'rgba(129,168,176,.25)' : color, background: hidden ? undefined : `radial-gradient(circle at 50% 35%, ${color}33, #081114 75%)`, boxShadow: hidden ? undefined : `0 0 24px -6px ${color}` }}
    >
      {hidden || !Icon ? (
        <span className="font-display text-3xl font-bold text-slate-600">?</span>
      ) : (
        <span className="flex flex-col items-center gap-1.5 px-1 text-center">
          <Icon className="h-8 w-8" style={{ color }} />
          <span className="text-[11px] font-bold leading-tight text-white">{label}</span>
        </span>
      )}
    </div>
  </div>
);

const Float: React.FC<{ text: string; cls: string }> = ({ text, cls }) => (
  <span className={`pointer-events-none absolute left-1/2 top-1/3 z-20 animate-dmg whitespace-nowrap font-display text-3xl font-bold drop-shadow-[0_0_8px_rgba(0,0,0,.9)] ${cls}`}>{text}</span>
);

/* ==========================================================================
   Arena compartida
   ========================================================================== */
interface ArenaProps {
  frame: Frame;
  guardLimit: number;
  reveal: { rec: RoundRecord; phase: Phase } | null;
  waiting: boolean; // esperando elección del jugador
  status: string;
  swapMode?: boolean;
  swapTargets?: string[];
  onSwap?: (id: string) => void;
}

const DuelArena: React.FC<ArenaProps> = ({ frame, guardLimit, reveal, waiting, status, swapMode, swapTargets = [], onSwap }) => {
  const d = frame.doctor;
  const active = frame.units.find((u) => u.id === frame.activeId) ?? frame.units.find((u) => u.alive) ?? frame.units[0];
  const bench = frame.units.filter((u) => u.id !== active?.id);
  const rec = reveal?.rec;
  const impact = reveal?.phase === 'impact';
  const T = typeMeta(active?.diseaseType);
  const pa = rec ? (rec.player === 'skill' ? { ...PLAYER_ACTIONS.skill, label: frame.units.find((u) => u.id === rec.unitId)?.skill?.name ?? 'Habilidad' } : PLAYER_ACTIONS[rec.player]) : null;
  const da = rec ? DOCTOR_ACTIONS[rec.doctor] : null;

  const doctorPose: DoctorPose =
    status === 'VICTORY' && !reveal ? 'defeated' : impact && rec && rec.doctorDamage > 0 ? 'hit' : rec ? (rec.doctor as DoctorPose) : d.guardStreak > 0 ? 'mask' : 'idle';
  const unitPose = (id: string): 'idle' | 'attack' | 'hit' | 'victory' => {
    if (status === 'VICTORY' && !reveal) return 'victory';
    if (!impact || !rec) return 'idle';
    if (rec.unitDamage.some((x) => x.id === id)) return 'hit';
    if (rec.unitId === id && (rec.player === 'infect' || (rec.player === 'skill' && rec.doctorDamage > 0))) return 'attack';
    return 'idle';
  };
  const unitFloat = (id: string) => {
    if (!impact || !rec) return null;
    const dmg = rec.unitDamage.find((x) => x.id === id);
    if (dmg) return { text: `-${dmg.amount}`, cls: 'text-rose-300' };
    if (rec.unitId === id && rec.healed) return { text: `+${rec.healed}`, cls: 'text-bio-300' };
    if (rec.unitId === id && rec.doctorBlocked) return { text: rec.reflected ? '¡REFLEJADO!' : '¡BLOQUEADO!', cls: 'text-cyan-300 text-xl' };
    return null;
  };
  const doctorFloat = impact && rec ? (rec.doctorDamage > 0 ? { text: `-${rec.doctorDamage}`, cls: 'text-white text-4xl' } : rec.playerBlocked ? { text: '¡MASCARILLA!', cls: 'text-cyan-200 text-xl' } : null) : null;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/[0.08] p-3 md:p-5"
      style={{ background: `radial-gradient(ellipse at 78% 35%, ${typeMeta(d.diseaseType).hex}1c, transparent 55%), radial-gradient(circle at 22% 60%, ${T.hex}1c 0%, #081114 65%)` }}
    >
      {frame.quarantine > 0 && (
        <div className="absolute inset-x-0 top-0 z-10 bg-amber-400/15 py-1 text-center text-[11px] font-bold text-amber-300 border-b border-amber-400/30">
          <Siren className="mr-1 inline h-3.5 w-3.5" /> CUARENTENA · no puedes incubar ({frame.quarantine} {frame.quarantine === 1 ? 'ronda' : 'rondas'})
        </div>
      )}
      <div className="relative grid grid-cols-1 items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        {/* Médico (arriba en móvil, derecha en escritorio) */}
        <div className="order-1 md:order-3 flex flex-col items-center text-center">
          <div className="relative">
            <DoctorAvatar seed={d.seed} diseaseType={d.diseaseType} isBoss={d.isBoss} pose={doctorPose} size={150} />
            {doctorFloat && <Float key={`d${rec?.round}`} {...doctorFloat} />}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            <span className="font-display text-base font-bold text-white">{d.name}</span>
            <TypeBadge type={d.diseaseType} />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
            {PERSONALITY[d.personality] ?? d.personality} · Velocidad {d.speed}
            {d.isBoss && d.bossSkill !== 'none' && <span className={d.skillReady ? 'text-amber-300' : ''}> · {BOSS_SKILL[d.bossSkill]}{d.skillReady ? ' lista' : ''}</span>}
          </span>
          <div className="mt-2 flex flex-col items-center gap-1.5">
            <Cells value={d.pv} max={d.maxPv} color="#fb7185" />
            <div className="flex items-center gap-3">
              <Vials value={d.doses} max={d.maxDoses} color="#7dd3fc" label="Dosis de vacuna" />
              <span className="text-[11px] text-slate-400">
                <Syringe className="inline h-3.5 w-3.5 text-sky-300" /> {d.dmg} daño
              </span>
            </div>
            <Streak value={d.guardStreak} limit={guardLimit} label="Mascarilla" />
          </div>
        </div>

        {/* Cartas de la ronda */}
        <div className="order-2 flex items-center justify-center gap-3">
          <ActionCard who="Tu cepa" label={pa?.label} icon={pa?.icon} color={T.hex} hidden={!rec} />
          <span className={`font-display text-xl font-bold ${rec?.clash && impact ? 'text-amber-300 animate-pulse' : 'text-slate-600'}`}>{rec?.clash && impact ? '¡CHOQUE!' : 'VS'}</span>
          <ActionCard who="Médico" label={da?.label} icon={da?.icon} color={da?.color ?? '#fff'} hidden={!rec || (waiting && !reveal)} />
        </div>

        {/* Tu monstruo activo + reserva */}
        <div className="order-3 md:order-1 flex flex-col items-center text-center">
          {active && (
            <>
              <div className="relative">
                <MonsterAvatar seed={active.seed || active.id} diseaseType={active.diseaseType} rarity={active.rarity} size={150} showBadge={false} actionState={unitPose(active.id)} className={!active.alive ? 'grayscale opacity-50' : ''} />
                {unitFloat(active.id) && <Float key={`u${rec?.round}`} {...unitFloat(active.id)!} />}
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                <span className="font-display text-base font-bold text-white">{active.name}</span>
                <span className="font-mono text-[10px] text-slate-500">Nv.{active.level}</span>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Velocidad {active.speed}</span>
              <div className="mt-2 flex flex-col items-center gap-1.5">
                <Cells value={active.pv} max={active.maxPv} color="#1fd58e" />
                <div className="flex items-center gap-3">
                  <Vials value={active.load} max={active.maxLoad} color={T.hex} label="Carga vírica" />
                  <span className="text-[11px] text-slate-400">
                    <Biohazard className="inline h-3.5 w-3.5" style={{ color: T.hex }} /> {Math.max(1, active.dmg + typeBonus(active.diseaseType, d.diseaseType))} daño
                  </span>
                </div>
                <Streak value={active.guardStreak} limit={guardLimit} label="Quiste" />
              </div>
            </>
          )}
          {bench.length > 0 && (
            <div className="mt-3 flex gap-2">
              {bench.map((u) => {
                const canSwap = !!swapMode && swapTargets.includes(u.id);
                const fl = unitFloat(u.id);
                return (
                  <button
                    key={u.id}
                    disabled={!canSwap}
                    onClick={() => canSwap && onSwap?.(u.id)}
                    className={`relative flex flex-col items-center rounded-xl border p-1.5 transition ${canSwap ? 'border-bio-400/70 bg-bio-500/10 animate-glow cursor-pointer' : 'border-white/[0.07] bg-[#060d10]/60'} ${u.alive ? '' : 'opacity-40 grayscale'}`}
                    title={canSwap ? `Relevo: sacar a ${u.name}` : u.name}
                  >
                    <MonsterAvatar seed={u.seed || u.id} diseaseType={u.diseaseType} rarity={u.rarity} size={52} showBadge={false} actionState={unitPose(u.id)} />
                    <Cells value={u.pv} max={u.maxPv} color="#1fd58e" size={8} />
                    {fl && <Float key={`b${u.id}${rec?.round}`} {...fl} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------------------- Ayuda de reglas ---------------------------- */
const RulesHelp: React.FC<{ guardLimit: number }> = ({ guardLimit }) => (
  <div className="lab-inset p-3 text-xs leading-relaxed text-slate-300 space-y-1.5">
    <p>
      Tú y el médico elegís <b className="text-white">a la vez</b>. <b className="text-white">Incubar</b> carga tu cepa, <b className="text-white">Infectar</b> gasta una carga y le hace daño, y{' '}
      <b className="text-white">Enquistarse</b> bloquea su vacuna. El médico hace lo mismo: <i>preparar vacuna</i>, <i>vacunar</i> y <i>mascarilla</i>.
    </p>
    <p>
      Sin carga no puedes infectar, y sin dosis él no puede vacunar: <b className="text-white">fíjate en los viales</b>. Nadie puede protegerse más de {guardLimit} rondas seguidas. Si los dos atacáis a la vez, los dos recibís daño; si ambos caeríais, aguanta el más rápido.
    </p>
    <p>La ventaja de tipo suma o resta 1 de daño. Cada monstruo tiene una habilidad de un solo uso. La Torre de Mando te deja leer al médico, la Incubadora te da carga inicial y la Enfermería más sueros.</p>
  </div>
);

/* ==========================================================================
   Combate en directo
   ========================================================================== */
interface LiveProps {
  initial: ContagionView;
  onClose: () => void;
  onChanged?: () => void;
}

export const ContagionBattle: React.FC<LiveProps> = ({ initial, onClose, onChanged }) => {
  const [view, setView] = useState<ContagionView>(initial);
  const [frame, setFrame] = useState<Frame>(() => frameOf(initial));
  const [reveal, setReveal] = useState<{ rec: RoundRecord; phase: Phase } | null>(null);
  const [feed, setFeed] = useState<string[]>(initial.history);
  const [busy, setBusy] = useState(false);
  const [swapMode, setSwapMode] = useState(false);
  const [confirmFlee, setConfirmFlee] = useState(false);
  const [showHelp, setShowHelp] = useState(() => initial.round <= 1);
  const [error, setError] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: 'smooth' });
  }, [feed]);

  const send = useCallback(
    async (type: PlayerAction | 'flee', targetId?: string) => {
      if (busy) return;
      setError(null);
      setSwapMode(false);
      setConfirmFlee(false);
      setBusy(true);
      try {
        const res = await api.post(`/battles/${view.id}/action`, { type, targetId });
        const next: ContagionView = res.data.data;
        const rec = next.rounds[0];
        if (rec) {
          setReveal({ rec, phase: 'reveal' });
          sfx('reveal');
          await sleep(850);
          setReveal({ rec, phase: 'impact' });
          roundSfx(rec, view.units.find((u) => u.id === rec.unitId)?.diseaseType);
          setFrame((f) => applySnapshot(f, rec));
          setFeed((f) => [...f, rec.text].slice(-30));
          await sleep(1300);
        }
        setReveal(null);
        setView(next);
        setFrame(frameOf(next));
        if (next.status === 'VICTORY') sfx('victory');
        if (next.status === 'DEFEAT' || next.status === 'FLED') sfx('defeat');
        if (next.status === 'VICTORY') confetti({ particleCount: 120, spread: 85, origin: { y: 0.55 }, colors: ['#1fd58e', '#86f7c5', '#fbbf24', '#22d3ee', '#c084fc'] });
        if (type === 'serum' || next.status !== 'ACTIVE') onChanged?.();
      } catch (err: any) {
        sfx('error');
        setError(err.response?.data?.error || 'No se pudo realizar la acción');
        setReveal(null);
      } finally {
        setBusy(false);
      }
    },
    [busy, view.id, onChanged]
  );

  const av = view.available;
  const active = view.units.find((u) => u.id === view.activeId);
  const finished = view.status !== 'ACTIVE' && !busy;

  // Atajos: 1 incubar · 2 infectar · 3 enquistarse · 4 habilidad · 5 suero
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy || finished || !av) return;
      if (e.key === 'Escape') setSwapMode(false);
      const map: Record<string, PlayerAction> = { '1': 'incubate', '2': 'infect', '3': 'encyst', '4': 'skill', '5': 'serum' };
      const a = map[e.key];
      if (a && av[a as Exclude<PlayerAction, 'swap'>]) send(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, finished, av, send]);

  const seedFor = (id: string) => view.units.find((u) => u.id === id)?.seed || id;
  const rarityFor = (id: string) => view.units.find((u) => u.id === id)?.rarity;
  const dmgPreview = active ? Math.max(1, active.dmg + typeBonus(active.diseaseType, view.doctor.diseaseType)) : 1;

  const main: PlayerAction[] = ['incubate', 'infect', 'encyst'];
  const extra: PlayerAction[] = ['skill', 'serum', 'swap'];

  const btn = (a: PlayerAction, big: boolean) => {
    const meta = PLAYER_ACTIONS[a];
    const Icon = meta.icon;
    const enabled = !!av && !busy && (a === 'swap' ? av.swap.length > 0 : !!av[a as Exclude<PlayerAction, 'swap'>]);
    const reason = av?.reasons[a];
    let label = meta.label;
    let hint = meta.hint;
    if (a === 'infect') hint = `Gasta 1 carga · ${dmgPreview} de daño`;
    if (a === 'encyst') hint = `Bloquea la vacuna · ${active?.guardStreak ?? 0}/${view.guardLimit} seguidas`;
    if (a === 'skill' && active?.skill) {
      label = active.skill.name;
      hint = active.skill.description;
    }
    if (a === 'serum') label = `Suero (${view.serumsLeft})`;
    const key = { incubate: '1', infect: '2', encyst: '3', skill: '4', serum: '5', swap: '' }[a];
    return (
      <button
        key={a}
        disabled={!enabled}
        onClick={() => (a === 'swap' ? setSwapMode((m) => !m) : send(a))}
        data-sfx="select"
        title={enabled ? hint : reason ?? hint}
        className={`group relative flex items-center gap-3 rounded-xl border text-left transition ${big ? 'p-3 md:p-4' : 'p-2.5'} ${
          enabled ? 'border-white/10 bg-[#0c181b] hover:border-bio-400/60 hover:bg-bio-500/10' : 'border-white/[0.05] bg-[#081114] opacity-45 cursor-not-allowed'
        } ${a === 'swap' && swapMode ? 'border-bio-400/70 bg-bio-500/10' : ''}`}
      >
        <span className={`grid flex-shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] ${big ? 'h-11 w-11' : 'h-9 w-9'}`}>
          <Icon className={big ? 'h-6 w-6 text-bio-300' : 'h-5 w-5 text-slate-300'} />
        </span>
        <span className="min-w-0">
          <span className={`block font-bold text-white ${big ? 'text-base' : 'text-sm'}`}>{label}</span>
          <span className="block text-[11px] leading-tight text-slate-400 line-clamp-2">{enabled ? hint : reason ?? hint}</span>
        </span>
        {key && <span className="absolute right-2 top-2 hidden font-mono text-[10px] text-slate-600 md:block">{key}</span>}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-[#03080a]/90 p-2 backdrop-blur-md animate-fadeIn md:p-4">
      <div className="lab-panel flex max-h-[97vh] w-full max-w-5xl flex-col overflow-hidden animate-popIn">
        {/* Cabecera */}
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3 md:px-5">
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-2 text-rose-300">
            <Biohazard className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="lab-eyebrow block truncate">Contagio · {view.mission.difficulty}</span>
            <h2 className="font-display text-lg font-bold leading-tight text-white truncate">{view.mission.title}</h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            RONDA <span className="text-base font-bold text-white">{Math.min(view.round, view.maxRounds)}</span>/{view.maxRounds}
          </span>
          <button onClick={() => setShowHelp((s) => !s)} className="btn btn-ghost px-2.5" title="Cómo se juega">
            <HelpCircle className="h-4 w-4" />
          </button>
          {!finished && (
            <>
              <button onClick={() => setConfirmFlee(true)} disabled={busy} className="btn btn-ghost px-3 text-rose-300">
                <Flag className="h-4 w-4" /> <span className="hidden sm:inline">Retirarse</span>
              </button>
              <button onClick={onClose} disabled={busy} className="btn btn-ghost px-2.5" title="Minimizar y continuar más tarde">
                <Minimize2 className="h-4 w-4" />
              </button>
            </>
          )}
          {finished && (
            <button onClick={onClose} className="btn btn-ghost px-2.5" aria-label="Cerrar">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3 md:p-5">
          {showHelp && !finished && <RulesHelp guardLimit={view.guardLimit} />}
          {finished && view.result ? (
            <>
              <BattleSummary data={view.result} seedFor={seedFor} rarityFor={rarityFor} />
              <button onClick={onClose} className="btn btn-bio w-full py-3">
                Volver al mapa
              </button>
            </>
          ) : (
            <>
              <DuelArena
                frame={frame}
                guardLimit={view.guardLimit}
                reveal={reveal}
                waiting={!busy}
                status={view.status}
                swapMode={swapMode}
                swapTargets={av?.swap ?? []}
                onSwap={(id) => send('swap', id)}
              />

              {/* Lectura del médico (Torre de Mando) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-white/[0.06] bg-[#081114] px-3 py-2 text-xs">
                <Eye className="h-4 w-4 text-cyan-300" />
                {view.insight === 0 && <span className="text-slate-500">Sube la Torre de Mando a Nv. 3 para intuir lo que hará el médico.</span>}
                {view.insight === 1 && view.likely && (
                  <span className="text-slate-300">
                    Torre de Mando: lo más probable es que <b className="text-white">{DOCTOR_ACTIONS[view.likely].label.toLowerCase()}</b>.
                    <span className="text-slate-500"> (Nv. 6: porcentajes exactos)</span>
                  </span>
                )}
                {view.insight === 2 &&
                  view.odds &&
                  Object.entries(view.odds)
                    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                    .map(([k, v]) => {
                      const m = DOCTOR_ACTIONS[k as DoctorAction];
                      return (
                        <span key={k} className="flex items-center gap-1.5">
                          <m.icon className="h-3.5 w-3.5" style={{ color: m.color }} />
                          <span className="text-slate-300">{m.label}</span>
                          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
                            <span className="block h-full rounded-full" style={{ width: `${v}%`, background: m.color }} />
                          </span>
                          <span className="font-mono text-slate-400">{v}%</span>
                        </span>
                      );
                    })}
              </div>

              {error && <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</div>}
              {swapMode && <div className="text-center text-xs text-bio-300">Elige qué monstruo de la reserva sale a combatir (Esc para cancelar).</div>}

              {/* Acciones */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{main.map((a) => btn(a, true))}</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{extra.map((a) => btn(a, false))}</div>

              {confirmFlee && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-100">
                  <span>¿Retirarte? Cuenta como derrota: pierdes parte de las monedas de la provincia.</span>
                  <span className="flex gap-2">
                    <button className="btn btn-ghost" onClick={() => setConfirmFlee(false)}>
                      Seguir
                    </button>
                    <button className="btn btn-danger" onClick={() => send('flee')}>
                      Retirarse
                    </button>
                  </span>
                </div>
              )}

              <div ref={feedRef} className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-white/[0.05] bg-[#060d10] p-2.5 font-mono text-[11px] text-slate-400">
                {feed.length === 0 ? <p className="text-slate-600">El médico te observa. Elige tu primera acción…</p> : feed.map((l, i) => <p key={i}>{l}</p>)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   Repetición de una expedición automática
   ========================================================================== */
export interface ContagionLog {
  kind: 'contagion';
  missionTitle: string;
  isBoss: boolean;
  initial: { units: FighterView[]; doctor: DoctorView; activeId: string | null };
  rounds: RoundRecord[];
}

export const ContagionReplay: React.FC<{ log: ContagionLog | null; result: BattleResultData | null; onClose: () => void }> = ({ log: maybeLog, result, onClose }) => {
  // Las expediciones del sistema anterior no traen registro: se muestra sólo el resumen
  const log = useMemo<ContagionLog>(() => maybeLog ?? { kind: 'contagion', missionTitle: 'Expedición', isBoss: false, initial: { units: [], doctor: {} as DoctorView, activeId: null }, rounds: [] }, [maybeLog]);
  const start = useMemo<Frame>(() => ({ units: log.initial.units, activeId: log.initial.activeId, doctor: log.initial.doctor, quarantine: 0 }), [log]);
  const [frame, setFrame] = useState<Frame>(start);
  const [idx, setIdx] = useState(0);
  const [reveal, setReveal] = useState<{ rec: RoundRecord; phase: Phase } | null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(!maybeLog);
  const [feed, setFeed] = useState<string[]>([]);

  useEffect(() => {
    if (done || paused) return;
    if (idx >= log.rounds.length) {
      const t = setTimeout(() => {
        setDone(true);
        sfx(result?.victory ? 'victory' : 'defeat');
        if (result?.victory) confetti({ particleCount: 100, spread: 80, origin: { y: 0.55 } });
      }, 600 / speed);
      return () => clearTimeout(t);
    }
    const rec = log.rounds[idx];
    let alive = true;
    (async () => {
      setReveal({ rec, phase: 'reveal' });
      if (speed < 4) sfx('reveal');
      await sleep(700 / speed);
      if (!alive) return;
      setReveal({ rec, phase: 'impact' });
      if (speed < 4) roundSfx(rec, log.initial.units.find((u) => u.id === rec.unitId)?.diseaseType);
      setFrame((f) => applySnapshot(f, rec));
      setFeed((f) => [...f, rec.text].slice(-30));
      await sleep(1000 / speed);
      if (!alive) return;
      setIdx((i) => i + 1);
    })();
    return () => {
      alive = false;
    };
  }, [idx, speed, paused, done, log, result]);

  const skip = () => {
    sfx(result?.victory ? 'victory' : 'defeat');
    setFrame(log.rounds.reduce(applySnapshot, start));
    setFeed(log.rounds.map((r) => r.text).slice(-30));
    setReveal(null);
    setIdx(log.rounds.length);
    setDone(true);
  };

  const seedFor = (id: string) => log.initial.units.find((u) => u.id === id)?.seed || id;
  const rarityFor = (id: string) => log.initial.units.find((u) => u.id === id)?.rarity;
  // Ya hay confeti si el resumen aparece directamente
  useEffect(() => {
    if (!maybeLog) sfx(result?.victory ? 'victory' : 'defeat');
    if (!maybeLog && result?.victory) confetti({ particleCount: 100, spread: 80, origin: { y: 0.55 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-[#03080a]/90 p-2 backdrop-blur-md animate-fadeIn md:p-4">
      <div className="lab-panel flex max-h-[97vh] w-full max-w-5xl flex-col overflow-hidden animate-popIn">
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3 md:px-5">
          <div className="min-w-0 flex-1">
            <span className="lab-eyebrow block">Informe de expedición automática</span>
            <h2 className="font-display text-lg font-bold leading-tight text-white truncate">{log.missionTitle}</h2>
          </div>
          {!done && (
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost px-2.5" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Reanudar' : 'Pausar'}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              {[1, 2, 4].map((s) => (
                <button key={s} className={`btn px-2.5 text-xs ${speed === s ? 'btn-bio' : 'btn-ghost'}`} onClick={() => setSpeed(s)}>
                  ×{s}
                </button>
              ))}
              <button className="btn btn-ghost px-2.5 text-xs" onClick={skip}>
                <FastForward className="h-4 w-4" /> Saltar
              </button>
            </div>
          )}
          <button onClick={onClose} className="btn btn-ghost px-2.5" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-3 md:p-5">
          {done && result ? (
            <>
              <BattleSummary data={result} seedFor={seedFor} rarityFor={rarityFor} />
              <button onClick={onClose} className="btn btn-bio w-full py-3">
                Volver al mapa
              </button>
            </>
          ) : (
            <>
              <DuelArena frame={frame} guardLimit={2} reveal={reveal} waiting={false} status="ACTIVE" />
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-white/[0.05] bg-[#060d10] p-2.5 font-mono text-[11px] text-slate-400">
                {feed.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
