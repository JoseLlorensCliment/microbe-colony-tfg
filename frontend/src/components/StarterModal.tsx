import React, { useEffect, useState } from 'react';
import { Shield, Zap, Heart, Activity, Sparkles, CheckCircle2, Swords } from 'lucide-react';
import { sfx } from '../services/sfx';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { Notice, TypeBadge } from './ui';
import { typeMeta, TYPE_META } from '../theme';

export interface StarterOption {
  id: string;
  name: string;
  rarity: string;
  diseaseType: 'VIRAL' | 'BACTERIAL' | 'FUNGAL';
  description: string;
  baseAttack: number;
  baseDefense: number;
  baseSpeed: number;
  maxHp: number;
}

interface StarterModalProps {
  onStarterSelected: (updatedUser: any) => void;
}

export const StarterModal: React.FC<StarterModalProps> = ({ onStarterSelected }) => {
  const [options, setOptions] = useState<StarterOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        setLoading(true);
        const res = await api.get('/starter/options');
        setOptions(res.data);
        if (res.data.length > 0) setSelectedId(res.data[0].id);
      } catch (err: any) {
        setError(err.response?.data?.error || 'Error al cargar los monstruos iniciales');
      } finally {
        setLoading(false);
      }
    };
    fetchOptions();
  }, []);

  const handleConfirmSelect = async () => {
    if (!selectedId) return;
    try {
      setSubmitting(true);
      setError(null);
      const res = await api.post('/starter/select', { characterId: selectedId });
      sfx('legendary');
      onStarterSelected(res.data.user);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al seleccionar tu monstruo inicial');
      setSubmitting(false);
    }
  };

  const selected = options.find((o) => o.id === selectedId);

  return (
    <div className="fixed inset-0 z-50 bg-[#03080a]/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="lab-panel max-w-5xl w-full p-6 md:p-8 flex flex-col gap-6 animate-popIn my-auto">
        <div className="text-center space-y-2">
          <span className="lab-eyebrow inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Protocolo de incubación inicial
          </span>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-white">Elige tu primera cepa</h2>
          <p className="text-slate-400 text-sm max-w-xl mx-auto">
            Tres muestras equilibradas, una de cada tipo de patógeno. Cada una tiene ventaja sobre otra en el ciclo de afinidad.
          </p>
        </div>

        {error && <Notice kind="error">{error}</Notice>}

        {loading ? (
          <div className="flex justify-center items-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-bio-500/20 border-t-bio-400" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {options.map((option) => {
              const meta = typeMeta(option.diseaseType);
              const isSelected = selectedId === option.id;
              return (
                <button
                  key={option.id}
                  onClick={() => setSelectedId(option.id)}
                  className={`relative text-left rounded-2xl border p-5 transition-all duration-300 flex flex-col gap-4 overflow-hidden ${
                    isSelected ? 'scale-[1.02] bg-[#0f1d21]' : 'bg-[#081114]/80 border-white/[0.07] hover:border-white/15 opacity-80 hover:opacity-100'
                  }`}
                  style={
                    isSelected
                      ? { borderColor: `${meta.hex}aa`, boxShadow: `0 0 0 1px ${meta.hex}55, 0 20px 50px -20px ${meta.hex}aa` }
                      : undefined
                  }
                >
                  <div
                    className="absolute inset-x-0 top-0 h-40 pointer-events-none"
                    style={{ background: `radial-gradient(ellipse at 50% 0%, ${meta.hex}${isSelected ? '33' : '14'}, transparent 70%)` }}
                  />
                  {isSelected && <CheckCircle2 className="absolute top-3 right-3 w-5 h-5" style={{ color: meta.hex }} />}

                  <div className="relative flex justify-center pt-1">
                    <MonsterAvatar seed={option.name} diseaseType={option.diseaseType} rarity={option.rarity} size="lg" showBadge={false} />
                  </div>

                  <div className="relative">
                    <TypeBadge type={option.diseaseType} />
                    <h3 className="font-display text-xl font-bold text-white mt-2">{option.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[2.5em]">{option.description}</p>
                  </div>

                  <div className="relative grid grid-cols-4 gap-1.5 text-center">
                    <Stat icon={Heart} label="HP" value={option.maxHp} className="text-bio-300" />
                    <Stat icon={Zap} label="ATQ" value={option.baseAttack} className="text-rose-300" />
                    <Stat icon={Shield} label="DEF" value={option.baseDefense} className="text-cyan-300" />
                    <Stat icon={Activity} label="VEL" value={option.baseSpeed} className="text-amber-300" />
                  </div>

                  <div className="relative flex items-center gap-2 text-[11px] text-slate-300 pt-3 border-t border-white/[0.06]">
                    <Swords className="w-3.5 h-3.5" style={{ color: meta.hex }} />
                    Fuerte contra cepas <strong className={TYPE_META[meta.beats].text}>{TYPE_META[meta.beats].label.toLowerCase()}s</strong>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-500">
            {selected ? (
              <>
                Has elegido <span className="text-white font-semibold">{selected.name}</span>. Podrás conseguir más cepas en la Incubadora.
              </>
            ) : (
              'Selecciona una muestra para continuar.'
            )}
          </p>
          <button onClick={handleConfirmSelect} disabled={!selectedId || submitting || loading} className="btn btn-bio w-full md:w-auto px-7 py-3 text-sm">
            <Sparkles className="w-4 h-4" />
            {submitting ? 'Incubando…' : 'Confirmar e iniciar colonia'}
          </button>
        </div>
      </div>
    </div>
  );
};

const Stat: React.FC<{ icon: React.ElementType; label: string; value: number; className: string }> = ({ icon: Icon, label, value, className }) => (
  <div className="lab-inset py-2">
    <Icon className={`w-3.5 h-3.5 mx-auto ${className}`} />
    <span className="block font-mono font-bold text-sm text-white mt-0.5">{value}</span>
    <span className="block text-[9px] text-slate-500 font-bold">{label}</span>
  </div>
);
