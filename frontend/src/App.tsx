import React, { useState, useEffect } from 'react';
import { Coins, Gem, Hammer, Heart, LogOut, Gift, Map, Microscope, Dna, FlaskConical, ShoppingBag, Zap, CalendarCheck, Trophy, LucideIcon } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { GachaAltar } from './components/GachaAltar';
import { InventoryView } from './components/InventoryView';
import { StoryWorldView } from './components/StoryWorldView';
import { CampView } from './components/CampView';
import { SoundToggle } from './components/SoundToggle';
import { StarterModal } from './components/StarterModal';
import { ShopView } from './components/ShopView';
import { AffinityCycle } from './components/ui';
import { DailyRewardModal, DailyStatus } from './components/DailyRewardModal';
import { OnboardingChecklist } from './components/OnboardingChecklist';
import { RankingView } from './components/RankingView';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { api } from './services/api';

export interface UserState {
  id: string;
  username: string;
  coins: number;
  gems: number;
  campResources: number;
  foodHeals: number;
  expBoosters: number;
  freePacks: number;
  hasStarterChosen: boolean;
  pityCounter: number;
}

type Tab = 'story' | 'camp' | 'inventory' | 'gacha' | 'shop' | 'ranking';

/** `short` es la etiqueta de la barra inferior en móvil, donde caben seis secciones */
const NAV: { id: Tab; label: string; short: string; hint: string; icon: LucideIcon }[] = [
  { id: 'story', label: 'Modo Historia', short: 'Historia', hint: 'Mundos y expediciones', icon: Map },
  { id: 'camp', label: 'Colonia', short: 'Colonia', hint: 'Base e instalaciones', icon: Microscope },
  { id: 'inventory', label: 'Especímenes', short: 'Colección', hint: 'Monstruos y chat IA', icon: Dna },
  { id: 'gacha', label: 'Incubadora', short: 'Incubar', hint: 'Sobres e invocación', icon: FlaskConical },
  { id: 'shop', label: 'Suministros', short: 'Tienda', hint: 'Tienda y armería', icon: ShoppingBag },
  { id: 'ranking', label: 'Clasificación', short: 'Ranking', hint: 'Ranking y perfiles', icon: Trophy }
];

/** Logotipo: microbio estilizado con espículas */
const Logo: React.FC = () => (
  <svg viewBox="0 0 64 64" className="w-10 h-10 drop-shadow-[0_0_12px_rgba(31,213,142,.55)]" aria-hidden="true">
    <defs>
      <radialGradient id="logo-g" cx="38%" cy="32%" r="72%">
        <stop offset="0" stopColor="#c9fde6" />
        <stop offset=".5" stopColor="#1fd58e" />
        <stop offset="1" stopColor="#0a4a35" />
      </radialGradient>
    </defs>
    <g className="animate-spin-slow" style={{ transformOrigin: '32px 32px', animationDuration: '30s' }} stroke="#0a4a35" strokeWidth="3" strokeLinecap="round">
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <g key={i}>
            <line x1={32 + Math.cos(a) * 18} y1={32 + Math.sin(a) * 18} x2={32 + Math.cos(a) * 27} y2={32 + Math.sin(a) * 27} />
            <circle cx={32 + Math.cos(a) * 28} cy={32 + Math.sin(a) * 28} r="3.2" fill="#86f7c5" strokeWidth="2" />
          </g>
        );
      })}
    </g>
    <circle cx="32" cy="32" r="19" fill="url(#logo-g)" stroke="#0a4a35" strokeWidth="3" />
    <circle cx="26" cy="30" r="4.5" fill="#fff" />
    <circle cx="38" cy="30" r="4.5" fill="#fff" />
    <circle cx="27" cy="31" r="2.3" fill="#04281c" />
    <circle cx="39" cy="31" r="2.3" fill="#04281c" />
    <path d="M26 39 q6 5 12 0" fill="none" stroke="#04281c" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

