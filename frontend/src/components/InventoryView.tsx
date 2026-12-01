import React, { useState, useEffect, useMemo } from 'react';
import { Lock, ArrowUpCircle, RefreshCw, Heart, Shield, Swords, Zap, MessageCircle, Sparkles, Dna, Activity, X, Package, Star } from 'lucide-react';
import { sfx } from '../services/sfx';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { MonsterChatModal } from './MonsterChatModal';
import { Bar, Modal, Notice, RarityBadge, SectionHeader, TypeBadge, hpColor } from './ui';
import { rarityMeta, TYPE_META, DiseaseType } from '../theme';

interface InventoryViewProps {
  userCoins: number;
  foodHeals: number;
  expBoosters: number;
  onUserUpdated: () => void;
}

type Filter = 'ALL' | DiseaseType;

export function InventoryView({ userCoins, foodHeals, expBoosters, onUserUpdated }: InventoryViewProps) {
  const [units, setUnits] = useState<any[]>([]);
  const [userItems, setUserItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');

  const [chatUnit, setChatUnit] = useState<any | null>(null);
  const [equipTargetUnit, setEquipTargetUnit] = useState<any | null>(null);

  const fetchInventory = async () => {
    try {
      setError(null);
      const [invRes, itemsRes] = await Promise.all([api.get('/inventory'), api.get('/items/my')]);
      const invData = invRes.data.data || invRes.data;
      setUnits(Array.isArray(invData) ? invData : []);
      setUserItems(itemsRes.data.data || []);
    } catch (err: any) {
      setError('Error al cargar el inventario');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const runAction = async (unitId: string, fn: () => Promise<string>, fallback: string) => {
    try {
      setActionLoadingId(unitId);
      setSuccessMsg(await fn());
      onUserUpdated();
      await fetchInventory();
    } catch (err: any) {
      setError(err.response?.data?.error || fallback);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleUpgrade = (unitId: string, currentLevel: number) => {
    if (userCoins < currentLevel * 150) return;
    runAction(
      unitId,
      async () => {
        const response = await api.post(`/inventory/${unitId}/upgrade`);
        sfx('levelup');
        return `¡Espécimen mutado a nivel ${response.data.data.newLevel}!`;
      },
      'Error al subir de nivel'
    );
  };

  const handleHeal = (unitId: string) => {
    if (foodHeals <= 0) return;
    runAction(
      unitId,
      async () => {
        await api.post(`/inventory/${unitId}/heal`);
        sfx('heal');
        return '¡Espécimen regenerado por completo!';
      },
      'Error al curar monstruo'
    );
  };

  const handleBoostExp = (unitId: string) => {
    if (expBoosters <= 0) return;
    runAction(
      unitId,
      async () => {
        await api.post(`/inventory/${unitId}/boost-exp`);
        sfx('rare');
        return 'Potenciador x2 de experiencia activado para la próxima misión.';
      },
      'Error al aplicar potenciador'
    );
  };

  const handleAscend = (unit: any) => {
    runAction(
      unit.id,
      async () => {
        const response = await api.post(`/inventory/${unit.id}/ascend`);
        sfx('levelup');
        const stars = response.data.data.stars;
        return `¡${unit.name} asciende a ${stars}★! Desbloqueado: ${unit.ascension.nextBonus}.`;
      },
      'Error al ascender'
    );
  };

  const handleEquipItem = async (userItemId: string, unitId: string) => {
    try {
      await api.post('/items/equip', { userItemId, unitId });
      sfx('equip');
      setSuccessMsg('¡Objeto equipado!');
      setEquipTargetUnit(null);
      await fetchInventory();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al equipar objeto');
    }
  };

  const handleUnequipItem = async (userItemId: string) => {
    try {
      await api.post('/items/unequip', { userItemId });
      sfx('back');
      setSuccessMsg('Objeto desequipado.');
      await fetchInventory();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al desequipar');
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: units.length, VIRAL: 0, BACTERIAL: 0, FUNGAL: 0 };
    units.forEach((u) => (c[u.diseaseType] = (c[u.diseaseType] ?? 0) + 1));
    return c;
  }, [units]);

  const visible = useMemo(
    () =>
      units
        .filter((u) => filter === 'ALL' || u.diseaseType === filter)
        .sort((a, b) => rarityMeta(b.rarity).tier - rarityMeta(a.rarity).tier || b.level - a.level),
    [units, filter]
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
        <Dna className="w-8 h-8 text-bio-400 animate-spin" />
        <span className="text-sm">Catalogando especímenes…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow={`Colección · ${units.length} especímenes`}
        title="Especímenes Patógenos"
        description="Cada criatura se genera a partir de su semilla genética. Cúralas, potencia su experiencia, equípalas y habla con ellas."
        icon={<Dna className="w-5 h-5" />}
        right={
          <button onClick={fetchInventory} className="btn btn-ghost">
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
        }
      />

      {/* Filtros por tipo */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'VIRAL', 'BACTERIAL', 'FUNGAL'] as Filter[]).map((f) => {
          const active = filter === f;
          const meta = f === 'ALL' ? null : TYPE_META[f];
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active ? 'bg-white/[0.06] text-white' : 'border-white/[0.08] text-slate-400 hover:text-white'
              }`}
              style={active ? { borderColor: meta ? `${meta.hex}88` : 'rgba(76,236,170,.5)' } : undefined}
            >
              {meta && <span className="w-2 h-2 rounded-full" style={{ background: meta.hex, boxShadow: `0 0 6px ${meta.hex}` }} />}
              {meta ? meta.label : 'Todos'}
              <span className="font-mono text-[10px] text-slate-500">{counts[f] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}
      {successMsg && <Notice kind="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Notice>}

      {visible.length === 0 ? (
        <div className="lab-panel p-12 text-center text-slate-400 text-sm">
          {units.length === 0
            ? 'Aún no tienes especímenes. Incuba sobres en la Incubadora o supera mundos.'
            : 'No hay especímenes de este tipo en tu colección.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visible.map((unit) => {
            const upgradeCost = unit.level * 150;
            const canAffordUpgrade = userCoins >= upgradeCost;
            const hpPct = Math.max(0, Math.min(100, Math.round((unit.currentHp / unit.maxHp) * 100)));
            const expNeeded = unit.expNeededNext || unit.level * 60;
            const expPct = Math.max(0, Math.min(100, Math.round((unit.experience / expNeeded) * 100)));
            const rm = rarityMeta(unit.rarity);
            const isBoosted = unit.expMultiplierNextMission > 1.0;
            const needsHeal = unit.currentHp < unit.maxHp;
            const busy = actionLoadingId === unit.id;

            return (
              <div
                key={unit.id}
                className="lab-panel lab-panel--plain lab-hover p-4 flex flex-col gap-4"
                style={{ borderColor: `${rm.hex}${rm.tier >= 1 ? '55' : '22'}` }}
              >
                {/* Cabecera */}
                <div className="flex gap-4">
                  <MonsterAvatar seed={unit.seed || unit.id} diseaseType={unit.diseaseType} rarity={unit.rarity} size="md" />
                  <div className="min-w-0 flex-1 flex flex-col">
                    <div className="flex flex-wrap gap-1.5">
                      <RarityBadge rarity={unit.rarity} />
                      <TypeBadge type={unit.diseaseType} />
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-1.5 leading-tight truncate">{unit.name}</h3>
                    <span className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                      Nivel {unit.level}
                      {unit.ascension && <StarRow stars={unit.ascension.stars} max={unit.ascension.maxStars} />}
                    </span>
                    <div className="mt-auto pt-2 flex flex-wrap gap-1.5">
                      {unit.isBusy ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-400/30 text-[10px] font-bold">
                          <Lock className="w-3 h-3" /> En misión
                        </span>
                      ) : unit.currentHp <= 0 ? (
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-400/30 text-[10px] font-bold">Debilitado</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-bio-500/10 text-bio-300 border border-bio-400/30 text-[10px] font-bold">Disponible</span>
                      )}
                      {isBoosted && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-yellow-400/10 text-yellow-300 border border-yellow-400/30 text-[10px] font-bold">
                          <Zap className="w-3 h-3" /> XP x2
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Barras */}
                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="flex items-center gap-1 text-slate-400"><Heart className="w-3 h-3 text-bio-400" /> Integridad celular</span>
                      <span className={`font-mono font-bold ${hpPct < 30 ? 'text-rose-300' : 'text-slate-200'}`}>
                        {unit.currentHp}/{unit.maxHp}
                      </span>
                    </div>
                    <Bar value={hpPct} color={hpColor(hpPct)} />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="flex items-center gap-1 text-slate-400"><Sparkles className="w-3 h-3 text-fuchsia-300" /> Experiencia</span>
                      <span className="font-mono text-slate-300">
                        {unit.experience}/{expNeeded}
                      </span>
                    </div>
                    <Bar value={expPct} color="linear-gradient(90deg,#a855f7,#f0abfc)" />
                  </div>
                </div>

                {/* Estadísticas */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <StatCell icon={Swords} label="ATQ" value={unit.stats.attack} bonus={unit.stats.bonusAttack} className="text-rose-300" />
                  <StatCell icon={Shield} label="DEF" value={unit.stats.defense} bonus={unit.stats.bonusDefense} className="text-cyan-300" />
                  <StatCell icon={Activity} label="VEL" value={unit.stats.speed} className="text-amber-300" />
                </div>

                {/* Ascensión con duplicados */}
                {unit.ascension && (
                  <AscensionPanel
                    ascension={unit.ascension}
                    userCoins={userCoins}
                    disabled={busy || unit.isBusy}
                    onAscend={() => handleAscend(unit)}
                  />
                )}

                {/* Equipamiento */}
                <div className="lab-inset p-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-bio-400" /> Equipamiento
                    </span>
                    <button onClick={() => setEquipTargetUnit(unit)} className="text-bio-400 hover:text-bio-300 font-semibold">
                      Gestionar
                    </button>
                  </div>
                  {unit.equippedItems && unit.equippedItems.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {unit.equippedItems.map((eq: any) => (
                        <span key={eq.id} className="inline-flex items-center gap-1 bg-white/[0.04] pl-2 pr-1 py-0.5 rounded-md border border-white/[0.08] text-[11px] text-white">
                          {eq.name}
                          <button onClick={() => handleUnequipItem(eq.id)} className="p-0.5 text-slate-500 hover:text-rose-300" title="Desequipar">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1">Sin equipo asignado.</p>
                  )}
                </div>

                {/* Acciones */}
                <div className="mt-auto space-y-2">
                  <button onClick={() => setChatUnit(unit)} className="btn btn-ghost w-full text-bio-200">
                    <MessageCircle className="w-4 h-4 text-bio-400" />
                    Hablar con {unit.name}
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleHeal(unit.id)}
                      disabled={!needsHeal || foodHeals <= 0 || busy || unit.isBusy}
                      className="btn btn-tint px-2 text-bio-300"
                      title="Curar por completo (gasta 1 curación)"
                    >
                      <Heart className="w-3.5 h-3.5" /> {foodHeals}
                    </button>
                    <button
                      onClick={() => handleBoostExp(unit.id)}
                      disabled={isBoosted || expBoosters <= 0 || busy || unit.isBusy}
                      className="btn btn-tint px-2 text-yellow-300"
                      title="Duplica la experiencia de la próxima misión"
                    >
                      <Zap className="w-3.5 h-3.5" /> {isBoosted ? 'x2' : expBoosters}
                    </button>
                    <button
                      onClick={() => handleUpgrade(unit.id, unit.level)}
                      disabled={!canAffordUpgrade || busy || unit.isBusy}
                      className="btn btn-tint px-2 text-amber-300"
                      title={`Subir de nivel por ${upgradeCost} monedas`}
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" /> {upgradeCost}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MonsterChatModal isOpen={!!chatUnit} onClose={() => setChatUnit(null)} unit={chatUnit} />

      {equipTargetUnit && (
        <Modal onClose={() => setEquipTargetUnit(null)} className="max-w-md">
          <div className="p-5 flex items-center gap-3 border-b border-white/[0.06]">
            <MonsterAvatar seed={equipTargetUnit.seed || equipTargetUnit.id} diseaseType={equipTargetUnit.diseaseType} rarity={equipTargetUnit.rarity} size="sm" />
            <div className="flex-1 min-w-0">
              <span className="lab-eyebrow">Equipamiento</span>
              <h3 className="font-display text-lg font-bold text-white truncate">{equipTargetUnit.name}</h3>
            </div>
            <button onClick={() => setEquipTargetUnit(null)} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
            {userItems.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No tienes armas ni armaduras. Consíguelas en Suministros → Armería.</p>
            ) : (
              userItems.map((ui) => {
                const isEquippedHere = ui.equippedToUnitId === equipTargetUnit.id;
                const isWeapon = ui.item.type === 'WEAPON';
                return (
                  <div key={ui.id} className="lab-inset p-3 flex items-center gap-3">
                    <span className={`p-2 rounded-lg border ${isWeapon ? 'text-rose-300 border-rose-400/30 bg-rose-500/10' : 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10'}`}>
                      {isWeapon ? <Swords className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-white truncate">{ui.item.name}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {isWeapon ? `+${ui.item.bonusAttack} ATQ` : `+${ui.item.bonusDefense} DEF`}
                      </span>
                    </div>
                    {isEquippedHere ? (
                      <span className="text-[10px] text-bio-300 font-bold px-2 py-1 rounded-md bg-bio-500/10 border border-bio-400/30">Equipado</span>
                    ) : (
                      <button onClick={() => handleEquipItem(ui.id, equipTargetUnit.id)} className="btn btn-bio px-3 py-1.5">
                        Equipar
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

const StarRow: React.FC<{ stars: number; max: number }> = ({ stars, max }) => (
  <span className="inline-flex gap-px" aria-label={`${stars} de ${max} estrellas de ascensión`} title={`Ascensión ${stars}/${max}`}>
    {Array.from({ length: max }, (_, i) => (
      <Star key={i} className={`w-3 h-3 ${i < stars ? 'text-amber-300 fill-amber-300' : 'text-slate-600'}`} />
    ))}
  </span>
);

interface AscensionInfo {
  stars: number;
  maxStars: number;
  fragments: number;
  nextCost: { fragments: number; coins: number } | null;
  nextBonus: string | null;
  unlocked: string[];
}

const AscensionPanel: React.FC<{ ascension: AscensionInfo; userCoins: number; disabled: boolean; onAscend: () => void }> = ({
  ascension,
  userCoins,
  disabled,
  onAscend
}) => {
  const cost = ascension.nextCost;
  const maxed = !cost;
  const enoughFragments = !!cost && ascension.fragments >= cost.fragments;
  const enoughCoins = !!cost && userCoins >= cost.coins;
  const fragPct = cost ? Math.min(100, Math.round((ascension.fragments / cost.fragments) * 100)) : 100;

  return (
    <div className="lab-inset p-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-300 flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 text-amber-300" /> Ascensión
        </span>
        <span className="font-mono text-slate-400" title="Duplicados obtenidos en la Incubadora">
          {maxed ? 'Máxima' : `${ascension.fragments}/${cost!.fragments} fragmentos`}
        </span>
      </div>
      {maxed ? (
        <p className="text-[11px] text-amber-200/80">Ascensión completa. Los nuevos duplicados se convierten en gemas.</p>
      ) : (
        <>
          <Bar value={fragPct} color="linear-gradient(90deg,#f59e0b,#fde68a)" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 leading-tight">
              <span className="text-amber-200 font-semibold">{ascension.stars + 1}★:</span> {ascension.nextBonus}
            </span>
            <button
              onClick={onAscend}
              disabled={disabled || !enoughFragments || !enoughCoins}
              className="btn btn-tint px-2.5 py-1 text-amber-300 shrink-0"
              title={
                !enoughFragments
                  ? 'Consigue más duplicados de este espécimen en la Incubadora'
                  : !enoughCoins
                    ? `Necesitas ${cost!.coins} monedas`
                    : `Ascender por ${cost!.fragments} fragmentos y ${cost!.coins} monedas`
              }
            >
              <Star className="w-3.5 h-3.5" /> {cost!.coins}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const StatCell: React.FC<{ icon: React.ElementType; label: string; value: number; bonus?: number; className: string }> = ({
  icon: Icon,
  label,
  value,
  bonus,
  className
}) => (
  <div className="lab-inset py-2">
    <span className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-500">
      <Icon className={`w-3 h-3 ${className}`} /> {label}
    </span>
    <span className="block font-mono font-bold text-base text-white">
      {value}
      {bonus ? <span className="text-[10px] text-bio-300 ml-0.5">+{bonus}</span> : null}
    </span>
  </div>
);
