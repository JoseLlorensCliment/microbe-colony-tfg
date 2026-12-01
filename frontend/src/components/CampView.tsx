import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Heart,
  Hammer,
  Coins,
  FlaskConical,
  Radar,
  Dumbbell,
  ArrowUpCircle,
  Microscope,
  Clock,
  PackageOpen,
  Sparkles,
  LucideIcon
} from 'lucide-react';
import { sfx } from '../services/sfx';
import { api } from '../services/api';
import { SectionHeader, Notice } from './ui';
import { IsoColony, ColonyMonster } from './camp/IsoColony';
import { COLONY_STAGES, TIER_NAMES, colonyStageFor, nextTierLevel, tierFor } from './camp/colonyModel';

interface Building {
  id: string;
  buildingId: string;
  name: string;
  type: string;
  description: string;
  level: number;
  maxLevel: number;
  upgradeCost: { resources: number; coins: number };
  canUpgrade: boolean;
  pendingProduction: { coins: number; resources: number; food: number; elapsedMinutes: number };
}

interface CampViewProps {
  onCampAction?: () => void;
}

/* --------------------------------------------------------------------------
   Metadatos visuales de cada instalación
   -------------------------------------------------------------------------- */
interface BuildingInfo {
  color: string;
  icon: LucideIcon;
  tag: string;
  production?: (lvl: number) => string;
}

const BUILDING_INFO: Record<string, BuildingInfo> = {
  INFIRMARY: { color: '#34d399', icon: Heart, tag: 'Soporte vital', production: (l) => `+${l} curación cada 30 min · máx. 16 h` },
  BIO_EXTRACTOR: { color: '#fbbf24', icon: FlaskConical, tag: 'Recursos', production: (l) => `+${15 * l} monedas y +${5 * l} materiales cada 10 min · máx. 8 h` },
  TRAINING_DOJO: { color: '#fb7185', icon: Dumbbell, tag: 'Entrenamiento' },
  COMMAND_POST: { color: '#22d3ee', icon: Radar, tag: 'Mando' }
};
const infoFor = (type: string): BuildingInfo => BUILDING_INFO[type] ?? { color: '#81999f', icon: Hammer, tag: 'Estructura' };

const hasPending = (b: Building) => b.pendingProduction.coins + b.pendingProduction.resources + b.pendingProduction.food > 0;

/* ========================================================================== */

