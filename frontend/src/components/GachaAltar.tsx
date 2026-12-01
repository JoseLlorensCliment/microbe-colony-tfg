import React, { useState } from 'react';
import { Gem, Coins, Gift, FlaskConical, Dna, Zap, Recycle, Swords, Shield, Activity } from 'lucide-react';
import { sfx } from '../services/sfx';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { Notice, RarityBadge, SectionHeader, TypeBadge, Bar } from './ui';
import { rarityMeta, typeMeta } from '../theme';

interface GachaAltarProps {
  userCoins: number;
  userGems: number;
  freePacks: number;
  pityCounter: number;
  onSummonComplete: () => void;
}

const SOFT_PITY = 45;
const HARD_PITY = 75;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GachaAltar({ userCoins, userGems, freePacks, pityCounter, onSummonComplete }: GachaAltarProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summonResult, setSummonResult] = useState<any>(null);

  const handleSummon = async (method: 'free_pack' | 'gems' | 'coins') => {
    setError(null);
    setLoading(true);
    setSummonResult(null);
    sfx('gacha');
    try {
      // Pequeña pausa dramática mientras "se secuencia" el ADN
      const [response] = await Promise.all([api.post('/gacha/summon', { preferredPayment: method }), wait(1400)]);
      setSummonResult(response.data.data);
      const r = response.data.data?.obtainedCharacter?.rarity;
      sfx(r === 'LEGENDARY' || r === 'EPIC' ? 'legendary' : r === 'RARE' ? 'rare' : 'confirm');
      onSummonComplete();
    } catch (err: any) {
      sfx('error');
      setError(err.response?.data?.error || 'Error al procesar invocación gacha');
    } finally {
      setLoading(false);
    }
  };

  const ch = summonResult?.obtainedCharacter;
  const rm = rarityMeta(ch?.rarity);
  // Rarezas altas brillan con su color; las comunes con el color de su tipo de patógeno
  const glowHex = ch ? (rm.tier >= 1 ? rm.hex : typeMeta(ch.diseaseType).hex) : '#1fd58e';

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow="Biorreactor de invocación"
        title="Incubadora de Cepas"
        description="Introduce un sobre en el biorreactor y secuencia un nuevo patógeno para tu colección."
        icon={<FlaskConical className="w-5 h-5" />}
      />

      {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5">
        {/* Cámara de incubación */}
        <div className="lab-panel p-6 md:p-8 flex flex-col items-center overflow-hidden">
          <div className="relative w-full max-w-sm aspect-[4/5] flex items-center justify-center">
            {/* Halo */}
            <div
              className="absolute inset-0 rounded-full blur-3xl transition-colors duration-700"
              style={{ background: `radial-gradient(circle, ${glowHex}40 0%, transparent 65%)` }}
            />
            {/* Tubo de cristal */}
            <div
              className={`relative w-64 h-[340px] rounded-[48%/22%] border-2 overflow-hidden ${loading ? 'animate-[mx-hit_.35s_ease-in-out_infinite]' : ''}`}
              style={{
                borderColor: `${glowHex}88`,
                background: `linear-gradient(180deg, rgba(8,17,20,.6) 0%, ${glowHex}1f 55%, ${glowHex}40 100%)`,
                boxShadow: `inset 0 0 40px ${glowHex}33, 0 0 50px -10px ${glowHex}88`
              }}
            >
              {/* Reflejo */}
              <div className="absolute left-5 top-6 bottom-10 w-3 rounded-full bg-white/10 blur-[1px]" />
              {/* Líquido */}
              <div
                className="absolute inset-x-0 bottom-0 transition-all duration-700"
                style={{ height: loading ? '88%' : ch ? '42%' : '30%', background: `linear-gradient(180deg, ${glowHex}55, ${glowHex}22)` }}
              />
              {/* Burbujas */}
              {Array.from({ length: 10 }, (_, i) => (
                <span
                  key={i}
                  className="absolute bottom-2 rounded-full border border-white/30 bg-white/10 mx-float"
                  style={{
                    left: `${10 + ((i * 37) % 80)}%`,
                    width: 6 + (i % 3) * 4,
                    height: 6 + (i % 3) * 4,
                    animationDuration: `${loading ? 1.2 : 3 + (i % 4)}s`,
                    animationDelay: `-${i * 0.4}s`
                  }}
                />
              ))}
              <div className="absolute inset-0 flex items-center justify-center">
                {loading ? (
                  <div className="flex flex-col items-center gap-3 text-center">
                    <Dna className="w-12 h-12 text-bio-300 animate-spin" style={{ animationDuration: '1.4s' }} />
                    <span className="font-mono text-[11px] tracking-[0.2em] text-bio-200 uppercase">Secuenciando ADN…</span>
                  </div>
                ) : ch ? (
                  <div key={summonResult.seed || ch.id} className="animate-popIn">
                    <MonsterAvatar seed={summonResult.seed || ch.id} diseaseType={ch.diseaseType} rarity={ch.rarity} size="lg" actionState="victory" frameless />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center px-6 opacity-70">
                    <FlaskConical className="w-12 h-12 text-bio-400/70 animate-float" />
                    <span className="text-xs text-slate-400">Cámara de incubación vacía</span>
                  </div>
                )}
              </div>
            </div>
            {/* Base del biorreactor */}
            <div className="absolute bottom-0 w-72 h-10 rounded-[50%] bg-gradient-to-b from-[#1f2f34] to-[#081114] border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,.6)]" />
          </div>

          {/* Resultado */}
          {ch && !loading && (
            <div className="w-full max-w-md text-center space-y-3 mt-4 animate-fadeIn">
              <div className="flex justify-center gap-2">
                <RarityBadge rarity={ch.rarity} />
                <TypeBadge type={ch.diseaseType} />
              </div>
              <h3 className="font-display text-3xl font-bold" style={{ color: rm.tier >= 2 ? rm.hex : '#fff' }}>
                {ch.name}
              </h3>
              <p className="text-sm text-slate-400">{ch.description}</p>
              <div className="flex justify-center gap-2 font-mono text-xs">
                <span className="lab-inset px-3 py-1.5 flex items-center gap-1.5"><Swords className="w-3.5 h-3.5 text-rose-300" />{ch.baseAttack}</span>
                <span className="lab-inset px-3 py-1.5 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-cyan-300" />{ch.baseDefense}</span>
                <span className="lab-inset px-3 py-1.5 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-amber-300" />{ch.baseSpeed}</span>
              </div>
              {summonResult.isDuplicate && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 text-amber-300 border border-amber-400/30 text-xs rounded-full">
                  <Recycle className="w-3.5 h-3.5" />
                  {summonResult.duplicateReward?.type === 'gems'
                    ? `Cepa duplicada (ascensión máxima): +${summonResult.duplicateReward.amount} gemas y +60 EXP`
                    : `Cepa duplicada: +1 fragmento de ascensión (${summonResult.currentDuplicatesCount} acumulados) y +60 EXP`}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Panel de control */}
        <div className="space-y-5">
          <div className="lab-panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="lab-eyebrow flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> Garantía legendaria
              </span>
              <span className="font-mono text-xs font-bold text-amber-300">
                {pityCounter} / {HARD_PITY}
              </span>
            </div>
            <div className="relative">
              <Bar value={(pityCounter / HARD_PITY) * 100} color="linear-gradient(90deg,#1fd58e,#d946ef,#fbbf24)" className="h-3" />
              <span className="absolute top-[-3px] h-[18px] w-0.5 bg-amber-300/80" style={{ left: `${(SOFT_PITY / HARD_PITY) * 100}%` }} title="Inicio del soft pity" />
            </div>
            <p className="text-xs text-slate-400">
              {pityCounter >= SOFT_PITY
                ? 'Soft pity activo: la probabilidad de legendario está aumentada.'
                : `Faltan ${SOFT_PITY - pityCounter} invocaciones para activar el soft pity.`}
            </p>
          </div>

          <div className="lab-panel p-5 space-y-3">
            <span className="lab-eyebrow">Introducir sobre</span>
            {freePacks > 0 && (
              <button onClick={() => handleSummon('free_pack')} disabled={loading} className="btn btn-gold w-full py-3.5 text-sm animate-glow">
                <Gift className="w-5 h-5" />
                Abrir sobre gratis de mundo ({freePacks})
              </button>
            )}
            <button onClick={() => handleSummon('gems')} disabled={loading || userGems < 50} className="btn btn-bio w-full py-3.5 text-sm justify-between">
              <span className="flex items-center gap-2"><Gem className="w-4 h-4" /> Sobre de cepa</span>
              <span className="font-mono">50 gemas</span>
            </button>
            <button onClick={() => handleSummon('coins')} disabled={loading || userCoins < 250} className="btn btn-ghost w-full py-3.5 text-sm justify-between">
              <span className="flex items-center gap-2 text-amber-300"><Coins className="w-4 h-4" /> Sobre de cepa</span>
              <span className="font-mono text-amber-300">250 monedas</span>
            </button>
            <p className="text-[11px] text-slate-500 pt-1">
              Saldo: <span className="text-cyan-300 font-mono font-bold">{userGems}</span> gemas ·{' '}
              <span className="text-amber-300 font-mono font-bold">{userCoins}</span> monedas
            </p>
          </div>

          <div className="lab-panel lab-panel--plain p-5">
            <span className="lab-eyebrow">Rarezas posibles</span>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {(['COMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const).map((r) => (
                <div key={r} className="lab-inset flex items-center gap-2 p-2">
                  <MonsterAvatar seed={`rareza-${r}`} diseaseType={r === 'COMMON' ? 'BACTERIAL' : r === 'RARE' ? 'VIRAL' : r === 'EPIC' ? 'FUNGAL' : 'VIRAL'} rarity={r} size="sm" />
                  <RarityBadge rarity={r} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
