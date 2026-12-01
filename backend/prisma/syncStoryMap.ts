import { PrismaClient } from '@prisma/client';
import { syncStoryMap } from './storyData';

/** Actualiza la posición de las provincias en el mapa sin reiniciar el progreso:  npm run story:sync-map */
const prisma = new PrismaClient();
syncStoryMap(prisma)
  .then((n) => console.log(`🗺️  ${n} provincias recolocadas en el mapa.`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
