import React, { useState } from 'react';
import { UserCheck, UserPlus, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { MonsterAvatar } from './MonsterAvatar';
import { Notice } from './ui';

interface AuthModalProps {
  onLoginSuccess: (user: { id: string; username: string; coins: number }, token: string) => void;
}

export function AuthModal({ onLoginSuccess }: AuthModalProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = isRegistering ? '/auth/register' : '/auth/login';
      const response = await api.post(endpoint, { username, password });

      const { user, token } = response.data;
      localStorage.setItem('gacha_jwt_token', token);
      onLoginSuccess(user, token);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al procesar la solicitud de autenticación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#03080a]/90 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-4xl grid md:grid-cols-[1.1fr_1fr] lab-panel overflow-hidden animate-popIn">
        {/* Escaparate de especímenes */}
        <div className="relative hidden md:flex flex-col justify-between p-8 bg-[radial-gradient(ellipse_at_30%_20%,rgba(31,213,142,.16),transparent_60%),radial-gradient(ellipse_at_80%_90%,rgba(192,132,252,.14),transparent_55%)] border-r border-white/[0.06]">
          <div>
            <span className="lab-eyebrow">Expediente de acceso</span>
            <h2 className="font-display text-3xl font-bold text-white mt-1 leading-tight">
              Microbe <span className="text-bio-400">Colony</span>
            </h2>
            <p className="text-sm text-slate-400 mt-2 max-w-xs">
              Cultiva patógenos, gestiona tu colonia y enfréntate a cepas hostiles en los mundos celulares.
            </p>
          </div>
          <div className="relative h-56 my-6">
            <MonsterAvatar seed="acceso-fungico" diseaseType="FUNGAL" rarity="EPIC" size="md" showBadge={false} className="absolute left-0 top-10 animate-float" />
            <MonsterAvatar seed="acceso-viral-7" diseaseType="VIRAL" rarity="LEGENDARY" size="lg" showBadge={false} className="absolute left-1/2 -translate-x-1/2 top-0 z-10" />
            <MonsterAvatar seed="acceso-bact-2" diseaseType="BACTERIAL" rarity="RARE" size="md" showBadge={false} className="absolute right-0 top-14 animate-float [animation-delay:-1.5s]" />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
            <ShieldCheck className="w-4 h-4 text-bio-500" />
            Sesión protegida con JWT · contraseñas con bcrypt
          </div>
        </div>

        {/* Formulario */}
        <div className="p-7 md:p-9 space-y-6">
          <div>
            <span className="lab-eyebrow">{isRegistering ? 'Nuevo investigador' : 'Identificación'}</span>
            <h3 className="font-display text-2xl font-bold text-white mt-1">
              {isRegistering ? 'Crear cuenta de comandante' : 'Accede al laboratorio'}
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              {isRegistering
                ? 'Recibirás 1.000 monedas de bienvenida para empezar tu colonia.'
                : 'Introduce tus credenciales para continuar con tu colección.'}
            </p>
          </div>

          {error && <Notice kind="error">{error}</Notice>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-xs font-semibold text-slate-400 mb-1.5">Nombre de usuario</span>
              <input
                type="text"
                required
                autoComplete="username"
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. ComandanteTFG"
                className="lab-input"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-400 mb-1.5">Contraseña</span>
              <input
                type="password"
                required
                minLength={6}
                maxLength={72}
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="lab-input"
              />
            </label>

            <button type="submit" disabled={loading} className="btn btn-bio w-full py-3 text-sm">
              {isRegistering ? <UserPlus className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
              {loading ? 'Procesando…' : isRegistering ? 'Registrarme' : 'Iniciar sesión'}
            </button>
          </form>

          <div className="text-center pt-4 border-t border-white/[0.06]">
            <button
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError(null);
              }}
              className="text-xs text-bio-400 hover:text-bio-300 font-semibold"
            >
              {isRegistering ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate gratis'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
