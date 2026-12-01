import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getVolume, isMuted, onSfxSettings, setMuted, setVolume, sfx } from '../services/sfx';

/** Botón de silencio + volumen de los efectos de sonido */
export const SoundToggle: React.FC = () => {
  const [, force] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const off = onSfxSettings(() => force((n) => n + 1));
    return () => {
      off();
    };
  }, []);
  const muted = isMuted();
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        data-sfx="none"
        onClick={() => {
          setMuted(!muted);
          if (muted) setTimeout(() => sfx('select'), 0);
        }}
        onMouseEnter={() => setOpen(true)}
        title={muted ? 'Activar sonido' : 'Silenciar'}
        aria-label={muted ? 'Activar sonido' : 'Silenciar'}
        className={`p-2 rounded-lg transition ${muted ? 'text-slate-500 hover:text-slate-200' : 'text-bio-300 hover:bg-bio-500/10'} hover:bg-white/5`}
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>
      {open && !muted && (
        <div className="absolute right-0 top-full z-50 pt-1">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#081114] px-3 py-2 shadow-xl">
            <span className="text-[10px] font-mono text-slate-400">VOL</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(getVolume() * 100)}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
              onPointerUp={() => sfx('coin')}
              data-sfx="none"
              className="w-24 accent-emerald-400"
              aria-label="Volumen de los efectos"
            />
          </div>
        </div>
      )}
    </div>
  );
};
