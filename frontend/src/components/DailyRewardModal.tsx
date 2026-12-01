import React, { useState } from 'react';
import { CalendarCheck, Check, Coins, Gem, Gift, Hammer, Heart, X, Zap, LucideIcon } from 'lucide-react';
import { api } from '../services/api';
import { sfx } from '../services/sfx';
import { Modal, Notice } from './ui';

export interface DailyBundle {
  coins: number;
  gems: number;
  campResources: number;
  foodHeals: number;
  expBoosters: number;
  freePacks: number;
}

export interface DailyStatus {
  canClaim: boolean;
  streak: number;
  nextCycleDay: number;
  streakIfClaimed: number;
  nextReward: DailyBundle;
  rewards: DailyBundle[];
}

const PARTS: { key: keyof DailyBundle; icon: LucideIcon; label: string; className: string }[] = [
  { key: 'freePacks', icon: Gift, label: 'sobre', className: 'text-amber-300' },
  { key: 'gems', icon: Gem, label: 'gemas', className: 'text-cyan-300' },
  { key: 'coins', icon: Coins, label: 'monedas', className: 'text-amber-300' },
  { key: 'campResources', icon: Hammer, label: 'materiales', className: 'text-orange-300' },
  { key: 'foodHeals', icon: Heart, label: 'curación', className: 'text-bio-300' },
  { key: 'expBoosters', icon: Zap, label: 'potenciador', className: 'text-yellow-300' }
];

const BundleView: React.FC<{ bundle: DailyBundle; large?: boolean }> = ({ bundle, large }) => (
  <div className={`flex flex-col items-center ${large ? 'gap-1.5' : 'gap-0.5'}`}>
    {PARTS.filter((p) => bundle[p.key] > 0).map((p) => {
      const Icon = p.icon;
      return (
        <span key={p.key} className={`flex items-center gap-1 font-mono font-bold ${large ? 'text-sm' : 'text-[11px]'} ${p.className}`}>
          <Icon className={large ? 'w-4 h-4' : 'w-3 h-3'} />
          {bundle[p.key]}
          {large && <span className="font-sans font-medium text-slate-400 text-xs">{p.label}</span>}
        </span>
      );
    })}
  </div>
);

interface Props {
  status: DailyStatus;
  onClose: () => void;
  onClaimed: (status: DailyStatus) => void;
}

/** Calendario de la recompensa diaria con racha (ciclo de 7 días) */
export function DailyRewardModal({ status, onClose, onClaimed }: Props) {
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justClaimed, setJustClaimed] = useState<DailyBundle | null>(null);

  // Días del ciclo ya cobrados en la racha actual
  const claimedInCycle = status.canClaim ? status.nextCycleDay - 1 : ((status.nextCycleDay + 5) % 7) + 1;

  const claim = async () => {
    try {
      setClaiming(true);
      setError(null);
      const res = await api.post('/daily/claim');
      sfx(res.data.data.reward.freePacks > 0 ? 'legendary' : 'coin');
      setJustClaimed(res.data.data.reward);
      onClaimed(res.data.data.status);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo cobrar la recompensa');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <Modal onClose={onClose} className="max-w-lg">
      <div className="p-5 flex items-start gap-3 border-b border-white/[0.06]">
        <span className="p-2 rounded-xl bg-bio-500/15 border border-bio-400/30 text-bio-300">
          <CalendarCheck className="w-5 h-5" />
        </span>
        <div className="flex-1 min-w-0">
          <span className="lab-eyebrow">Suministro diario</span>
          <h3 className="font-display text-xl font-bold text-white">Recompensa diaria</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {status.streak > 0 ? `Racha de ${status.streak} día${status.streak > 1 ? 's' : ''}. ` : ''}
            Vuelve cada día: si te saltas uno, la racha empieza de nuevo. El día 7 trae un sobre.
          </p>
        </div>
        <button onClick={onClose} aria-label="Cerrar" className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <ol className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {status.rewards.map((bundle, i) => {
            const day = i + 1;
            const claimed = day <= claimedInCycle;
            const isNext = status.canClaim && day === status.nextCycleDay;
            return (
              <li
                key={day}
                className={`relative rounded-xl border p-2 flex flex-col items-center gap-1.5 min-h-[86px] ${
                  isNext
                    ? 'border-bio-400/70 bg-bio-500/10 shadow-[0_0_18px_-6px_#1fd58e]'
                    : claimed
                      ? 'border-white/[0.06] bg-white/[0.02] opacity-60'
                      : 'border-white/[0.08] bg-[#081114]/60'
                } ${day === 7 ? 'col-span-4 sm:col-span-1' : ''}`}
              >
                <span className={`font-mono text-[10px] font-bold ${isNext ? 'text-bio-300' : 'text-slate-500'}`}>Día {day}</span>
                <BundleView bundle={bundle} />
                {claimed && (
                  <span className="absolute -top-1.5 -right-1.5 rounded-full bg-bio-500 p-0.5 text-[#04281c]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}

        {justClaimed ? (
          <div className="lab-inset p-4 text-center space-y-2">
            <p className="text-sm font-semibold text-bio-300">¡Recompensa cobrada!</p>
            <BundleView bundle={justClaimed} large />
            <button onClick={onClose} className="btn btn-ghost w-full mt-2">
              Volver al laboratorio
            </button>
          </div>
        ) : status.canClaim ? (
          <button onClick={claim} disabled={claiming} className="btn btn-bio w-full py-3">
            <Gift className="w-4 h-4" /> Cobrar día {status.nextCycleDay}
          </button>
        ) : (
          <p className="text-center text-xs text-slate-400">Ya has cobrado la recompensa de hoy. Vuelve mañana para el día {status.nextCycleDay}.</p>
        )}
      </div>
    </Modal>
  );
}
