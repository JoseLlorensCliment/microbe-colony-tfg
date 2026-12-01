import { PrismaClient, Rarity, DiseaseType, ItemType, BuildingType } from '@prisma/client';
import { seedStory } from './storyData';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando script de Seed para la Base de Datos...');

  // El contenedor ejecuta el seed en CADA arranque: si la base de datos ya tiene datos,
  // no se toca para conservar las cuentas y el progreso de los jugadores.
  // Para reiniciarla por completo: SEED_RESET=true (p. ej. `docker compose run -e SEED_RESET=true backend ...`).
  const alreadySeeded = (await prisma.characterCatalog.count()) > 0;
  if (alreadySeeded && process.env.SEED_RESET !== 'true') {
    console.log('✅ La base de datos ya contiene datos: se omite el seed (usa SEED_RESET=true para reiniciarla).');
    return;
  }

  // 1. Limpieza total en cascada
  await prisma.tacticalBattle.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.userBuilding.deleteMany();
  await prisma.buildingCatalog.deleteMany();
  await prisma.userItem.deleteMany();
  await prisma.itemCatalog.deleteMany();
  await prisma.activeExpedition.deleteMany();
  await prisma.userWorldProgress.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.world.deleteMany();
  await prisma.userInventory.deleteMany();
  await prisma.characterCatalog.deleteMany();
  await prisma.user.deleteMany();

  console.log('🧹 Tablas limpiadas.');

  // 2. Catálogo de Monstruos Patógenos
  const characters = await Promise.all([
    // Starters (1 de cada enfermedad)
    prisma.characterCatalog.create({
      data: {
        name: 'Virustron Delta',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.VIRAL,
        description: 'Monstruo patógeno veloz con espículas penetrantes. Fuerte contra cepas Fúngicas.',
        weight: 0,
        baseAttack: 52,
        baseDefense: 42,
        baseSpeed: 65,
        maxHp: 110,
        isStarterOption: true
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Fungor Esporado',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.FUNGAL,
        description: 'Entidad micótica con micelios regenerativos. Fuerte contra cepas Bacterianas.',
        weight: 0,
        baseAttack: 48,
        baseDefense: 55,
        baseSpeed: 45,
        maxHp: 125,
        isStarterOption: true
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Bacterix Prime',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.BACTERIAL,
        description: 'Cepa acorazada con pared de peptidoglicano denso. Fuerte contra cepas Virales.',
        weight: 0,
        baseAttack: 44,
        baseDefense: 68,
        baseSpeed: 38,
        maxHp: 135,
        isStarterOption: true
      }
    }),

    // Comunes Gacha
    prisma.characterCatalog.create({
      data: {
        name: 'Micro-Espora Parasitaria',
        rarity: Rarity.COMMON,
        diseaseType: DiseaseType.FUNGAL,
        description: 'Hongo unicelular diminuto que infesta superficies orgánicas.',
        weight: 450,
        baseAttack: 36,
        baseDefense: 32,
        baseSpeed: 40,
        maxHp: 90
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Linfocito Desviado',
        rarity: Rarity.COMMON,
        diseaseType: DiseaseType.VIRAL,
        description: 'Leucocito reprogramado por retrovirus para atacar tejidos sanos.',
        weight: 450,
        baseAttack: 40,
        baseDefense: 36,
        baseSpeed: 46,
        maxHp: 95
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Bacilo Saprófito',
        rarity: Rarity.COMMON,
        diseaseType: DiseaseType.BACTERIAL,
        description: 'Bacteria común que descompone biomoléculas con enzimas ácidas.',
        weight: 450,
        baseAttack: 38,
        baseDefense: 42,
        baseSpeed: 35,
        maxHp: 100
      }
    }),

    // Raros Gacha
    prisma.characterCatalog.create({
      data: {
        name: 'Fago Inyector Beta',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.VIRAL,
        description: 'Bacteriófago cibernético que taladra cápsides enemigas.',
        weight: 250,
        baseAttack: 70,
        baseDefense: 50,
        baseSpeed: 68,
        maxHp: 115
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Moho Neurotóxico',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.FUNGAL,
        description: 'Hifa micótica capaz de segregar esporas que aturden sinapsis.',
        weight: 250,
        baseAttack: 65,
        baseDefense: 58,
        baseSpeed: 52,
        maxHp: 120
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Estafilococo Dorado',
        rarity: Rarity.RARE,
        diseaseType: DiseaseType.BACTERIAL,
        description: 'Racimo bacteriano resistente a antibióticos de primer grado.',
        weight: 250,
        baseAttack: 60,
        baseDefense: 74,
        baseSpeed: 42,
        maxHp: 130
      }
    }),

    // Épicos Gacha
    prisma.characterCatalog.create({
      data: {
        name: 'Sombra de Cordyceps',
        rarity: Rarity.EPIC,
        diseaseType: DiseaseType.FUNGAL,
        description: 'Hongo entomopatógeno que toma el control motor de sus víctimas.',
        weight: 90,
        baseAttack: 105,
        baseDefense: 75,
        baseSpeed: 82,
        maxHp: 155
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Retrovirus Quimérico',
        rarity: Rarity.EPIC,
        diseaseType: DiseaseType.VIRAL,
        description: 'Mutágeno vírico sintético diseñado para colapsar defensas.',
        weight: 90,
        baseAttack: 115,
        baseDefense: 65,
        baseSpeed: 95,
        maxHp: 145
      }
    }),

    // Legendarios Gacha
    prisma.characterCatalog.create({
      data: {
        name: 'Prion Devorador Titán',
        rarity: Rarity.LEGENDARY,
        diseaseType: DiseaseType.BACTERIAL,
        description: 'Anomalía proteica indestructible que distorsiona la biología celular.',
        weight: 20,
        baseAttack: 155,
        baseDefense: 135,
        baseSpeed: 90,
        maxHp: 210
      }
    }),
    prisma.characterCatalog.create({
      data: {
        name: 'Aero-Patógeno Cero',
        rarity: Rarity.LEGENDARY,
        diseaseType: DiseaseType.VIRAL,
        description: 'Cepa Alfa ancestral capaz de colonizar cualquier medio vivo.',
        weight: 15,
        baseAttack: 170,
        baseDefense: 110,
        baseSpeed: 115,
        maxHp: 195
      }
    })
  ]);

  console.log(`🦠 ${characters.length} monstruos añadidos al catálogo.`);

  // 3. Catálogo de Edificios de Campamento
  const buildings = await Promise.all([
    prisma.buildingCatalog.create({
      data: {
        name: 'Enfermería Bio-Regenerativa',
        type: BuildingType.INFIRMARY,
        description: 'Instalación médica que produce raciones medicinales diarias y acelera la curación de los patógenos.',
        baseCostResources: 60,
        baseCostCoins: 300,
        maxLevel: 10
      }
    }),
    prisma.buildingCatalog.create({
      data: {
        name: 'Extractor de Biomasa',
        type: BuildingType.BIO_EXTRACTOR,
        description: 'Generador continuo que destila materias primas y monedas de colonias cultivadas en reposo.',
        baseCostResources: 80,
        baseCostCoins: 400,
        maxLevel: 10
      }
    }),
    prisma.buildingCatalog.create({
      data: {
        name: 'Incubadora de Entrenamiento',
        type: BuildingType.TRAINING_DOJO,
        description: 'Cámara estimulante que incrementa de forma pasiva el bono de experiencia de las misiones.',
        baseCostResources: 100,
        baseCostCoins: 600,
        maxLevel: 10
      }
    }),
    prisma.buildingCatalog.create({
      data: {
        name: 'Torre de Mando de Expedición',
        type: BuildingType.COMMAND_POST,
        description: 'Radar de rastreo celular que amplía la capacidad operativa de patrulla y reduce tiempos de repliegue.',
        baseCostResources: 120,
        baseCostCoins: 800,
        maxLevel: 10
      }
    })
  ]);

  console.log(`🏰 ${buildings.length} edificios de campamento registrados.`);

  // 4. Catálogo de Armas y Equipamiento
  const items = await Promise.all([
    prisma.itemCatalog.create({
      data: {
        name: 'Bisturí Corrosivo',
        type: ItemType.WEAPON,
        rarity: Rarity.COMMON,
        bonusAttack: 15,
        bonusDefense: 0,
        priceCoins: 250,
        priceResources: 30,
        description: 'Hoja bañada en ácido clorhídrico celular. Añade +15 de ataque.'
      }
    }),
    prisma.itemCatalog.create({
      data: {
        name: 'Membrana de Queratina',
        type: ItemType.ARMOR,
        rarity: Rarity.COMMON,
        bonusAttack: 0,
        bonusDefense: 18,
        priceCoins: 250,
        priceResources: 35,
        description: 'Coraza protectora elástica. Añade +18 de defensa.'
      }
    }),
    prisma.itemCatalog.create({
      data: {
        name: 'Aguijón Esporulado Químico',
        type: ItemType.WEAPON,
        rarity: Rarity.RARE,
        bonusAttack: 35,
        bonusDefense: 5,
        priceCoins: 600,
        priceResources: 70,
        description: 'Filamento inoculador con esporas penetrantes. +35 Ataque, +5 Defensa.'
      }
    }),
    prisma.itemCatalog.create({
      data: {
        name: 'Placa de Capsómero Reforzada',
        type: ItemType.ARMOR,
        rarity: Rarity.RARE,
        bonusAttack: 5,
        bonusDefense: 38,
        bonusHp: 30,
        priceCoins: 650,
        priceResources: 80,
        description: 'Escudo vírico de alta densidad proteica. +38 Defensa, +30 Salud.'
      }
    }),
    prisma.itemCatalog.create({
      data: {
        name: 'Inyector Láser de Célula T',
        type: ItemType.WEAPON,
        rarity: Rarity.EPIC,
        bonusAttack: 70,
        bonusDefense: 15,
        priceCoins: 1400,
        priceResources: 180,
        description: 'Arma biocibernética de pulso de lisis. +70 Ataque, +15 Defensa.'
      }
    }),
    prisma.itemCatalog.create({
      data: {
        name: 'Armadura Biológica Ancestral',
        type: ItemType.ARMOR,
        rarity: Rarity.LEGENDARY,
        bonusAttack: 25,
        bonusDefense: 80,
        bonusHp: 75,
        priceCoins: 2800,
        priceResources: 350,
        description: 'Coraza viva capaz de disipar casi cualquier agresión química celular.'
      }
    })
  ]);

  console.log(`⚔️ ${items.length} objetos de equipamiento creados.`);

  // 5. Modo Historia: mapa mundial de continentes y provincias (ver storyData.ts)
  const story = await seedStory(prisma);
  console.log(`🌍 ${story.continents} continentes y ${story.provinces} provincias creados.`);

  // 6. Usuario Demo
  const passwordHash = await bcrypt.hash('password123', 10);
  const demoUser = await prisma.user.create({
    data: {
      username: 'jugador_demo',
      passwordHash,
      coins: 3500,
      gems: 250,
      campResources: 200,
      foodHeals: 15,
      expBoosters: 4,
      freePacks: 1, // 1 sobre de bienvenida
      hasStarterChosen: true
    }
  });

  // Asignar los 3 starters al usuario demo con semillas visuales distintas
  const starter1 = await prisma.userInventory.create({
    data: {
      userId: demoUser.id,
      characterId: characters[0].id,
      level: 2,
      experience: 40,
      currentHp: characters[0].maxHp,
      maxHp: characters[0].maxHp,
      seed: 'seed-virus-alpha-123'
    }
  });

  const starter2 = await prisma.userInventory.create({
    data: {
      userId: demoUser.id,
      characterId: characters[1].id,
      level: 1,
      experience: 10,
      currentHp: characters[1].maxHp,
      maxHp: characters[1].maxHp,
      seed: 'seed-fungal-beta-456'
    }
  });

  const starter3 = await prisma.userInventory.create({
    data: {
      userId: demoUser.id,
      characterId: characters[2].id,
      level: 1,
      experience: 0,
      currentHp: characters[2].maxHp,
      maxHp: characters[2].maxHp,
      seed: 'seed-bacterial-gamma-789'
    }
  });

  // Equipar un arma al starter 1
  await prisma.userItem.create({
    data: {
      userId: demoUser.id,
      itemId: items[0].id,
      equippedToUnitId: starter1.id
    }
  });

  // Añadir un item no equipado al inventario
  await prisma.userItem.create({
    data: {
      userId: demoUser.id,
      itemId: items[1].id
    }
  });

  // Inicializar edificios para el usuario demo
  for (const b of buildings) {
    await prisma.userBuilding.create({
      data: {
        userId: demoUser.id,
        buildingId: b.id,
        level: 1
      }
    });
  }

  console.log(`👤 Usuario de prueba '${demoUser.username}' preparado con monstruos, equipo, campamento y mundos.`);
  console.log('✅ Seed completado con éxito.');
}

main()
  .catch((e) => {
    console.error('❌ Error ejecutando seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
