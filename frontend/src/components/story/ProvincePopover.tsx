import React from 'react';
import { Biohazard, Coins, Gem, Gift, Hammer, HeartPulse, Lock, ShieldAlert, Sparkles, Syringe, FlaskConical, Activity, X } from 'lucide-react';
import { DoctorAvatar } from '../DoctorAvatar';
import { TypeBadge } from '../ui';
import { TYPE_META, typeMeta, DiseaseType } from '../../theme';
import { BOSS_SKILL, Continent, PERSONALITY, Province, VACCINE } from './types';

/** Ficha que aparece sobre la chincheta al pulsar una provincia, con el botón «Desplegar virus» */
export const ProvincePopover: React.FC<{
  p: Province;
  continent: Continent;
  onDeploy: () => void;
  onClose: () => void;
  busyBattle: boolean;
  pendingExpedition: boolean;
}> = ({ p, continent, onDeploy, onClose, busyBattle, pendingExpedition }) => {
  const counter = (Object.keys(TYPE_META) as DiseaseType[]).find((k) => TYPE_META[k].beats === p.enemyDiseaseType);
  const lockReason = !continent.isUnlocked
    ? continent.isSecret
      ? 'Infecta los seis continentes para llegar hasta aquí.'
      : 'Toma el Hospital Central del continente anterior.'
    : p.isBoss
      ? 'Infecta el resto del continente para llegar al Hospital Central.'
      : 'Infecta antes una provincia vecina.';

  return (
    <div
      className={`rounded-2xl border bg-[#081316]/95 p-3 shadow-[0_20px_50px_-15px_rgba(0,0,0,.9)] backdrop-blur-md ${p.isBoss ? 'border-rose-400/50' : 'border-bio-400/40'}`}
    >
      <div className="flex items-start gap-2.5">
        <DoctorAvatar seed={p.regionKey} diseaseType={p.enemyDiseaseType} isBoss={p.isBoss} size={62} pose={p.isInfected ? 'defeated' : 'idle'} />
        <div className="min-w-0 flex-1">
          <span className="lab-eyebrow text-[9px]">
            {p.isBoss ? 'Hospital Central' : p.isEntry ? 'Puerta de entrada' : 'Provincia'} · {p.difficulty}
          </span>
          <h4 className="font-display text-base font-bold leading-tight text-white">{p.title}</h4>
          <p className="truncate text-[11px] text-slate-300">
            {p.enemyName} <span className="text-slate-500">· {PERSONALITY[p.personality] ?? p.personality}</span>
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <TypeBadge type={p.enemyDiseaseType} />
            <span className="text-[10px] text-slate-400">vacunas {VACCINE[p.enemyDiseaseType]}</span>
          </div>
        </div>
        <button onClick={onClose} className="-mr-1 -mt-1 rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-white" aria-label="Cerrar">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-1 rounded-lg border border-white/[0.06] bg-[#060d10] px-2 py-1.5 font-mono text-[11px]">
        <span className="text-rose-300" title="Puntos de vida del médico">
          <HeartPulse className="inline h-3.5 w-3.5" /> {p.doctorPv}
        </span>
        <span className="text-sky-300" title="Daño de su vacuna">
          <Syringe className="inline h-3.5 w-3.5" /> {p.doctorDmg}
        </span>
        <span className="text-cyan-300" title="Dosis máximas">
          <FlaskConical className="inline h-3.5 w-3.5" /> {p.doctorDoses}
        </span>
        <span className="text-amber-300" title="Velocidad">
          <Activity className="inline h-3.5 w-3.5" /> {p.doctorSpeed}
        </span>
      </div>

      {p.isBoss && p.bossSkill !== 'none' && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-200">
          <ShieldAlert className="mt-px h-3.5 w-3.5 flex-shrink-0" /> {BOSS_SKILL[p.bossSkill]}
        </p>
      )}
      {counter && !p.isInfected && (
        <p className="mt-2 text-[11px] text-slate-400">
          Ventaja: cepas <b className={TYPE_META[counter].text}>{TYPE_META[counter].label.toLowerCase()}</b> (+1 daño)
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-1 font-mono text-[10px]">
        <span className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-amber-300">
          <Coins className="inline h-3 w-3" /> +{p.rewardCoins}
        </span>
        {p.rewardGems > 0 && (
          <span className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-cyan-300">
            <Gem className="inline h-3 w-3" /> +{p.rewardGems}
          </span>
        )}
        {p.rewardResources > 0 && (
          <span className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-orange-300">
            <Hammer className="inline h-3 w-3" /> +{p.rewardResources}
          </span>
        )}
        <span className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-fuchsia-300">
          <Sparkles className="inline h-3 w-3" /> +{p.rewardExp} XP
        </span>
        {p.isBoss && (
          <span className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-amber-200">
            <Gift className="inline h-3 w-3" /> sobre
          </span>
        )}
      </div>

      {p.isInfected && (
        <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold" style={{ color: typeMeta(p.infectedBy ?? '').hex }}>
          <Biohazard className="h-3.5 w-3.5" /> Infectada{p.bestRounds ? ` · récord ${p.bestRounds} rondas` : ''}
        </p>
      )}

      {p.isUnlocked ? (
        <button onClick={onDeploy} disabled={pendingExpedition} className={`btn ${p.isBoss ? 'btn-danger' : 'btn-bio'} mt-2.5 w-full py-2.5`}>
          <Biohazard className="h-4 w-4" />
          {pendingExpedition ? 'Brote automático en curso' : p.isInfected ? 'Desplegar virus de nuevo' : 'Desplegar virus'}
        </button>
      ) : (
        <p className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#060d10] px-2.5 py-2 text-[11px] text-slate-400">
          <Lock className="h-3.5 w-3.5 flex-shrink-0" /> {lockReason}
        </p>
      )}
      {busyBattle && p.isUnlocked && <p className="mt-1.5 text-[10px] text-slate-500">Tienes un combate en curso: solo podrás enviar un brote automático.</p>}
    </div>
  );
};
