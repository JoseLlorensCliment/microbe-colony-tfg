import React, { useEffect, useState } from 'react';
import { Dna, Globe2, Medal, RefreshCw, Swords, Trophy, LucideIcon } from 'lucide-react';
import { api } from '../services/api';
import { Notice, SectionHeader } from './ui';
import { PlayerProfileModal } from './PlayerProfileModal';

type Metric = 'infection' | 'collection' | 'power';

interface Entry {
  position: number;
  username: string;
  value: number;
  isMe: boolean;
}

interface Board {
  metric: Metric;
  label: string;
  unit: string;
  description: string;
  totalPlayers: number;
  entries: Entry[];
  me: Entry | null;
}

const METRICS: { id: Metric; label: string; icon: LucideIcon }[] = [
  { id: 'infection', label: 'Infección', icon: Globe2 },
  { id: 'collection', label: 'Colección', icon: Dna },
  { id: 'power', label: 'Poder', icon: Swords }
];

const PODIUM = ['text-amber-300', 'text-slate-300', 'text-orange-400'];

const Row: React.FC<{ entry: Entry; unit: string; onOpen: () => void }> = ({ entry, unit, onOpen }) => (
  <li>
    <button
      onClick={onOpen}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition ${
        entry.isMe ? 'border-bio-400/50 bg-bio-500/10' : 'border-white/[0.05] bg-white/[0.02] hover:border-white/[0.12]'
      }`}
    >
      <span className={`w-9 flex justify-center font-display text-lg font-bold ${PODIUM[entry.position - 1] ?? 'text-slate-500'}`}>
        {entry.position <= 3 ? <Medal className="w-5 h-5" aria-label={`Puesto ${entry.position}`} /> : `#${entry.position}`}
      </span>
      <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] font-display font-bold uppercase text-slate-200">
        {entry.username.charAt(0)}
      </span>
      <span className="flex-1 min-w-0 truncate text-sm font-semibold text-white">
        {entry.username}
        {entry.isMe && <span className="ml-2 text-[10px] font-bold text-bio-300">TÚ</span>}
      </span>
      <span className="font-mono text-sm font-bold text-white">
        {entry.value} <span className="text-[11px] font-medium text-slate-500">{unit}</span>
      </span>
    </button>
  </li>
);

/** Clasificaciones de jugadores; cada fila abre el perfil público */
export function RankingView({ myUsername }: { myUsername: string }) {
  const [metric, setMetric] = useState<Metric>('infection');
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileOf, setProfileOf] = useState<string | null>(null);

  const load = async (m: Metric) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/leaderboard', { params: { metric: m } });
      setBoard(res.data.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo cargar la clasificación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(metric);
  }, [metric]);

  const meOutsideTop = board?.me && !board.entries.some((e) => e.isMe);

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow={board ? `Comunidad · ${board.totalPlayers} jugadores` : 'Comunidad'}
        title="Clasificación"
        description="Compara tu colonia con la del resto de jugadores. Pulsa un nombre para ver su perfil."
        icon={<Trophy className="w-5 h-5" />}
        right={
          <div className="flex gap-2">
            <button onClick={() => setProfileOf(myUsername)} className="btn btn-ghost">
              Mi perfil
            </button>
            <button onClick={() => load(metric)} className="btn btn-ghost" aria-label="Actualizar">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2" role="tablist">
        {METRICS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={metric === id}
            onClick={() => setMetric(id)}
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              metric === id ? 'border-bio-400/60 bg-white/[0.06] text-white' : 'border-white/[0.08] text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}

      <div className="lab-panel lab-panel--plain p-4 space-y-3">
        {board && <p className="text-xs text-slate-400">{board.description}.</p>}
        {loading && !board ? (
          <div className="flex justify-center py-10">
            <Dna className="w-7 h-7 text-bio-400 animate-spin" />
          </div>
        ) : board && board.entries.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">Todavía no hay jugadores en la clasificación.</p>
        ) : (
          board && (
            <>
              <ol className={`space-y-1.5 transition-opacity ${loading ? 'opacity-50' : ''}`}>
                {board.entries.map((e) => (
                  <Row key={e.username} entry={e} unit={board.unit} onOpen={() => setProfileOf(e.username)} />
                ))}
              </ol>
              {meOutsideTop && (
                <>
                  <div className="text-center text-slate-600 text-xs">···</div>
                  <ol>
                    <Row entry={board.me!} unit={board.unit} onOpen={() => setProfileOf(board.me!.username)} />
                  </ol>
                </>
              )}
            </>
          )
        )}
      </div>

      {profileOf && <PlayerProfileModal username={profileOf} isMe={profileOf === myUsername} onClose={() => setProfileOf(null)} />}
    </div>
  );
}
