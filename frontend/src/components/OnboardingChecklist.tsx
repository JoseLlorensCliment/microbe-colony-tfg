import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Compass, Gem } from 'lucide-react';
import { api } from '../services/api';
import { sfx } from '../services/sfx';
import { Bar } from './ui';

type Target = 'story' | 'camp' | 'inventory' | 'gacha' | 'shop';

interface Step {
  id: string;
  title: string;
  hint: string;
  target: Target;
  done: boolean;
}

interface OnboardingStatus {
  steps: Step[];
  completed: number;
  total: number;
  allDone: boolean;
  rewardGems: number;
  rewardClaimed: boolean;
}

interface Props {
  /** Cambia cada vez que el jugador hace algo, para volver a consultar el progreso */
  refreshKey: number;
  onNavigate: (target: Target) => void;
  onRewardClaimed: () => void;
}

const COLLAPSE_KEY = 'onboarding_collapsed';
/** Plegada si el jugador lo eligió; sin preferencia guardada, plegada en pantallas de móvil */
const readCollapsed = () => {
  const isMobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
  try {
    const stored = localStorage.getItem(COLLAPSE_KEY);
    return stored === null ? !!isMobile : stored === '1';
  } catch {
    return !!isMobile;
  }
};

/** Misiones de "Primeros pasos": se marcan solas según el progreso real del jugador */
export function OnboardingChecklist({ refreshKey, onNavigate, onRewardClaimed }: Props) {
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    api
      .get('/onboarding')
      .then((res) => setStatus(res.data.data))
      .catch(() => setStatus(null));
  }, [refreshKey]);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* almacenamiento no disponible: solo afecta a recordar la preferencia */
      }
      return !c;
    });
  };

  const claim = async () => {
    try {
      setClaiming(true);
      const res = await api.post('/onboarding/claim');
      sfx('legendary');
      setStatus(res.data.data.status);
      onRewardClaimed();
    } catch {
      sfx('error');
    } finally {
      setClaiming(false);
    }
  };

  if (!status || status.rewardClaimed) return null;

  const pct = Math.round((status.completed / status.total) * 100);
  const nextStep = status.steps.find((s) => !s.done);

  return (
    <section className="lab-panel lab-panel--plain mb-6 overflow-hidden" aria-label="Primeros pasos">
      <button onClick={toggle} className="w-full flex items-center gap-3 p-4 text-left" aria-expanded={!collapsed}>
        <span className="p-2 rounded-xl bg-bio-500/15 border border-bio-400/30 text-bio-300 shrink-0">
          <Compass className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center justify-between gap-2">
            <span className="font-display font-bold text-white">Primeros pasos</span>
            <span className="font-mono text-xs text-slate-400">
              {status.completed}/{status.total}
            </span>
          </span>
          <Bar value={pct} color="linear-gradient(90deg,#1fd58e,#86f7c5)" className="mt-1.5" />
          {collapsed && nextStep && <span className="block text-[11px] text-slate-500 mt-1.5 truncate">Siguiente: {nextStep.title}</span>}
        </span>
        {collapsed ? <ChevronRight className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 space-y-3">
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {status.steps.map((step) => (
              <li key={step.id}>
                <button
                  onClick={() => !step.done && onNavigate(step.target)}
                  disabled={step.done}
                  className={`w-full h-full lab-inset p-3 flex items-start gap-2.5 text-left transition ${
                    step.done ? 'opacity-55' : 'hover:border-bio-400/40'
                  }`}
                >
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-bio-400 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 mt-0.5 text-slate-600 shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className={`block text-xs font-semibold ${step.done ? 'text-slate-400 line-through' : 'text-white'}`}>{step.title}</span>
                    {!step.done && <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{step.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              Premio al completarlos: <Gem className="w-3.5 h-3.5 text-cyan-300" />
              <span className="font-mono font-bold text-cyan-300">{status.rewardGems}</span> gemas
            </span>
            <button onClick={claim} disabled={!status.allDone || claiming} className="btn btn-gold px-4 py-2">
              <Gem className="w-4 h-4" /> {status.allDone ? 'Cobrar premio' : `Faltan ${status.total - status.completed}`}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
