import { PrismaClient } from '@prisma/client';
import { seedStory } from './storyData';

/**
 * Regenera el mapa mundial del modo historia SIN tocar usuarios, monstruos,
 * objetos ni campamento. Reinicia el progreso de historia de todos los jugadores.
 *   npm run story:reset
 */
const prisma = new PrismaClient();

seedStory(prisma)
  .then((r) => console.log(`🌍 Mapa regenerado: ${r.continents} continentes y ${r.provinces} provincias. Progreso de historia reiniciado.`))
  .catch((e) => {
    console.error('❌ Error regenerando el modo historia:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
