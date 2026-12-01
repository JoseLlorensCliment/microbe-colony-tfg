import React, { useState, useEffect } from 'react';
import { ShoppingBag, Heart, Zap, Hammer, Gem, Coins, Swords, Shield, Syringe, FlaskConical, Package, LucideIcon } from 'lucide-react';
import { sfx } from '../services/sfx';
import { api } from '../services/api';
import { Notice, RarityBadge, SectionHeader } from './ui';
import { rarityMeta } from '../theme';

interface ShopViewProps {
  userCoins: number;
  userGems: number;
  userResources?: number;
  onUserUpdated: () => void;
}

interface Provision {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: LucideIcon;
  color: string;
  cost: number;
  currency: 'COINS' | 'GEMS';
  reward: string;
}

const PROVISIONS: Provision[] = [
  {
    id: 'FOOD_HEALS',
    name: 'Suero regenerador',
    category: 'Consumible',
    description: 'Restaura por completo la integridad celular (HP) de un espécimen.',
    icon: Syringe,
    color: '#4cecaa',
    cost: 100,
    currency: 'COINS',
    reward: '+1 curación'
  },
  {
    id: 'EXP_BOOSTER',
    name: 'Catalizador de XP',
    category: 'Consumible',
    description: 'Duplica la experiencia obtenida por un espécimen en su próxima expedición.',
    icon: Zap,
    color: '#fde047',
    cost: 250,
    currency: 'COINS',
    reward: '+1 potenciador x2'
  },
  {
    id: 'CAMP_RESOURCES',
    name: 'Lote de biomateriales',
    category: 'Recursos',
    description: 'Materia prima para cultivar y mejorar las instalaciones de la colonia.',
    icon: Hammer,
    color: '#fb923c',
    cost: 150,
    currency: 'COINS',
    reward: '+25 materiales'
  },
  {
    id: 'GACHA_PACK',
    name: 'Sobre de cepa',
    category: 'Especial',
    description: 'Un sobre sellado listo para la Incubadora con un nuevo patógeno aleatorio.',
    icon: FlaskConical,
    color: '#22d3ee',
    cost: 50,
    currency: 'GEMS',
    reward: '1 espécimen aleatorio'
  }
];

