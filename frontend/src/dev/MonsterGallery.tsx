import React, { useState } from 'react';
import { MonsterAvatar } from '../components/MonsterAvatar';
import { DoctorAvatar, DoctorPose } from '../components/DoctorAvatar';
import { WorldMap } from '../components/story/WorldMap';
import { ProvincePopover } from '../components/story/ProvincePopover';
import { project } from '../components/story/worldShapes';
import { Continent } from '../components/story/types';
import { sfx, Sfx } from '../services/sfx';
import { RarityBadge, TypeBadge, SectionHeader } from '../components/ui';
import { Dna } from 'lucide-react';
import { IsoColony } from '../components/camp/IsoColony';
import { colonyStageFor, tierFor, TIER_NAMES } from '../components/camp/colonyModel';

/**
 * Galería del generador procedural (abrir con /#galeria).
 * No necesita backend: sirve para revisar el diseño de los microbios,
 * previsualizar el visor de combate y como material gráfico para la memoria del TFG.
 */
export function MonsterGallery() {
  const [base, setBase] = useState('colonia');
  const types = ['VIRAL', 'BACTERIAL', 'FUNGAL'] as const;
  const rarities = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const;

  return (
    <div className="min-h-screen p-6 md:p-10 space-y-8">
      <SectionHeader
        eyebrow="Generador procedural · SVG determinista"
        title="Galería de especímenes"
        description="Cada semilla produce siempre el mismo microbio. La anatomía depende del tipo de patógeno y los adornos de la rareza."
        icon={<Dna className="w-5 h-5" />}
        right={
          <div className="flex gap-2">
            <input className="lab-input max-w-[220px]" value={base} onChange={(e) => setBase(e.target.value)} placeholder="Semilla base" />
          </div>
        }
      />

      <ColonyPreview base={base} />

      <SoundBank />

      <MapPreview />

      <DoctorGallery base={base} />

      {types.map((t) => (
        <section key={t} className="lab-panel p-5 space-y-4">
          <TypeBadge type={t} />
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 12 }, (_, i) => {
              const r = rarities[i % 4];
              return (
                <div key={i} className="flex flex-col items-center gap-2">
                  <MonsterAvatar seed={`${base}-${t}-${i}`} diseaseType={t} rarity={r} size="md" />
                  <RarityBadge rarity={r} />
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="lab-panel p-5 flex flex-wrap items-end gap-6">
        <MonsterAvatar seed={`${base}-xl`} diseaseType="FUNGAL" rarity="LEGENDARY" size="xl" />
        <MonsterAvatar seed={`${base}-lg`} diseaseType="VIRAL" rarity="EPIC" size="lg" actionState="attack" />
        <MonsterAvatar seed={`${base}-lg2`} diseaseType="BACTERIAL" rarity="RARE" size="lg" actionState="hit" />
        <MonsterAvatar seed={`${base}-sm`} diseaseType="BACTERIAL" size="sm" />
      </section>

    </div>
  );
}

/** Vista previa de la colonia isométrica con niveles ajustables (sin backend) */
const PREVIEW_BUILDINGS = [
  { id: 'cmd', type: 'COMMAND_POST', name: 'Torre de Mando' },
  { id: 'ext', type: 'BIO_EXTRACTOR', name: 'Extractor de Biomasa' },
  { id: 'inf', type: 'INFIRMARY', name: 'Enfermería' },
  { id: 'dojo', type: 'TRAINING_DOJO', name: 'Incubadora' }
];
const PRESETS = [
  { label: 'Etapa 1', levels: [1, 1, 1, 1] },
  { label: 'Etapa 2', levels: [3, 3, 3, 2] },
  { label: 'Etapa 3', levels: [6, 5, 4, 4] },
  { label: 'Etapa 4', levels: [10, 10, 9, 9] }
];
function ColonyPreview({ base }: { base: string }) {
  const [levels, setLevels] = useState([1, 2, 1, 1]);
  const [sel, setSel] = useState<string | null>('ext');
  const [hov, setHov] = useState<string | null>(null);
  const total = levels.reduce((a, b) => a + b, 0);
  const types = ['VIRAL', 'BACTERIAL', 'FUNGAL'];
  const rar = ['LEGENDARY', 'EPIC', 'RARE', 'COMMON', 'RARE', 'COMMON'];
  const monsters = rar.map((r, i) => ({ id: `m${i}`, seed: `${base}-camp-${i}`, diseaseType: types[i % 3], rarity: r }));
  const buildings = PREVIEW_BUILDINGS.map((b, i) => ({ ...b, level: levels[i], ready: i === 1 ? ('coins' as const) : i === 2 ? ('food' as const) : null }));
  return (
    <section className="lab-panel p-0 overflow-hidden">
      <div className="relative h-[560px]" style={{ background: 'radial-gradient(ellipse at 50% 45%, #0f2a24 0%, #071412 55%, #050c0e 100%)' }}>
        <IsoColony buildings={buildings} monsters={monsters} selectedId={sel} hoveredId={hov} onSelect={setSel} onHover={setHov} onCollect={() => {}} />
      </div>
      <div className="flex flex-wrap items-end gap-4 border-t border-white/5 p-4">
        {PREVIEW_BUILDINGS.map((b, i) => (
          <label key={b.id} className="flex flex-col gap-1 text-[11px] text-slate-400">
            {b.name} · Nv. {levels[i]} ({TIER_NAMES[tierFor(levels[i]) - 1]})
            <input
              type="range"
              min={1}
              max={10}
              value={levels[i]}
              onChange={(e) => setLevels((l) => l.map((v, j) => (j === i ? Number(e.target.value) : v)))}
            />
          </label>
        ))}
        <div className="flex gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.label} className="btn btn-ghost text-xs" onClick={() => setLevels(p.levels)}>
              {p.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-300">
          Colonia Nv. {total} · {colonyStageFor(total).name}
        </span>
      </div>
    </section>
  );
}

/** Banco de sonidos: escucha cada efecto sintetizado */
const SOUND_GROUPS: [string, [Sfx, string][]][] = [
  ['Interfaz', [['click', 'Clic'], ['select', 'Seleccionar'], ['confirm', 'Confirmar'], ['back', 'Volver'], ['error', 'Error'], ['pop', 'Abrir ficha'], ['zoom', 'Zoom mapa']]],
  ['Progreso', [['coin', 'Moneda'], ['purchase', 'Compra'], ['levelup', 'Subir nivel'], ['upgrade', 'Mejorar edificio'], ['heal', 'Curar'], ['equip', 'Equipar']]],
  ['Incubadora', [['gacha', 'Invocación'], ['rare', 'Raro'], ['legendary', 'Legendario']]],
  ['Combate', [['reveal', 'Revelar'], ['incubate', 'Incubar'], ['infect', 'Infectar'], ['shield', 'Enquistarse'], ['block', 'Bloqueo'], ['hit', 'Impacto'], ['hurt', 'Daño recibido'], ['clash', 'Choque'], ['swap', 'Relevo'], ['alarm', 'Cuarentena'], ['faint', 'Cae'], ['victory', 'Victoria'], ['defeat', 'Derrota']]]
];
function SoundBank() {
  return (
    <section className="lab-panel p-5 space-y-4">
      <span className="lab-eyebrow">Banco de sonidos · sintetizados con Web Audio</span>
      {SOUND_GROUPS.map(([g, items]) => (
        <div key={g} className="flex flex-wrap items-center gap-2">
          <span className="w-24 text-xs font-bold text-slate-400">{g}</span>
          {items.map(([k, label]) => (
            <button key={k} data-sfx="none" onClick={() => sfx(k)} className="btn btn-ghost px-3 py-1.5 text-xs">
              {label}
            </button>
          ))}
        </div>
      ))}
    </section>
  );
}

/** Mapa de la pandemia con datos de ejemplo (sin backend) */
const MOCK: [string, string, string, boolean, [string, number, number, 'done' | 'open' | 'lock', string?][]][] = [
  ['europe', 'Europa', 'VIRAL', true, [['Costa Atlántica', -6, 41, 'done', 'VIRAL'], ['Valles del Rin', 7, 50, 'done', 'BACTERIAL'], ['Península Mediterránea', 15, 42, 'open'], ['Fiordos del Norte', 13, 63, 'open'], ['Llanuras del Este', 32, 53, 'lock'], ['Hospital Central de Europa', 18, 48, 'lock']]],
  ['africa', 'África', 'BACTERIAL', true, [['Costa del Magreb', 3, 32, 'open'], ['Delta del Gran Río', 31, 25, 'lock'], ['Franja del Sahel', 0, 14, 'lock'], ['Cuerno Oriental', 42, 7, 'lock'], ['Selva Ecuatorial', 22, -2, 'lock'], ['Hospital Central del Cabo', 24, -26, 'lock']]],
  ['asia', 'Asia', 'FUNGAL', false, [['Estepa Central', 68, 48, 'lock'], ['Hospital', 112, 33, 'lock']]],
  ['north_america', 'Norteamérica', 'VIRAL', false, [['Altiplano', -102, 22, 'lock']]],
  ['south_america', 'Sudamérica', 'FUNGAL', false, [['Costa Caribeña', -70, 8, 'lock']]],
  ['oceania', 'Oceanía', 'BACTERIAL', false, [['Islas Esmeralda', 143, -6, 'lock']]],
  ['antarctica', 'Antártida', 'VIRAL', false, [['Península Helada', -62, -68, 'lock']]]
];
function mockContinents(): Continent[] {
  return MOCK.map(([key, name, type, unlocked, provs], ci) => ({
    id: key, name, description: 'Continente de ejemplo', diseaseType: type, order: ci + 1, mapKey: key, isSecret: key === 'antarctica',
    isUnlocked: unlocked, isCompleted: false, infectedCount: provs.filter((p) => p[3] === 'done').length, totalProvinces: provs.length,
    missions: provs.map(([title, lon, lat, st, by], i) => {
      const { x, y } = project([lon, lat]);
      const boss = title.startsWith('Hospital');
      return {
        id: `${key}-${i}`, title, description: '', order: i + 1, difficulty: 'Fácil', enemyName: 'Dra. Ejemplo', enemyDiseaseType: type,
        doctorPv: 3, doctorDmg: 1, doctorDoses: 2, doctorSpeed: 34, personality: 'cautious', bossSkill: boss ? 'quarantine' : 'none',
        durationSeconds: 60, rewardCoins: 80, rewardGems: 0, rewardResources: 15, rewardFood: 1, rewardExp: 30, isBoss: boss,
        regionKey: `${key}-${i}`, mapX: x, mapY: y, links: i > 0 ? [`${key}-${i - 1}`] : [], isEntry: i === 0,
        isUnlocked: unlocked && st !== 'lock', isInfected: st === 'done', infectedBy: by ?? null, bestRounds: st === 'done' ? 4 : null
      };
    })
  }));
}
function MapPreview() {
  const [continents] = useState(mockContinents);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [provId, setProvId] = useState<string | null>(null);
  const focus = continents.find((c) => c.id === focusId) ?? null;
  const prov = focus?.missions.find((m) => m.id === provId) ?? null;
  return (
    <section className="lab-panel p-0 overflow-hidden">
      <WorldMap
        continents={continents}
        focus={focus}
        selected={prov}
        onContinent={(c) => (setFocusId(c?.id ?? null), setProvId(null))}
        onProvince={(c, p) => (setFocusId(c.id), setProvId(p?.id ?? null))}
        popover={prov && focus ? <ProvincePopover p={prov} continent={focus} onDeploy={() => alert('Desplegar virus')} onClose={() => setProvId(null)} busyBattle={false} pendingExpedition={false} /> : null}
      />
    </section>
  );
}

/** Médicos rivales procedurales con todas sus poses */
const POSES: DoctorPose[] = ['idle', 'prepare', 'vaccinate', 'mask', 'quarantine', 'broad', 'hit', 'defeated'];
function DoctorGallery({ base }: { base: string }) {
  const types = ['VIRAL', 'BACTERIAL', 'FUNGAL'];
  return (
    <section className="lab-panel p-5 space-y-4">
      <span className="lab-eyebrow">Médicos rivales · poses</span>
      <div className="flex flex-wrap gap-4">
        {POSES.map((pose, i) => (
          <div key={pose} className="flex flex-col items-center gap-1">
            <DoctorAvatar seed={`${base}-dr-${i}`} diseaseType={types[i % 3]} isBoss={i === 5} pose={pose} size={120} />
            <span className="text-[11px] font-mono text-slate-400">{pose}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
