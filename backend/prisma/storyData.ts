import { DiseaseType, PrismaClient } from '@prisma/client';

/* ==========================================================================
   Modo historia: el mapa mundial
   --------------------------------------------------------------------------
   Cada mundo es un continente y cada misión una provincia que hay que
   infectar. Las provincias se desbloquean por vecindad desde la "puerta de
   entrada" del continente, y el Hospital Central (jefe) sólo se abre cuando
   el resto del continente está infectado. La Antártida es secreta: se abre
   al conquistar los seis continentes.

   Coordenadas en longitud/latitud reales aproximadas, proyectadas a un
   lienzo de 1000 × 500 (equirrectangular) que comparte el frontend.
   Los nombres de provincia son inventados, inspirados en cada zona.
   ========================================================================== */

const { VIRAL: V, BACTERIAL: B, FUNGAL: F } = DiseaseType;

export const proj = (lon: number, lat: number) => ({ x: +(((lon + 180) / 360) * 1000).toFixed(1), y: +(((90 - lat) / 180) * 500).toFixed(1) });

interface ProvinceDef {
  key: string;
  name: string;
  lon: number;
  lat: number;
  links: string[];
  type: DiseaseType;
  doctor: string;
  entry?: boolean;
}

interface ContinentDef {
  key: string;
  name: string;
  description: string;
  type: DiseaseType;
  secret?: boolean;
  provinces: ProvinceDef[];
  boss: { name: string; doctor: string; lon: number; lat: number; type: DiseaseType };
}