const Resource: React.FC<{ icon: LucideIcon; value: number; label: string; className: string }> = ({ icon: Icon, value, label, className }) => (
  <div className={`flex items-center gap-1.5 ${className}`} title={label}>
    <Icon className="w-4 h-4" />
    <span className="font-mono text-xs font-bold tabular-nums">{value.toLocaleString('es-ES')}</span>
  </div>
);

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('story');
  const [user, setUser] = useState<UserState | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [daily, setDaily] = useState<DailyStatus | null>(null);
  const [showDaily, setShowDaily] = useState(false);
  const [showMyProfile, setShowMyProfile] = useState(false);
  // Se incrementa tras cada acción del jugador para refrescar el progreso de "Primeros pasos"
  const [progressKey, setProgressKey] = useState(0);

  const fetchDaily = async (autoOpen: boolean) => {
    try {
      const res = await api.get('/daily');
      const status: DailyStatus = res.data.data;
      setDaily(status);
      if (autoOpen && status.canClaim) {
        // Solo se abre sola una vez por sesión del navegador
        let prompted = false;
        try {
          prompted = sessionStorage.getItem('daily_prompted') === '1';
          sessionStorage.setItem('daily_prompted', '1');
        } catch {
          /* sin almacenamiento: se abre igualmente */
        }
        if (!prompted) setShowDaily(true);
      }
    } catch {
      setDaily(null);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const res = await api.get('/auth/me');
      setUser({
        id: res.data.id,
        username: res.data.username,
        coins: res.data.coins,
        gems: res.data.gems,
        campResources: res.data.campResources,
        foodHeals: res.data.foodHeals,
        expBoosters: res.data.expBoosters,
        freePacks: res.data.freePacks ?? 0,
        hasStarterChosen: res.data.hasStarterChosen,
        pityCounter: res.data.pityCounter ?? 0
      });
      setProgressKey((k) => k + 1);
    } catch (error) {
      localStorage.removeItem('gacha_jwt_token');
      setUser(null);
      setShowAuthModal(true);
    }
  };

  useEffect(() => {
    if (user?.hasStarterChosen) fetchDaily(true);
  }, [user?.id, user?.hasStarterChosen]);

  useEffect(() => {
    setProgressKey((k) => k + 1);
  }, [activeTab]);

  useEffect(() => {
    const token = localStorage.getItem('gacha_jwt_token');
    if (!token) {
      setShowAuthModal(true);
    } else {
      fetchUserProfile();
    }
  }, []);

  const handleLoginSuccess = (userData: any, token: string) => {
    localStorage.setItem('gacha_jwt_token', token);
    setUser({
      id: userData.id,
      username: userData.username,
      coins: userData.coins ?? 1000,
      gems: userData.gems ?? 100,
      campResources: userData.campResources ?? 50,
      foodHeals: userData.foodHeals ?? 5,
      expBoosters: userData.expBoosters ?? 2,
      freePacks: userData.freePacks ?? 0,
      hasStarterChosen: userData.hasStarterChosen ?? false,
      pityCounter: userData.pityCounter ?? 0
    });
    setShowAuthModal(false);
  };

  const handleStarterSelected = (updatedUser: any) => {
    setUser((prev) => (prev ? { ...prev, ...updatedUser } : null));
  };

  const handleLogout = () => {
    localStorage.removeItem('gacha_jwt_token');
    setUser(null);
    setDaily(null);
    setShowDaily(false);
    setShowMyProfile(false);
    setShowAuthModal(true);
  };

  const current = NAV.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen text-slate-100 flex flex-col">
      {showAuthModal && <AuthModal onLoginSuccess={handleLoginSuccess} />}
      {user && !user.hasStarterChosen && <StarterModal onStarterSelected={handleStarterSelected} />}
      {user && showMyProfile && user.hasStarterChosen && (
        <PlayerProfileModal username={user.username} isMe onClose={() => setShowMyProfile(false)} />
      )}
      {user && daily && showDaily && (
        <DailyRewardModal
          status={daily}
          onClose={() => setShowDaily(false)}
          onClaimed={(status) => {
            setDaily(status);
            fetchUserProfile();
          }}
        />
      )}

      {/* Cabecera */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060d10]/80 backdrop-blur-xl">
        <div className="px-4 md:px-6 py-3 flex items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <Logo />
            <div className="min-w-0 hidden min-[420px]:block">
              <h1 className="font-display text-lg md:text-xl font-bold leading-none text-white">
                Microbe <span className="text-bio-400">Colony</span>
              </h1>
              <span className="hidden sm:block mt-1 font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">
                Laboratorio de contención · Nivel BSL-4
              </span>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-1 sm:gap-2 md:gap-3">
              <div className="hidden lg:flex items-center gap-3.5 rounded-xl border border-white/[0.08] bg-[#081114]/80 px-3.5 py-2">
                <Resource icon={Coins} value={user.coins} label="Monedas" className="text-amber-300" />
                <span className="h-4 w-px bg-white/10" />
                <Resource icon={Gem} value={user.gems} label="Gemas para sobres" className="text-cyan-300" />
                <span className="h-4 w-px bg-white/10" />
                <Resource icon={Hammer} value={user.campResources} label="Materiales de campamento" className="text-orange-300" />
                <span className="h-4 w-px bg-white/10" />
                <Resource icon={Heart} value={user.foodHeals} label="Curaciones" className="text-bio-300" />
                <span className="h-4 w-px bg-white/10" />
                <Resource icon={Zap} value={user.expBoosters} label="Potenciadores de XP" className="text-yellow-300" />
              </div>
              <div className="flex lg:hidden items-center gap-3 rounded-xl border border-white/[0.08] bg-[#081114]/80 px-3 py-2">
                <Resource icon={Coins} value={user.coins} label="Monedas" className="text-amber-300" />
                <Resource icon={Gem} value={user.gems} label="Gemas" className="text-cyan-300" />
              </div>

              {daily && user.hasStarterChosen && (
                <button
                  onClick={() => setShowDaily(true)}
                  className={`relative btn px-3 py-2 ${daily.canClaim ? 'btn-bio' : 'btn-ghost'}`}
                  title={daily.canClaim ? 'Recompensa diaria disponible' : `Racha de ${daily.streak} día(s)`}
                  aria-label="Recompensa diaria"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span className="hidden sm:inline font-mono text-xs">{daily.streak > 0 ? `${daily.streak}d` : 'Diario'}</span>
                  {daily.canClaim && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />}
                </button>
              )}

              {user.freePacks > 0 && (
                <button onClick={() => setActiveTab('gacha')} className="btn btn-gold px-3 py-2 animate-glow" title="Tienes sobres gratis en la Incubadora">
                  <Gift className="w-4 h-4" />
                  <span className="hidden sm:inline">{user.freePacks} sobre{user.freePacks > 1 ? 's' : ''}</span>
                </button>
              )}

              <div className="flex items-center gap-1 sm:gap-2 pl-1.5 md:pl-3 border-l border-white/[0.08]">
                <button
                  onClick={() => setShowMyProfile(true)}
                  className="flex items-center gap-2 rounded-lg hover:bg-white/[0.04] transition"
                  title="Ver mi perfil"
                  aria-label="Ver mi perfil"
                >
                  <span className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg bg-bio-500/15 border border-bio-400/30 font-display font-bold text-bio-300 uppercase">
                    {user.username.charAt(0)}
                  </span>
                  <span className="hidden md:block text-xs font-semibold text-slate-300 max-w-[120px] truncate pr-1">{user.username}</span>
                </button>
                <span className="hidden min-[400px]:contents"><SoundToggle /></span>
                <button onClick={handleLogout} data-sfx="back" title="Cerrar sesión" className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Navegación lateral (escritorio) */}
        <aside className="hidden md:flex w-64 flex-shrink-0 flex-col gap-1 border-r border-white/[0.06] bg-[#060d10]/50 p-3 sticky top-[65px] h-[calc(100vh-65px)]">
          <span className="lab-eyebrow px-3 pt-2 pb-2 text-slate-500">Sectores</span>
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                data-sfx="select"
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  active ? 'bg-bio-500/10 text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-bio-400 shadow-[0_0_12px_#1fd58e]" />}
                <span
                  className={`flex items-center justify-center w-9 h-9 rounded-lg border transition ${
                    active ? 'border-bio-400/40 bg-bio-500/15 text-bio-300' : 'border-white/[0.06] bg-white/[0.02] text-slate-500 group-hover:text-slate-300'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{item.label}</span>
                  <span className="block text-[11px] text-slate-500">{item.hint}</span>
                </span>
                {item.id === 'gacha' && user && user.freePacks > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-amber-950">{user.freePacks}</span>
                )}
              </button>
            );
          })}

          <div className="mt-auto lab-panel lab-panel--plain p-4 flex flex-col items-center text-center">
            <span className="lab-eyebrow text-slate-500 mb-1">Ciclo de afinidad</span>
            <AffinityCycle compact />
            <p className="text-[11px] text-slate-500 leading-snug mt-1">
              Cada flecha indica a quién vence: <span className="text-slate-300 font-semibold">+50% de daño</span>.
            </p>
          </div>
        </aside>

        {/* Contenido */}
        <main className="flex-1 min-w-0 px-4 py-6 md:p-8 pb-28 md:pb-10">
          <div className="max-w-7xl mx-auto" key={activeTab}>
            <span className="sr-only">{current.label}</span>
            {user && user.hasStarterChosen && (
              <OnboardingChecklist refreshKey={progressKey} onNavigate={setActiveTab} onRewardClaimed={fetchUserProfile} />
            )}
            {user && activeTab === 'story' && <StoryWorldView onExpeditionClaimed={fetchUserProfile} />}
            {user && activeTab === 'camp' && <CampView onCampAction={fetchUserProfile} />}
            {user && activeTab === 'inventory' && (
              <InventoryView userCoins={user.coins} foodHeals={user.foodHeals} expBoosters={user.expBoosters} onUserUpdated={fetchUserProfile} />
            )}
            {user && activeTab === 'gacha' && (
              <GachaAltar userCoins={user.coins} userGems={user.gems} freePacks={user.freePacks} pityCounter={user.pityCounter} onSummonComplete={fetchUserProfile} />
            )}
            {user && activeTab === 'ranking' && <RankingView myUsername={user.username} />}
            {user && activeTab === 'shop' && (
              <ShopView userCoins={user.coins} userGems={user.gems} userResources={user.campResources} onUserUpdated={fetchUserProfile} />
            )}
          </div>
        </main>
      </div>

      {/* Navegación inferior (móvil) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#060d10]/90 backdrop-blur-xl grid grid-cols-6 px-1 pb-[env(safe-area-inset-bottom)]">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              data-sfx="select"
              className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition ${active ? 'text-bio-300' : 'text-slate-500'}`}
            >
              <Icon className={`w-5 h-5 ${active ? 'drop-shadow-[0_0_8px_#1fd58e]' : ''}`} />
              {item.short}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