export function ShopView({ userCoins, userGems, userResources = 0, onUserUpdated }: ShopViewProps) {
  const [activeTab, setActiveTab] = useState<'provisions' | 'armory'>('provisions');
  const [loadingItem, setLoadingItem] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [equipmentCatalog, setEquipmentCatalog] = useState<any[]>([]);

  useEffect(() => {
    api
      .get('/items/catalog')
      .then((res) => setEquipmentCatalog(res.data.data))
      .catch((err) => console.error('Error fetching equipment:', err));
  }, []);

  const handleBuyProvision = async (itemType: string) => {
    try {
      setLoadingItem(itemType);
      setMessage(null);
      const response = await api.post('/shop/buy', { itemType });
      sfx('purchase');
      setMessage({ type: 'success', text: response.data.message });
      onUserUpdated();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al realizar la compra' });
    } finally {
      setLoadingItem(null);
    }
  };

  const handleBuyEquipment = async (itemId: string) => {
    try {
      setLoadingItem(itemId);
      setMessage(null);
      const response = await api.post('/items/buy', { itemId });
      sfx('purchase');
      setMessage({ type: 'success', text: `¡Has adquirido ${response.data.data.purchasedItem.item.name}!` });
      onUserUpdated();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al comprar equipamiento' });
    } finally {
      setLoadingItem(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <SectionHeader
        eyebrow="Mercado de la colonia"
        title="Suministros y Armería"
        description="Consumibles para tus especímenes, materiales de construcción y equipo de combate."
        icon={<ShoppingBag className="w-5 h-5" />}
        right={
          <div className="flex rounded-xl border border-white/[0.08] bg-[#060d10]/80 p-1 text-xs font-bold">
            {(
              [
                ['provisions', 'Suministros', Package],
                ['armory', 'Armería', Swords]
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg transition ${activeTab === id ? 'bg-bio-500 text-bio-950' : 'text-slate-400 hover:text-white'}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
        <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#060d10]/70 px-2.5 py-1.5 text-amber-300"><Coins className="w-3.5 h-3.5" />{userCoins}</span>
        <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#060d10]/70 px-2.5 py-1.5 text-cyan-300"><Gem className="w-3.5 h-3.5" />{userGems}</span>
        <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#060d10]/70 px-2.5 py-1.5 text-orange-300"><Hammer className="w-3.5 h-3.5" />{userResources}</span>
      </div>

      {message && <Notice kind={message.type} onClose={() => setMessage(null)}>{message.text}</Notice>}

      {activeTab === 'provisions' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {PROVISIONS.map((item) => {
            const Icon = item.icon;
            const canAfford = item.currency === 'COINS' ? userCoins >= item.cost : userGems >= item.cost;
            const isLoading = loadingItem === item.id;
            return (
              <div key={item.id} className="lab-panel lab-panel--plain lab-hover p-5 flex flex-col overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-28 pointer-events-none" style={{ background: `radial-gradient(ellipse at 50% 0%, ${item.color}22, transparent 70%)` }} />
                <div className="relative flex justify-between items-start">
                  <span className="p-3 rounded-2xl border" style={{ color: item.color, borderColor: `${item.color}44`, background: `${item.color}12`, boxShadow: `0 0 24px -8px ${item.color}` }}>
                    <Icon className="w-6 h-6" />
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.category}</span>
                </div>
                <h3 className="relative font-display text-lg font-bold text-white mt-4">{item.name}</h3>
                <p className="relative text-xs text-slate-400 mt-1 leading-relaxed flex-1">{item.description}</p>
                <span className="relative mt-3 text-[11px] font-semibold" style={{ color: item.color }}>
                  {item.reward}
                </span>
                <button onClick={() => handleBuyProvision(item.id)} disabled={!canAfford || isLoading} className="relative btn btn-ghost mt-4 w-full justify-between">
                  <span>{isLoading ? 'Comprando…' : 'Comprar'}</span>
                  <span className={`flex items-center gap-1 font-mono ${item.currency === 'COINS' ? 'text-amber-300' : 'text-cyan-300'}`}>
                    {item.currency === 'COINS' ? <Coins className="w-3.5 h-3.5" /> : <Gem className="w-3.5 h-3.5" />}
                    {item.cost}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'armory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {equipmentCatalog.length === 0 && <div className="lab-panel p-10 text-center text-sm text-slate-500 col-span-full">El armero aún no ha recibido existencias.</div>}
          {equipmentCatalog.map((eq) => {
            const canAfford = userCoins >= eq.priceCoins && userResources >= eq.priceResources;
            const isLoading = loadingItem === eq.id;
            const isWeapon = eq.type === 'WEAPON';
            const rm = rarityMeta(eq.rarity);
            return (
              <div key={eq.id} className="lab-panel lab-panel--plain lab-hover p-5 flex flex-col" style={{ borderColor: `${rm.hex}${rm.tier >= 1 ? '55' : '22'}` }}>
                <div className="flex justify-between items-start">
                  <span className={`p-3 rounded-2xl border ${isWeapon ? 'text-rose-300 border-rose-400/30 bg-rose-500/10' : 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10'}`}>
                    {isWeapon ? <Swords className="w-6 h-6" /> : <Shield className="w-6 h-6" />}
                  </span>
                  <RarityBadge rarity={eq.rarity} />
                </div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-4">{isWeapon ? 'Arma' : eq.type === 'ARMOR' ? 'Coraza' : 'Accesorio'}</span>
                <h3 className="font-display text-lg font-bold text-white">{eq.name}</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed flex-1">{eq.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3 font-mono text-[11px] font-bold">
                  {eq.bonusAttack > 0 && <span className="px-2 py-1 rounded-md bg-rose-500/10 text-rose-300 border border-rose-400/25">+{eq.bonusAttack} ATQ</span>}
                  {eq.bonusDefense > 0 && <span className="px-2 py-1 rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">+{eq.bonusDefense} DEF</span>}
                  {eq.bonusHp > 0 && <span className="px-2 py-1 rounded-md bg-bio-500/10 text-bio-300 border border-bio-400/25">+{eq.bonusHp} HP</span>}
                </div>
                <button onClick={() => handleBuyEquipment(eq.id)} disabled={!canAfford || isLoading} className="btn btn-ghost mt-4 w-full justify-between">
                  <span>{isLoading ? 'Comprando…' : 'Comprar'}</span>
                  <span className="flex items-center gap-2.5 font-mono">
                    <span className="flex items-center gap-1 text-amber-300"><Coins className="w-3.5 h-3.5" />{eq.priceCoins}</span>
                    <span className="flex items-center gap-1 text-orange-300"><Hammer className="w-3.5 h-3.5" />{eq.priceResources}</span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