export const CONTINENTS: ContinentDef[] = [
  {
    key: 'europe',
    name: 'Europa',
    description: 'Hospitales antiguos y médicos de cabecera muy prudentes. El lugar ideal para que tu cepa dé sus primeros pasos.',
    type: V,
    provinces: [
      { key: 'eu-atlantic', name: 'Costa Atlántica', lon: -6, lat: 41, links: ['eu-rhine', 'eu-med'], type: V, doctor: 'Dr. Ferreira', entry: true },
      { key: 'eu-rhine', name: 'Valles del Rin', lon: 7, lat: 50, links: ['eu-atlantic', 'eu-fjords', 'eu-east'], type: B, doctor: 'Dra. Hoffmann' },
      { key: 'eu-med', name: 'Península Mediterránea', lon: 15, lat: 42, links: ['eu-atlantic', 'eu-east'], type: V, doctor: 'Dr. Lombardi' },
      { key: 'eu-fjords', name: 'Fiordos del Norte', lon: 13, lat: 63, links: ['eu-rhine', 'eu-east'], type: F, doctor: 'Dra. Lindqvist' },
      { key: 'eu-east', name: 'Llanuras del Este', lon: 32, lat: 53, links: ['eu-rhine', 'eu-med', 'eu-fjords'], type: V, doctor: 'Dr. Volkov' }
    ],
    boss: { name: 'Hospital Central de Europa', doctor: 'Directora Marchand', lon: 18, lat: 48, type: V }
  },
  {
    key: 'africa',
    name: 'África',
    description: 'Clínicas de campaña dispersas y médicos curtidos. Aquí las vacunas antibacterianas están a la orden del día.',
    type: B,
    provinces: [
      { key: 'af-north', name: 'Costa del Magreb', lon: 3, lat: 32, links: ['af-sahel', 'af-nile'], type: B, doctor: 'Dra. Benali', entry: true },
      { key: 'af-nile', name: 'Delta del Gran Río', lon: 31, lat: 25, links: ['af-north', 'af-horn'], type: V, doctor: 'Dr. Haddad' },
      { key: 'af-sahel', name: 'Franja del Sahel', lon: 0, lat: 14, links: ['af-north', 'af-congo'], type: B, doctor: 'Dr. Diallo' },
      { key: 'af-horn', name: 'Cuerno Oriental', lon: 42, lat: 7, links: ['af-nile', 'af-congo'], type: F, doctor: 'Dra. Tesfaye' },
      { key: 'af-congo', name: 'Selva Ecuatorial', lon: 22, lat: -2, links: ['af-sahel', 'af-horn'], type: B, doctor: 'Dra. Mbeki' }
    ],
    boss: { name: 'Hospital Central del Cabo', doctor: 'Doctor Jefe Okonkwo', lon: 24, lat: -26, type: B }
  },
  {
    key: 'asia',
    name: 'Asia',
    description: 'Megaciudades con laboratorios punteros. Sus especialistas en antifúngicos te estudiarán ronda a ronda.',
    type: F,
    provinces: [
      { key: 'as-steppe', name: 'Estepa Central', lon: 68, lat: 48, links: ['as-siberia', 'as-india'], type: F, doctor: 'Dr. Nurlanov', entry: true },
      { key: 'as-siberia', name: 'Tundra Siberiana', lon: 100, lat: 63, links: ['as-steppe', 'as-east'], type: B, doctor: 'Dra. Ivanova' },
      { key: 'as-india', name: 'Llanura Monzónica', lon: 79, lat: 22, links: ['as-steppe', 'as-south'], type: F, doctor: 'Dra. Raman' },
      { key: 'as-south', name: 'Archipiélago del Sur', lon: 114, lat: 0.5, links: ['as-india', 'as-east'], type: V, doctor: 'Dr. Santoso' },
      { key: 'as-east', name: 'Costa del Sol Naciente', lon: 138, lat: 36.3, links: ['as-siberia', 'as-south'], type: F, doctor: 'Dra. Takeda' }
    ],
    boss: { name: 'Hospital Central de Oriente', doctor: 'Profesora Lin', lon: 112, lat: 33, type: F }
  },
  {
    key: 'north_america',
    name: 'Norteamérica',
    description: 'Hospitales privados con presupuesto ilimitado. Sus médicos son agresivos y vacunan sin pestañear.',
    type: V,
    provinces: [
      { key: 'na-mexico', name: 'Altiplano del Sur', lon: -102, lat: 22, links: ['na-plains', 'na-east'], type: V, doctor: 'Dr. Castañeda', entry: true },
      { key: 'na-plains', name: 'Grandes Praderas', lon: -100, lat: 40, links: ['na-mexico', 'na-pacific', 'na-north'], type: B, doctor: 'Dra. Walker' },
      { key: 'na-east', name: 'Costa Este', lon: -77, lat: 39, links: ['na-mexico', 'na-north'], type: V, doctor: 'Dr. Brennan' },
      { key: 'na-pacific', name: 'Costa del Pacífico', lon: -121, lat: 44, links: ['na-plains', 'na-north'], type: F, doctor: 'Dra. Nakamura' },
      { key: 'na-north', name: 'Bosques Boreales', lon: -106, lat: 58, links: ['na-plains', 'na-east', 'na-pacific'], type: V, doctor: 'Dr. Tremblay' }
    ],
    boss: { name: 'Centro de Control de Enfermedades', doctor: 'Comandante Harlow', lon: -86, lat: 33, type: V }
  },
  {
    key: 'south_america',
    name: 'Sudamérica',
    description: 'Selva húmeda, ideal para los hongos… y médicos que conocen bien la micología.',
    type: F,
    provinces: [
      { key: 'sa-caribbean', name: 'Costa Caribeña', lon: -70, lat: 8, links: ['sa-amazon', 'sa-andes'], type: F, doctor: 'Dra. Restrepo', entry: true },
      { key: 'sa-amazon', name: 'Cuenca Amazónica', lon: -60, lat: -5, links: ['sa-caribbean', 'sa-highlands'], type: F, doctor: 'Dr. Tavares' },
      { key: 'sa-andes', name: 'Cordillera Andina', lon: -73, lat: -14, links: ['sa-caribbean', 'sa-pampas'], type: B, doctor: 'Dra. Quispe' },
      { key: 'sa-highlands', name: 'Meseta Atlántica', lon: -45, lat: -15, links: ['sa-amazon', 'sa-pampas'], type: V, doctor: 'Dr. Albuquerque' },
      { key: 'sa-pampas', name: 'Pampa Austral', lon: -64, lat: -36, links: ['sa-andes', 'sa-highlands'], type: F, doctor: 'Dra. Etcheverry' }
    ],
    boss: { name: 'Hospital Central del Sur', doctor: 'Doctora Salvatierra', lon: -55, lat: -27, type: F }
  },
  {
    key: 'oceania',
    name: 'Oceanía',
    description: 'Islas aisladas con controles fronterizos estrictos. El último bastión antes del confín helado.',
    type: B,
    provinces: [
      { key: 'oc-guinea', name: 'Islas Esmeralda', lon: 143, lat: -6, links: ['oc-north', 'oc-east'], type: B, doctor: 'Dr. Kila', entry: true },
      { key: 'oc-north', name: 'Cabo Tropical', lon: 133, lat: -17, links: ['oc-guinea', 'oc-west'], type: F, doctor: 'Dra. Murray' },
      { key: 'oc-east', name: 'Costa de Coral', lon: 150, lat: -24, links: ['oc-guinea', 'oc-south'], type: B, doctor: 'Dr. Fraser' },
      { key: 'oc-west', name: 'Desierto Rojo', lon: 122, lat: -26, links: ['oc-north', 'oc-south'], type: V, doctor: 'Dra. Okafor' },
      { key: 'oc-south', name: 'Archipiélago Austral', lon: 172, lat: -42, links: ['oc-east', 'oc-west'], type: B, doctor: 'Dr. Te Rangi' }
    ],
    boss: { name: 'Estación de Cuarentena del Pacífico', doctor: 'Inspectora Kowalski', lon: 141, lat: -33, type: B }
  },
  {
    key: 'antarctica',
    name: 'Antártida',
    description: 'Una base científica secreta guarda la vacuna universal. Sólo una cepa que haya infectado el mundo entero puede llegar hasta aquí.',
    type: V,
    secret: true,
    provinces: [
      { key: 'an-peninsula', name: 'Península Helada', lon: -62, lat: -68, links: ['an-shelf'], type: F, doctor: 'Dr. Amundsen', entry: true },
      { key: 'an-shelf', name: 'Barrera de Hielo', lon: 10, lat: -72, links: ['an-peninsula', 'an-plateau'], type: B, doctor: 'Dra. Shackleton' },
      { key: 'an-plateau', name: 'Meseta Polar', lon: 100, lat: -75, links: ['an-shelf'], type: V, doctor: 'Dr. Mawson' }
    ],
    boss: { name: 'Laboratorio de la Vacuna Universal', doctor: 'La Doctora Cero', lon: 160, lat: -78, type: V }
  }
];

