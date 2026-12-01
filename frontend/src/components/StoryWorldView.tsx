import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe2,
  Lock,
  Clock,
  Coins,
  Gem,
  Hammer,
  Sparkles,
  Gift,
  Swords,
  X,
  Biohazard,
  Syringe,
  FlaskConical,
  HeartPulse,
  Activity,
  Target,
  ShieldAlert,
  Cross,
  ChevronLeft,
  CheckCircle2,
  Crosshair,
  Snowflake
} from 'lucide-react';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { DoctorAvatar } from './DoctorAvatar';
import { ContagionBattle, ContagionReplay, ContagionView, ContagionLog } from './ContagionBattle';
import { BattleResultData } from './BattleSummary';
import { Bar, Modal, Notice, SectionHeader, TypeBadge, hpColor } from './ui';
import { TYPE_META, typeMeta, DiseaseType } from '../theme';
import { WorldMap } from './story/WorldMap';
import { ProvincePopover } from './story/ProvincePopover';
import { Continent, Province } from './story/types';

/* ==========================================================================
   Modo historia: mapa mundial de infección
   --------------------------------------------------------------------------
   Cada continente es un mundo y cada provincia una misión. Las provincias se
   abren por vecindad desde la puerta de entrada del continente; el Hospital
   Central (jefe) se abre cuando el resto del continente está infectado.
   ========================================================================== */

interface InventoryUnit {
  id: string;
  name: string;
  diseaseType: string;
  rarity: string;
  level: number;
  currentHp: number;
  maxHp: number;
  isBusy: boolean;
  seed: string;
  combat?: { maxPv: number; pv: number; dmg: number; speed: number; load: number; maxLoad: number };
}

interface ActiveExpedition {
  id: string;
  missionId: string;
  mission: { title: string; enemyName: string; durationSeconds: number };
  isCompleted: boolean;
  remainingSeconds: number;
  claimed: boolean;
  deployedUnits: { id: string; name: string; diseaseType: string }[];
}

interface StoryWorldViewProps {
  onExpeditionClaimed?: () => void;
}


