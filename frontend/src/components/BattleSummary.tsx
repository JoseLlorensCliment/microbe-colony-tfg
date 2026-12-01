import React from 'react';
import { Coins, Gem, Hammer, Heart, Sparkles, LucideIcon } from 'lucide-react';
import { MonsterAvatar } from './MonsterAvatar';
import { Bar, hpColor } from './ui';

export interface BattleResultData {
  victory: boolean;
  fled?: boolean;
  rewards: { coins: number; gems: number; resources: number; food: number; exp: number; summary: string };
  storyResult?: { worldCompleted: boolean; freePackAwarded: boolean; firstInfection?: boolean };
  updatedUnits: {
    id: string;
    name: string;
    diseaseType: string;
    currentHp: number;
    maxHp: number;
    damageTaken: number;
    expGained: number;
    level: number;
    hasLeveledUp: boolean;
  }[];
}

/** Resumen final de un combate (lo usan la expedición automática y el combate táctico) */
export const BattleSummary: React.FC<{
  data: BattleResultData;
  seedFor: (id: string) => string;
  rarityFor: (id: string) => string | undefined;
}> = ({ data, seedFor, rarityFor }) => (
  <div className="space-y-5 animate-fadeIn">
    <div
      className={`relative overflow-hidden p-6 md:p-8 rounded-2xl text-center border ${data.victory ? 'border-bio-400/40' : 'border-rose-400/40'}`}
      style={{
        background: data.victory
          ? 'radial-gradient(ellipse at 50% 0%, rgba(31,213,142,.25), transparent 65%), #081114'
          : 'radial-gradient(ellipse at 50% 0%, rgba(225,29,72,.25), transparent 65%), #081114'
      }}
    >
      <div className="flex justify-center -space-x-4 mb-3">
        {data.updatedUnits.map((u) => (
          <MonsterAvatar
            key={u.id}
            seed={seedFor(u.id)}
            diseaseType={u.diseaseType}
            rarity={rarityFor(u.id)}
            size={96}
            showBadge={false}
            actionState={data.victory ? 'victory' : 'idle'}
            className={!data.victory ? 'grayscale opacity-70' : ''}
          />
        ))}
      </div>
      <h3 className={`font-display text-3xl font-bold ${data.victory ? 'text-bio-300' : 'text-rose-300'}`}>
        {data.victory ? '¡Provincia infectada!' : data.fled ? 'Retirada a tiempo' : 'Brote contenido'}
      </h3>
      <p className="text-sm text-slate-300 mt-1 max-w-lg mx-auto">{data.rewards.summary}</p>
      {data.storyResult?.freePackAwarded && (
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300 animate-glow">
          <Sparkles className="w-4 h-4" /> ¡Continente infectado! Has recibido 1 sobre gratis y se abre un nuevo frente.
        </div>
      )}
    </div>

    <div>
      <span className="lab-eyebrow">Recompensas</span>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
        <Reward icon={Coins} label="Monedas" value={data.rewards.coins} className="text-amber-300" />
        <Reward icon={Gem} label="Gemas" value={data.rewards.gems} className="text-cyan-300" />
        <Reward icon={Hammer} label="Materiales" value={data.rewards.resources} className="text-orange-300" />
        <Reward icon={Heart} label="Curaciones" value={data.rewards.food} className="text-bio-300" />
      </div>
    </div>

    <div className="space-y-2">
      <span className="lab-eyebrow">Estado final del escuadrón</span>
      {data.updatedUnits.map((u) => {
        const hpPct = Math.round((u.currentHp / u.maxHp) * 100);
        return (
          <div key={u.id} className="lab-inset p-3 flex items-center gap-3 flex-wrap">
            <MonsterAvatar seed={seedFor(u.id)} diseaseType={u.diseaseType} rarity={rarityFor(u.id)} size="sm" showBadge={false} />
            <div className="flex-1 min-w-[160px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-white">{u.name}</span>
                <span className="font-mono text-[10px] text-slate-400">Nv.{u.level}</span>
                {u.hasLeveledUp && (
                  <span className="text-[10px] font-black text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded-md border border-amber-400/40 animate-glow">
                    ¡SUBE DE NIVEL!
                  </span>
                )}
              </div>
              <Bar value={hpPct} color={hpColor(hpPct)} className="mt-1.5 max-w-xs" />
            </div>
            <div className="text-right font-mono text-xs">
              <span className="block font-bold text-fuchsia-300">+{u.expGained} XP</span>
              {u.damageTaken > 0 && <span className="block text-rose-300/80">-{u.damageTaken} HP</span>}
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

const Reward: React.FC<{ icon: LucideIcon; label: string; value: number; className: string }> = ({ icon: Icon, label, value, className }) => (
  <div className="lab-inset p-3 flex items-center gap-3">
    <span className={`p-2 rounded-lg bg-white/[0.04] ${className}`}>
      <Icon className="w-4 h-4" />
    </span>
    <div>
      <span className="block text-[10px] text-slate-500">{label}</span>
      <span className={`font-mono text-sm font-bold ${value < 0 ? 'text-rose-300' : className}`}>{value >= 0 ? `+${value}` : value}</span>
    </div>
  </div>
);