export const CampView: React.FC<CampViewProps> = ({ onCampAction }) => {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [resources, setResources] = useState<{ coins: number; campResources: number; foodHeals: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; isError: boolean } | null>(null);

  const [monsters, setMonsters] = useState<ColonyMonster[]>([]);

  const fetchCampData = useCallback(async () => {
    try {
      const res = await api.get('/camp');
      const bList: Building[] = res.data.data.buildings;
      setBuildings(bList);
      setResources(res.data.data.resources);
      setSelectedId((prev) => prev ?? bList[0]?.id ?? null);
    } catch (err: any) {
      console.error('Error fetching camp data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCampData();
    // La producción pasiva avanza con el tiempo: refrescamos cada minuto
    const id = setInterval(fetchCampData, 60_000);
    return () => clearInterval(id);
  }, [fetchCampData]);

  // Los monstruos del jugador pasean por la colonia (si falla, la base se ve igual sin ellos)
  useEffect(() => {
    api
      .get('/inventory')
      .then((res) => {
        const list = res.data.data || res.data;
        if (!Array.isArray(list)) return;
        const rank: Record<string, number> = { LEGENDARY: 0, EPIC: 1, RARE: 2, COMMON: 3 };
        setMonsters(
          [...list]
            .sort((a, b) => (rank[a.rarity] ?? 4) - (rank[b.rarity] ?? 4))
            .map((u) => ({ id: u.id, seed: u.seed || u.id, diseaseType: u.diseaseType, rarity: u.rarity }))
        );
      })
      .catch(() => {});
  }, []);

  const colonyBuildings = useMemo(
    () =>
      buildings.map((b) => ({
        id: b.id,
        type: b.type,
        name: b.name,
        level: b.level,
        ready: !hasPending(b) ? null : b.type === 'INFIRMARY' ? ('food' as const) : ('coins' as const)
      })),
    [buildings]
  );

  /* ----------------------------- Acciones ----------------------------- */
  const handleUpgrade = async (buildingId: string) => {
    setActionLoading(true);
    setFeedbackMsg(null);
    try {
      const res = await api.post('/camp/upgrade', { buildingId });
      sfx('upgrade');
      setFeedbackMsg({ text: `¡${res.data.data.name} mejorado al nivel ${res.data.data.newLevel}!`, isError: false });
      await fetchCampData();
      onCampAction?.();
    } catch (err: any) {
      sfx('error');
      setFeedbackMsg({ text: err.response?.data?.error || err.message || 'Error al mejorar edificio', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCollect = async (buildingId: string) => {
    setActionLoading(true);
    setFeedbackMsg(null);
    try {
      const res = await api.post('/camp/collect', { buildingId });
      sfx('coin');
      const c = res.data.data.collected;
      const parts = [];
      if (c.coins > 0) parts.push(`+${c.coins} monedas`);
      if (c.resources > 0) parts.push(`+${c.resources} materiales`);
      if (c.food > 0) parts.push(`+${c.food} curaciones`);
      setFeedbackMsg({ text: `Producción recolectada: ${parts.join(', ')}`, isError: false });
      await fetchCampData();
      onCampAction?.();
    } catch (err: any) {
      setFeedbackMsg({ text: err.response?.data?.error || err.message || 'Error al recolectar producción', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
        <Microscope className="w-8 h-8 text-bio-400 animate-pulse" />
        <span className="text-sm">Enfocando el microscopio sobre la colonia…</span>
      </div>
    );
  }

  const selected = buildings.find((b) => b.id === selectedId) ?? buildings[0];
  const selInfo = selected ? infoFor(selected.type) : null;
  const SelIcon = selInfo?.icon ?? Hammer;
  const canAfford =
    !!selected && !!resources && resources.campResources >= selected.upgradeCost.resources && resources.coins >= selected.upgradeCost.coins;
  const isProducer = selected && (selected.type === 'BIO_EXTRACTOR' || selected.type === 'INFIRMARY');
  const colonyLevel = buildings.reduce((s, b) => s + b.level, 0);

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow="Sector de contención · Placa de cultivo 07"
        title="Colonia del Campamento"
        description="Tu base crece dentro de una placa de Petri. Cultiva las instalaciones para producir recursos, curar a tus patógenos y entrenarlos."
        icon={<Microscope className="w-5 h-5" />}
        right={
          resources && (
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <ResourceChip icon={Coins} value={resources.coins} className="text-amber-300" />
              <ResourceChip icon={Hammer} value={resources.campResources} className="text-orange-300" />
              <ResourceChip icon={Heart} value={resources.foodHeals} className="text-bio-300" />
            </div>
          )
        }
      />

      {feedbackMsg && (
        <Notice kind={feedbackMsg.isError ? 'error' : 'success'} onClose={() => setFeedbackMsg(null)}>
          {feedbackMsg.text}
        </Notice>
      )}

      {/* Colonia isométrica */}
      <div className="lab-panel p-0 overflow-hidden">
        <div className="relative w-full h-[440px] md:h-[580px]" style={{ background: 'radial-gradient(ellipse at 50% 45%, #0f2a24 0%, #071412 55%, #050c0e 100%)' }}>
          <IsoColony
            buildings={colonyBuildings}
            monsters={monsters}
            selectedId={selected?.id}
            hoveredId={hoveredId}
            onSelect={setSelectedId}
            onHover={setHoveredId}
            onCollect={(id) => {
              const b = buildings.find((x) => x.id === id);
              if (b && !actionLoading) handleCollect(b.buildingId);
            }}
          />
          <div className="absolute top-3 right-3 z-20 hidden md:flex flex-col items-end gap-0.5 font-mono text-[10px] text-bio-300/70 pointer-events-none">
            <span>TEMP 37.0 °C</span>
            <span>CO₂ 5.0 %</span>
            <span>AUMENTO ×400</span>
          </div>
        </div>

        <ColonyStageBar level={colonyLevel} />
        {/* Selector inferior */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-white/5 border-t border-white/5">
          {buildings.map((b) => {
            const info = infoFor(b.type);
            const Icon = info.icon;
            const isSel = b.id === selected?.id;
            return (
              <button
                key={b.id}
                onClick={() => setSelectedId(b.id)}
                onMouseEnter={() => setHoveredId(b.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`relative flex items-center gap-3 px-4 py-3 text-left transition ${isSel ? 'bg-[#0f1d21]' : 'bg-[#081114] hover:bg-[#0c171a]'}`}
              >
                {isSel && <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: info.color, boxShadow: `0 0 10px ${info.color}` }} />}
                <span className="p-2 rounded-lg border" style={{ color: info.color, borderColor: `${info.color}44`, background: `${info.color}14` }}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-white">{b.name}</span>
                  <span className="block text-[10px] font-mono text-slate-400">
                    Nv. {b.level}/{b.maxLevel}
                    {hasPending(b) && <span className="ml-1.5 text-bio-400">● producción lista</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ficha de la instalación seleccionada */}
      {selected && selInfo && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lab-panel p-5 lg:col-span-1">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl border" style={{ color: selInfo.color, borderColor: `${selInfo.color}55`, background: `${selInfo.color}14`, boxShadow: `0 0 30px -10px ${selInfo.color}` }}>
                <SelIcon className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <span className="lab-eyebrow" style={{ color: selInfo.color }}>{selInfo.tag}</span>
                <h3 className="font-display text-xl font-bold text-white leading-tight">{selected.name}</h3>
              </div>
            </div>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">{selected.description}</p>
            <div className="mt-4">
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1.5">
                <span>NIVEL DE CULTIVO</span>
                <span className="text-white font-bold">
                  {selected.level} / {selected.maxLevel}
                </span>
              </div>
              <div className="flex gap-1">
                {Array.from({ length: selected.maxLevel }, (_, i) => (
                  <span
                    key={i}
                    className={`h-2 flex-1 rounded-sm ${[2, 5, 8].includes(i) ? 'ml-1.5' : ''}`}
                    style={{
                      background: i < selected.level ? selInfo.color : 'rgba(129,168,176,.12)',
                      boxShadow: i < selected.level ? `0 0 6px ${selInfo.color}88` : undefined
                    }}
                  />
                ))}
              </div>
              <EvolutionLine level={selected.level} color={selInfo.color} />
            </div>
          </div>

          {/* Producción */}
          <div className="lab-panel p-5 flex flex-col">
            <span className="lab-eyebrow">Producción pasiva</span>
            {isProducer ? (
              <>
                <p className="text-xs text-slate-400 mt-1">{selInfo.production?.(selected.level)}</p>
                <div className="flex-1 grid grid-cols-3 gap-2 mt-4">
                  <Yield icon={Coins} label="Monedas" value={selected.pendingProduction.coins} className="text-amber-300" />
                  <Yield icon={Hammer} label="Material" value={selected.pendingProduction.resources} className="text-orange-300" />
                  <Yield icon={Heart} label="Curas" value={selected.pendingProduction.food} className="text-bio-300" />
                </div>
                <div className="flex items-center justify-between gap-3 mt-4">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    {selected.pendingProduction.elapsedMinutes} min de cultivo
                  </span>
                  <button disabled={!hasPending(selected) || actionLoading} onClick={() => handleCollect(selected.buildingId)} className="btn btn-bio" data-sfx="none">
                    <PackageOpen className="w-4 h-4" />
                    Recolectar
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-500 py-6">
                Esta instalación no genera recursos: su nivel potencia a tu escuadrón.
              </div>
            )}
          </div>

          {/* Mejora */}
          <div className="lab-panel p-5 flex flex-col">
            <span className="lab-eyebrow">Mutación de la estructura</span>
            {selected.canUpgrade ? (
              <>
                <p className="text-xs text-slate-400 mt-1">Coste para cultivar el nivel {selected.level + 1}:</p>
                <div className="grid grid-cols-2 gap-2 mt-4 flex-1">
                  <CostLine icon={Hammer} label="Materiales" need={selected.upgradeCost.resources} have={resources?.campResources ?? 0} className="text-orange-300" />
                  <CostLine icon={Coins} label="Monedas" need={selected.upgradeCost.coins} have={resources?.coins ?? 0} className="text-amber-300" />
                </div>
                <button
                  disabled={!canAfford || actionLoading}
                  onClick={() => handleUpgrade(selected.buildingId)}
                  data-sfx="none"
                  className="btn btn-gold mt-4 w-full py-3"
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  {!canAfford
                    ? 'Recursos insuficientes'
                    : tierFor(selected.level + 1) > tierFor(selected.level)
                      ? `Evolucionar a ${TIER_NAMES[tierFor(selected.level + 1) - 1]} (Nv. ${selected.level + 1})`
                      : `Mejorar a nivel ${selected.level + 1}`}
                </button>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-center text-sm text-amber-300 font-bold py-6">★ Nivel máximo alcanzado</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/** Fase visual de la instalación y cuándo cambia de forma */
const EvolutionLine: React.FC<{ level: number; color: string }> = ({ level, color }) => {
  const tier = tierFor(level);
  const next = nextTierLevel(level);
  return (
    <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
      <span className="flex items-center gap-1.5 text-slate-300">
        <span className="flex gap-0.5">
          {TIER_NAMES.map((_, i) => (
            <span key={i} className="h-2.5 w-2.5 rotate-45 rounded-[2px] border" style={{ borderColor: color, background: i < tier ? color : 'transparent' }} />
          ))}
        </span>
        Forma: <b className="text-white">{TIER_NAMES[tier - 1]}</b>
      </span>
      <span className="font-mono text-slate-500">{next ? `evoluciona en Nv. ${next}` : 'forma final'}</span>
    </div>
  );
};

/** Etapa de la colonia: crece con la suma de niveles de todas las instalaciones */
const ColonyStageBar: React.FC<{ level: number }> = ({ level }) => {
  const st = colonyStageFor(level);
  const next = COLONY_STAGES.find((s) => s.stage === st.stage + 1);
  const pct = next ? ((level - st.minLevel) / (next.minLevel - st.minLevel)) * 100 : 100;
  return (
    <div className="flex flex-col gap-2 border-t border-white/5 bg-[#081114] px-4 py-3 md:flex-row md:items-center md:gap-5">
      <div className="flex items-center gap-2.5 md:w-64">
        <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl border border-bio-400/40 bg-bio-400/10 text-bio-300">
          <Sparkles className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Etapa {st.stage}/4 · Colonia Nv. {level}
          </span>
          <span className="block truncate text-sm font-bold text-white">{st.name}</span>
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="h-2 overflow-hidden rounded-full bg-white/5">
          <div className="h-full rounded-full bg-gradient-to-r from-bio-500 to-bio-300 transition-all duration-700" style={{ width: `${Math.max(4, pct)}%`, boxShadow: '0 0 10px #1fd58e88' }} />
        </div>
        <p className="mt-1.5 truncate text-[11px] text-slate-400">
          {next ? (
            <>
              <b className="text-slate-200">{next.minLevel - level} niveles</b> para «{next.name}»: {next.unlocks}
            </>
          ) : (
            'Tu colonia ha alcanzado su forma definitiva.'
          )}
        </p>
      </div>
    </div>
  );
};

const ResourceChip: React.FC<{ icon: LucideIcon; value: number; className: string }> = ({ icon: Icon, value, className }) => (
  <span className={`flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#060d10]/70 px-2.5 py-1.5 ${className}`}>
    <Icon className="w-3.5 h-3.5" />
    {value}
  </span>
);

const Yield: React.FC<{ icon: LucideIcon; label: string; value: number; className: string }> = ({ icon: Icon, label, value, className }) => (
  <div className={`lab-inset p-2.5 text-center ${value > 0 ? '' : 'opacity-40'}`}>
    <Icon className={`w-4 h-4 mx-auto ${className}`} />
    <span className={`block font-mono font-bold text-base mt-1 ${className}`}>+{value}</span>
    <span className="block text-[10px] text-slate-500">{label}</span>
  </div>
);

const CostLine: React.FC<{ icon: LucideIcon; label: string; need: number; have: number; className: string }> = ({ icon: Icon, label, need, have, className }) => {
  const ok = have >= need;
  return (
    <div className={`lab-inset p-2.5 ${ok ? '' : 'border-rose-400/30'}`}>
      <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <Icon className={`w-3.5 h-3.5 ${className}`} />
        {label}
      </span>
      <span className={`block font-mono font-bold text-sm mt-1 ${ok ? 'text-white' : 'text-rose-300'}`}>
        {need} <span className="text-[10px] font-normal text-slate-500">/ {have}</span>
      </span>
    </div>
  );
};
