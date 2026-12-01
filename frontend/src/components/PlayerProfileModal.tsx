import React, { useEffect, useState } from 'react';
import { CalendarCheck, Crown, Dna, Globe2, Map, Star, Trophy, X, LucideIcon } from 'lucide-react';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { Modal, RarityBadge, TypeBadge } from './ui';
import { TYPE_META, DiseaseType } from '../theme';

interface Ranking {
  position: number;
  value: number;
}

interface Profile {
  username: string;
  memberSince: string;
  dailyStreak: number;
  stats: {
    provinces: number;
    totalProvinces: number;
    continents: number;
    totalContinents: number;
    collection: number;
    catalogSize: number;
    legendaries: number;
    totalStars: number;
    totalLevels: number;
    favoriteType: DiseaseType | null;
  };
  topUnits: { name: string; rarity: string; diseaseType: DiseaseType; level: number; stars: number; seed: string }[];
  rankings: Record<'infection' | 'collection' | 'power', Ranking | null>;
}

const RANK_LABELS: { key: keyof Profile['rankings']; label: string }[] = [
  { key: 'infection', label: 'Infección' },
  { key: 'collection', label: 'Colección' },
  { key: 'power', label: 'Poder' }
];

const StatTile: React.FC<{ icon: LucideIcon; label: string; value: React.ReactNode; className: string }> = ({ icon: Icon, label, value, className }) => (
  <div className="lab-inset p-3">
    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
      <Icon className={`w-3.5 h-3.5 ${className}`} /> {label}
    </span>
    <span className="block font-mono font-bold text-lg text-white mt-1">{value}</span>
  </div>
);

interface Props {
  username: string;
  isMe: boolean;
  onClose: () => void;
}

/** Perfil público de un jugador: progreso, colección y posición en las clasificaciones */
export function PlayerProfileModal({ username, isMe, onClose }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProfile(null);
    setError(null);
    api
      .get(`/players/${encodeURIComponent(username)}`)
      .then((res) => setProfile(res.data.data))
      .catch((err) => setError(err.response?.data?.error || 'No se pudo cargar el perfil'));
  }, [username]);

  const fav = profile?.stats.favoriteType ? TYPE_META[profile.stats.favoriteType] : null;

  return (
    <Modal onClose={onClose} className="max-w-xl max-h-[90vh]">
      <div className="p-5 flex items-center gap-3 border-b border-white/[0.06]">
        <div
          className="flex items-center justify-center w-12 h-12 rounded-xl border font-display text-xl font-bold uppercase shrink-0"
          style={fav ? { borderColor: `${fav.hex}66`, background: `${fav.hex}1f`, color: fav.hex } : undefined}
        >
          {username.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <span className="lab-eyebrow">{isMe ? 'Tu perfil' : 'Perfil de jugador'}</span>
          <h3 className="font-display text-xl font-bold text-white truncate">{username}</h3>
          {profile && (
            <span className="text-[11px] text-slate-500">
              En el laboratorio desde {new Date(profile.memberSince).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          )}
        </div>
        <button onClick={onClose} aria-label="Cerrar" className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-5 overflow-y-auto">
        {error && <p className="text-sm text-rose-300 text-center py-6">{error}</p>}
        {!profile && !error && (
          <div className="flex justify-center py-10">
            <Dna className="w-7 h-7 text-bio-400 animate-spin" />
          </div>
        )}

        {profile && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {RANK_LABELS.map(({ key, label }) => {
                const r = profile.rankings[key];
                const podium = r && r.position <= 3;
                return (
                  <div key={key} className={`lab-inset p-3 text-center ${podium ? 'border-amber-400/40' : ''}`}>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
                    <span className={`flex items-center justify-center gap-1 font-display text-2xl font-bold ${podium ? 'text-amber-300' : 'text-white'}`}>
                      {podium && <Trophy className="w-4 h-4" />}#{r?.position ?? '–'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <StatTile icon={Map} label="Provincias" value={`${profile.stats.provinces}/${profile.stats.totalProvinces}`} className="text-bio-400" />
              <StatTile icon={Globe2} label="Continentes" value={`${profile.stats.continents}/${profile.stats.totalContinents}`} className="text-cyan-300" />
              <StatTile icon={Dna} label="Colección" value={`${profile.stats.collection}/${profile.stats.catalogSize}`} className="text-fuchsia-300" />
              <StatTile icon={Crown} label="Legendarios" value={profile.stats.legendaries} className="text-amber-300" />
              <StatTile icon={Star} label="Estrellas" value={profile.stats.totalStars} className="text-amber-300" />
              <StatTile icon={CalendarCheck} label="Racha diaria" value={`${profile.dailyStreak} d`} className="text-bio-300" />
            </div>

            {fav && (
              <p className="text-xs text-slate-400 flex items-center gap-2">
                Cepa favorita: <TypeBadge type={profile.stats.favoriteType!} />
              </p>
            )}

            <div>
              <span className="lab-eyebrow text-slate-500">Especímenes destacados</span>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {profile.topUnits.map((u) => (
                  <div key={u.seed + u.name} className="lab-inset p-2.5 flex flex-col items-center text-center gap-1">
                    <MonsterAvatar seed={u.seed} diseaseType={u.diseaseType} rarity={u.rarity} size="sm" />
                    <span className="text-xs font-semibold text-white truncate max-w-full">{u.name}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Nv. {u.level}
                      {u.stars > 0 && <span className="text-amber-300"> · {u.stars}★</span>}
                    </span>
                    <RarityBadge rarity={u.rarity} />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