const PERSONALITIES = ['cautious', 'aggressive', 'calculating'] as const;
const DIFFICULTY = ['Fácil', 'Normal', 'Normal', 'Difícil', 'Difícil', 'Extremo', 'Extremo'];
const BOSS_SKILLS = ['quarantine', 'broad', 'quarantine', 'broad', 'both', 'both', 'both'];

/** Médico de una provincia normal (c = índice de continente, p = índice de provincia) */
export function doctorStats(c: number, p: number) {
  return {
    enemyHp: 2 + c * 2 + Math.floor(p / 2),
    enemyAttack: 1 + Math.floor((c + 1) / 2),
    enemyDefense: 2 + Math.floor(c / 2), // dosis máximas
    enemySpeed: 30 + c * 12 + p * 4,
    personality: PERSONALITIES[(c + p) % 3] as string
  };
}
export function bossStats(c: number) {
  return {
    enemyHp: 6 + c * 3,
    enemyAttack: 1 + Math.ceil(c / 2),
    enemyDefense: 3 + Math.floor(c / 2),
    enemySpeed: 45 + c * 14,
    personality: 'boss',
    bossSkill: BOSS_SKILLS[c]
  };
}

/** Borra el progreso de historia de TODOS los jugadores y recrea continentes y provincias */
export async function seedStory(prisma: PrismaClient) {
  await prisma.tacticalBattle.deleteMany();
  await prisma.activeExpedition.deleteMany();
  await prisma.userMissionProgress.deleteMany();
  await prisma.userWorldProgress.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.world.deleteMany();
  // Los monstruos que estaban en misiones canceladas quedan libres
  await prisma.userInventory.updateMany({ data: { isBusy: false } });

  let total = 0;
  for (const [c, cont] of CONTINENTS.entries()) {
    const world = await prisma.world.create({
      data: { name: cont.name, description: cont.description, diseaseType: cont.type, order: c + 1, mapKey: cont.key, isSecret: !!cont.secret }
    });
    const rows = cont.provinces.map((pr, p) => {
      const st = doctorStats(c, p);
      const { x, y } = proj(pr.lon, pr.lat);
      return {
        worldId: world.id,
        title: pr.name,
        description: `${pr.doctor} protege esta provincia con vacunas ${pr.type === V ? 'antivirales' : pr.type === B ? 'antibióticas' : 'antifúngicas'}.`,
        order: p + 1,
        difficulty: DIFFICULTY[c],
        enemyName: pr.doctor,
        enemyDiseaseType: pr.type,
        ...st,
        bossSkill: 'none',
        durationSeconds: 60 + c * 60 + p * 30,
        rewardCoins: 80 + c * 40 + p * 15,
        rewardGems: p === 4 ? 5 + c * 2 : 0,
        rewardResources: 15 + c * 10,
        rewardFood: 1,
        rewardExp: 30 + c * 20 + p * 5,
        isBoss: false,
        regionKey: pr.key,
        mapX: x,
        mapY: y,
        links: JSON.stringify(pr.links),
        isEntry: !!pr.entry
      };
    });
    const b = cont.boss;
    const { x, y } = proj(b.lon, b.lat);
    rows.push({
      worldId: world.id,
      title: b.name,
      description: `${b.doctor} dirige la respuesta sanitaria del continente. Sólo se deja ver cuando todo ${cont.name} está infectado.`,
      order: cont.provinces.length + 1,
      difficulty: DIFFICULTY[c],
      enemyName: b.doctor,
      enemyDiseaseType: b.type,
      ...bossStats(c),
      durationSeconds: 300 + c * 120,
      rewardCoins: Math.round((80 + c * 40) * 2.5),
      rewardGems: 20 + c * 10,
      rewardResources: 40 + c * 20,
      rewardFood: 2,
      rewardExp: (30 + c * 20) * 2,
      isBoss: true,
      regionKey: `${cont.key}-capital`,
      mapX: x,
      mapY: y,
      links: '[]',
      isEntry: false
    });
    await prisma.mission.createMany({ data: rows });
    total += rows.length;
  }
  return { continents: CONTINENTS.length, provinces: total };
}

/** Recoloca las provincias en el mapa (por regionKey) SIN tocar el progreso de nadie */
export async function syncStoryMap(prisma: PrismaClient) {
  let n = 0;
  for (const cont of CONTINENTS) {
    const all = [...cont.provinces.map((p) => ({ key: p.key, lon: p.lon, lat: p.lat })), { key: `${cont.key}-capital`, lon: cont.boss.lon, lat: cont.boss.lat }];
    for (const p of all) {
      const { x, y } = proj(p.lon, p.lat);
      const r = await prisma.mission.updateMany({ where: { regionKey: p.key }, data: { mapX: x, mapY: y } });
      n += r.count;
    }
  }
  return n;
}