const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec.toString().padStart(2, '0')}s` : `${sec}s`;
};
/** Tipo que tiene ventaja contra el tipo dado */
const counterOf = (t: string) => (Object.keys(TYPE_META) as DiseaseType[]).find((k) => TYPE_META[k].beats === t) ?? null;

/* ==========================================================================
   Vista principal
   ========================================================================== */
export const StoryWorldView: React.FC<StoryWorldViewProps> = ({ onExpeditionClaimed }) => {
  const [continents, setContinents] = useState<Continent[]>([]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [provinceId, setProvinceId] = useState<string | null>(null);
  const [expeditions, setExpeditions] = useState<ActiveExpedition[]>([]);
  const [inventory, setInventory] = useState<InventoryUnit[]>([]);
  const [loading, setLoading] = useState(true);

  const [deploy, setDeploy] = useState<Province | null>(null);
  const [squad, setSquad] = useState<string[]>([]);
  const [deploying, setDeploying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [battle, setBattle] = useState<ContagionView | null>(null);
  const [activeBattle, setActiveBattle] = useState<ContagionView | null>(null);
  const [replay, setReplay] = useState<{ log: ContagionLog | null; result: BattleResultData } | null>(null);

  const fetchStoryData = async () => {
    try {
      const [worldsRes, expRes, invRes, battleRes] = await Promise.all([
        api.get('/story/worlds'),
        api.get('/expeditions'),
        api.get('/inventory'),
        api.get('/battles/active').catch(() => ({ data: { data: null } }))
      ]);
      setActiveBattle(battleRes.data?.data ?? null);
      const list: Continent[] = worldsRes.data?.data || [];
      setContinents(list);
      const exps = expRes.data?.data || [];
      setExpeditions(Array.isArray(exps) ? exps.filter((e: any) => !e.claimed) : []);
      const inv = invRes.data?.data || invRes.data || [];
      setInventory(Array.isArray(inv) ? inv : []);
    } catch (err) {
      console.error('Error cargando el modo historia:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStoryData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setExpeditions((prev) => prev.map((e) => ({ ...e, remainingSeconds: Math.max(0, e.remainingSeconds - 1), isCompleted: e.remainingSeconds <= 1 })));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const unitById = useMemo(() => new Map(inventory.map((u) => [u.id, u])), [inventory]);
  const focus = continents.find((c) => c.id === focusId) ?? null;
  const province = focus?.missions.find((m) => m.id === provinceId) ?? null;
  const main = continents.filter((c) => !c.isSecret);
  const allProv = main.flatMap((c) => c.missions);
  const globalPct = Math.round((allProv.filter((m) => m.isInfected).length / Math.max(1, allProv.length)) * 100);
  const frontier = continents.filter((c) => c.isUnlocked && !c.isCompleted);

  /* ---------------------------- Acciones ---------------------------- */
  const openDeploy = (m: Province) => {
    setDeploy(m);
    setErrorMsg(null);
    // Preselección: ventaja de tipo, luego más PV y nivel
    const adv = (t: string) => (TYPE_META[t as DiseaseType]?.beats === m.enemyDiseaseType ? 1 : TYPE_META[m.enemyDiseaseType as DiseaseType]?.beats === t ? -1 : 0);
    const available = inventory
      .filter((u) => !u.isBusy && u.currentHp > 0)
      .sort((a, b) => adv(b.diseaseType) - adv(a.diseaseType) || (b.combat?.pv ?? 0) - (a.combat?.pv ?? 0) || b.level - a.level);
    setSquad(available.slice(0, 3).map((u) => u.id));
  };
  const toggleSquad = (id: string) => setSquad((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id]));

  const startBattle = async () => {
    if (!deploy || squad.length === 0) return;
    setDeploying(true);
    setErrorMsg(null);
    try {
      const res = await api.post('/battles/start', { missionId: deploy.id, unitIds: squad });
      setDeploy(null);
      setBattle(res.data.data);
      fetchStoryData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error al iniciar el combate');
    } finally {
      setDeploying(false);
    }
  };

  const startExpedition = async () => {
    if (!deploy || squad.length === 0) return;
    setDeploying(true);
    setErrorMsg(null);
    try {
      await api.post('/expeditions/start', { missionId: deploy.id, unitIds: squad });
      setDeploy(null);
      await fetchStoryData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error al iniciar la expedición');
    } finally {
      setDeploying(false);
    }
  };

  const claim = async (id: string) => {
    try {
      setClaimError(null);
      const res = await api.post(`/expeditions/${id}/claim`);
      const d = res.data.data;
      setExpeditions((prev) => prev.filter((e) => e.id !== id));
      setReplay({ log: d.battleLog?.kind === 'contagion' ? d.battleLog : null, result: d });
      await fetchStoryData();
      onExpeditionClaimed?.();
    } catch (err: any) {
      setClaimError(err.response?.data?.error || err.message || 'Error al reclamar la expedición');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-400">
        <Globe2 className="h-8 w-8 animate-pulse text-bio-400" />
        <span className="text-sm">Cargando el mapa de la pandemia…</span>
      </div>
    );
  }

  const pending = expeditions.filter((e) => !e.claimed);

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow="Campaña de infección"
        title="Pandemia global"
        description="Infecta el mundo provincia a provincia. Cada provincia infectada abre sus vecinas; toma el Hospital Central para conquistar el continente."
        icon={<Globe2 className="h-5 w-5" />}
        right={
          <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#060d10]/70 px-4 py-2">
            <div className="text-right">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-500">Infección global</span>
              <span className="font-display text-2xl font-bold text-bio-300">{globalPct}%</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-500">Continentes</span>
              <span className="font-display text-2xl font-bold text-white">
                {main.filter((c) => c.isCompleted).length}/{main.length}
              </span>
            </div>
          </div>
        }
      />

      {/* Combate pendiente de reanudar */}
      {activeBattle && !battle && (
        <div className="lab-panel lab-panel--danger flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <div className="flex -space-x-3">
            {activeBattle.units.map((u) => (
              <MonsterAvatar key={u.id} seed={u.seed || u.id} diseaseType={u.diseaseType} rarity={u.rarity} size={48} showBadge={false} />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <span className="lab-eyebrow text-rose-300">Combate en curso · ronda {activeBattle.round}</span>
            <p className="truncate text-sm font-semibold text-white">
              {activeBattle.mission.title} <span className="font-normal text-slate-400">vs {activeBattle.doctor.name}</span>
            </p>
          </div>
          <button onClick={() => setBattle(activeBattle)} className="btn btn-danger">
            <Crosshair className="h-4 w-4" /> Reanudar combate
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Mapa */}
        <div className="lab-panel relative overflow-hidden p-0">
          <div className="relative w-full">
            <WorldMap
              continents={continents}
              focus={focus}
              selected={province}
              onContinent={(c) => {
                setFocusId(c?.id ?? null);
                setProvinceId(null);
              }}
              onProvince={(c, p) => {
                setFocusId(c.id);
                setProvinceId(p?.id ?? null);
              }}
              popover={
                province && focus ? (
                  <ProvincePopover
                    p={province}
                    continent={focus}
                    onDeploy={() => openDeploy(province)}
                    onClose={() => setProvinceId(null)}
                    busyBattle={!!activeBattle}
                    pendingExpedition={pending.some((e) => e.missionId === province.id)}
                  />
                ) : null
              }
            />
            {focus && (
              <button onClick={() => (setFocusId(null), setProvinceId(null))} className="btn btn-ghost absolute left-3 top-3 bg-[#060d10]/80 px-3 text-xs backdrop-blur">
                <ChevronLeft className="h-4 w-4" /> Mapa mundial
              </button>
            )}
            <div className="pointer-events-none absolute bottom-2 left-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#e2fff4]" /> Disponible
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3b4f56]" /> Bloqueada
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-rose-400" /> Hospital Central
              </span>
              {(Object.keys(TYPE_META) as DiseaseType[]).map((t) => (
                <span key={t} className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_META[t].hex }} /> Infectada ({TYPE_META[t].label.toLowerCase()})
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Panel lateral */}
        <div className="space-y-4">
          {!focus && (
            <div className="lab-panel space-y-3 p-4">
              <span className="lab-eyebrow">Frentes abiertos</span>
              {frontier.length === 0 && <p className="text-xs text-slate-400">¡Has infectado todo lo disponible!</p>}
              {continents.map((c) => (
                <button
                  key={c.id}
                  onClick={() => (setFocusId(c.id), setProvinceId(null))}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${c.isUnlocked ? 'border-white/10 bg-[#0c181b] hover:border-bio-400/50' : 'border-white/[0.05] bg-[#081114] opacity-60'}`}
                >
                  <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg border border-white/10" style={{ color: typeMeta(c.diseaseType).hex }}>
                    {c.isSecret && !c.isUnlocked ? <Snowflake className="h-4 w-4" /> : c.isCompleted ? <CheckCircle2 className="h-4 w-4 text-amber-300" /> : c.isUnlocked ? <Biohazard className="h-4 w-4" /> : <Lock className="h-4 w-4 text-slate-500" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">{c.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {c.infectedCount}/{c.totalProvinces}
                      </span>
                    </span>
                    <Bar value={(c.infectedCount / Math.max(1, c.totalProvinces)) * 100} color={c.isCompleted ? '#fbbf24' : typeMeta(c.diseaseType).hex} className="mt-1.5 h-1.5" />
                  </span>
                </button>
              ))}
            </div>
          )}

          {focus && !province && (
            <div className="lab-panel space-y-3 p-4">
              <span className="lab-eyebrow" style={{ color: typeMeta(focus.diseaseType).hex }}>
                Continente {focus.order}
              </span>
              <h3 className="font-display text-2xl font-bold leading-tight text-white">{focus.name}</h3>
              <p className="text-xs text-slate-400">{focus.description}</p>
              {!focus.isUnlocked ? (
                <Notice kind="error">{focus.isSecret ? 'Infecta los seis continentes para abrir este frente.' : 'Toma el Hospital Central del continente anterior para abrir este frente.'}</Notice>
              ) : (
                <ul className="space-y-1.5">
                  {focus.missions.map((m) => (
                    <li key={m.id}>
                      <button onClick={() => setProvinceId(m.id)} className="flex w-full items-center gap-2.5 rounded-lg border border-white/[0.06] bg-[#081114] px-2.5 py-2 text-left hover:border-white/20">
                        <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: m.isInfected ? typeMeta(m.infectedBy ?? '').hex : m.isUnlocked ? '#e2fff4' : '#3b4f56' }} />
                        <span className={`flex-1 truncate text-xs font-semibold ${m.isUnlocked || m.isInfected ? 'text-white' : 'text-slate-500'}`}>{m.title}</span>
                        {m.isBoss && <Cross className="h-3.5 w-3.5 text-rose-300" />}
                        {m.isInfected ? <Biohazard className="h-3.5 w-3.5 text-bio-300" /> : !m.isUnlocked && <Lock className="h-3.5 w-3.5 text-slate-600" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Expediciones en curso */}
      {pending.length > 0 && (
        <div className="lab-panel space-y-4 p-5">
          <span className="lab-eyebrow flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> Brotes automáticos en curso · {pending.length}
          </span>
          {claimError && (
            <Notice kind="error" onClose={() => setClaimError(null)}>
              {claimError}
            </Notice>
          )}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {pending.map((exp) => {
              const total = exp.mission?.durationSeconds || 1;
              const pct = exp.isCompleted ? 100 : Math.round(((total - exp.remainingSeconds) / total) * 100);
              return (
                <div key={exp.id} className="lab-inset flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-bold text-white">{exp.mission.title}</h4>
                    <div className="mt-2 flex items-center gap-1.5">
                      {exp.deployedUnits.map((u) => {
                        const inv = unitById.get(u.id);
                        return <MonsterAvatar key={u.id} seed={inv?.seed || u.id} diseaseType={u.diseaseType} rarity={inv?.rarity} size={40} showBadge={false} />;
                      })}
                      <span className="ml-1 text-[11px] text-slate-500">vs {exp.mission.enemyName}</span>
                    </div>
                    <Bar value={pct} color={exp.isCompleted ? '#1fd58e' : '#fbbf24'} className="mt-2 h-1.5" />
                  </div>
                  {exp.isCompleted ? (
                    <button onClick={() => claim(exp.id)} className="btn btn-bio animate-glow">
                      <Swords className="h-4 w-4" /> Ver informe
                    </button>
                  ) : (
                    <span className="font-mono text-xs text-amber-300">{fmtTime(exp.remainingSeconds)}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Despliegue */}
      {deploy && (
        <Modal onClose={() => setDeploy(null)} className="max-h-[92vh] max-w-3xl">
          <div className="flex items-start gap-4 border-b border-white/[0.06] p-5">
            <DoctorAvatar seed={deploy.regionKey} diseaseType={deploy.enemyDiseaseType} isBoss={deploy.isBoss} size={72} />
            <div className="min-w-0 flex-1">
              <span className="lab-eyebrow">Desplegar virus</span>
              <h3 className="truncate font-display text-xl font-bold text-white">{deploy.title}</h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                Rival: <span className="font-semibold text-white">{deploy.enemyName}</span>
                <TypeBadge type={deploy.enemyDiseaseType} />
                <span className="font-mono">
                  · {deploy.doctorPv} PV · {deploy.doctorDmg} daño
                </span>
              </p>
            </div>
            <button onClick={() => setDeploy(null)} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 px-5 pt-4">
            {[0, 1, 2].map((slot) => {
              const u = inventory.find((x) => x.id === squad[slot]);
              return (
                <div key={slot} className={`flex min-h-[64px] items-center gap-2 rounded-xl border border-dashed p-2 ${u ? 'border-bio-400/40 bg-bio-500/5' : 'border-white/10'}`}>
                  {u ? (
                    <>
                      <MonsterAvatar seed={u.seed || u.id} diseaseType={u.diseaseType} rarity={u.rarity} size={44} showBadge={false} />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-white">{u.name}</span>
                        <span className="block text-[10px] text-slate-500">{slot === 0 ? 'Sale a combatir' : `Relevo ${slot}`}</span>
                      </span>
                    </>
                  ) : (
                    <span className="w-full text-center font-mono text-[11px] text-slate-600">HUECO {slot + 1}</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {errorMsg && <Notice kind="error">{errorMsg}</Notice>}
            {inventory.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No tienes monstruos en tu colección.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {inventory.map((unit) => {
                  const sel = squad.indexOf(unit.id);
                  const fainted = unit.currentHp <= 0;
                  const disabled = unit.isBusy || fainted;
                  const adv = TYPE_META[unit.diseaseType as DiseaseType]?.beats === deploy.enemyDiseaseType;
                  const disadv = TYPE_META[deploy.enemyDiseaseType as DiseaseType]?.beats === unit.diseaseType;
                  const c = unit.combat;
                  return (
                    <button
                      key={unit.id}
                      disabled={disabled}
                      onClick={() => toggleSquad(unit.id)}
                      className={`relative flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        sel >= 0 ? 'border-bio-400/60 bg-bio-500/10 shadow-[0_0_20px_-8px_#1fd58e]' : disabled ? 'cursor-not-allowed border-white/[0.05] opacity-40' : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                      }`}
                    >
                      {sel >= 0 && <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-bio-400 text-[10px] font-black text-bio-950">{sel + 1}</span>}
                      <MonsterAvatar seed={unit.seed || unit.id} diseaseType={unit.diseaseType} rarity={unit.rarity} size="sm" showBadge={false} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 pr-6">
                          <span className="truncate text-sm font-bold text-white">{unit.name}</span>
                          <span className="font-mono text-[10px] text-slate-400">Nv.{unit.level}</span>
                        </div>
                        {c ? (
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="text-bio-300" title="Puntos de vida en combate">
                              <HeartPulse className="inline h-3 w-3" /> {c.pv}/{c.maxPv}
                            </span>
                            <span className="text-rose-300" title="Daño por infección">
                              <Biohazard className="inline h-3 w-3" /> {c.dmg}
                            </span>
                            <span className="text-amber-300" title="Velocidad">
                              <Activity className="inline h-3 w-3" /> {c.speed}
                            </span>
                          </div>
                        ) : (
                          <Bar value={(unit.currentHp / unit.maxHp) * 100} color={hpColor((unit.currentHp / unit.maxHp) * 100)} className="h-1.5" />
                        )}
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className={`font-bold ${typeMeta(unit.diseaseType).text}`}>{typeMeta(unit.diseaseType).label}</span>
                          {adv && <span className="rounded bg-bio-500/15 px-1.5 font-bold text-bio-300">+1 DAÑO</span>}
                          {disadv && <span className="rounded bg-rose-500/15 px-1.5 font-bold text-rose-300">RECIBE +1</span>}
                          {unit.isBusy && <span className="text-amber-300">Ocupado</span>}
                          {fainted && <span className="text-rose-300">Debilitado: cúralo</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-white/[0.06] p-4">
            <div className="text-xs text-slate-400">
              Escuadrón: <strong className="font-mono text-white">{squad.length}/3</strong> · el orden de selección es el orden de salida.
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                disabled={squad.length === 0 || deploying || !!activeBattle}
                onClick={startBattle}
                className={`btn ${deploy.isBoss ? 'btn-danger' : 'btn-bio'} flex-col items-start gap-0.5 py-3 text-left`}
                title={activeBattle ? 'Ya tienes un combate en curso' : undefined}
              >
                <span className="flex items-center gap-1.5 text-sm">
                  <Crosshair className="h-4 w-4" /> {deploying ? 'Preparando…' : 'Combatir ahora'}
                </span>
                <span className="whitespace-normal text-[11px] font-normal opacity-80">Duelo ronda a ronda: incuba, infecta o enquístate.</span>
              </button>
              <button disabled={squad.length === 0 || deploying} onClick={startExpedition} className="btn btn-ghost flex-col items-start gap-0.5 py-3 text-left">
                <span className="flex items-center gap-1.5 text-sm">
                  <Clock className="h-4 w-4" /> Brote automático · {fmtTime(deploy.durationSeconds)}
                </span>
                <span className="whitespace-normal text-[11px] font-normal text-slate-400">Tu cepa juega sola, con menos picardía que tú.</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {replay && <ContagionReplay log={replay.log} result={replay.result} onClose={() => setReplay(null)} />}

      {battle && (
        <ContagionBattle
          key={battle.id}
          initial={battle}
          onChanged={() => onExpeditionClaimed?.()}
          onClose={() => {
            setBattle(null);
            fetchStoryData();
            onExpeditionClaimed?.();
          }}
        />
      )}
    </div>
  );
};
