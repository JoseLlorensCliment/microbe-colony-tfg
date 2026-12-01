import { prisma } from '../lib/prisma';

export class StarterService {
  static async getStarterOptions() {
    return prisma.characterCatalog.findMany({
      where: { isStarterOption: true },
      select: {
        id: true,
        name: true,
        rarity: true,
        diseaseType: true,
        description: true,
        baseAttack: true,
        baseDefense: true,
        baseSpeed: true,
        maxHp: true
      }
    });
  }

  static async selectStarter(userId: string, characterId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    if (user.hasStarterChosen) {
      throw new Error('Ya has seleccionado tu monstruo inicial previamente');
    }

    const character = await prisma.characterCatalog.findUnique({ where: { id: characterId } });
    if (!character || !character.isStarterOption) {
      throw new Error('El monstruo seleccionado no es una opción inicial válida');
    }

    // La pantalla de selección pinta cada opción con su nombre como semilla:
    // usamos la misma para que el monstruo elegido conserve exactamente su aspecto.
    const proceduralSeed = character.name;

    return await prisma.$transaction(async (tx) => {
      // 1. Asignar unidad starter
      const newUnit = await tx.userInventory.create({
        data: {
          userId,
          characterId,
          level: 1,
          experience: 0,
          currentHp: character.maxHp,
          maxHp: character.maxHp,
          seed: proceduralSeed
        },
        include: {
          character: true
        }
      });

      // 2. Marcar starter como elegido y regalar 1 sobre inicial
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          hasStarterChosen: true,
          freePacks: { increment: 1 }
        },
        select: {
          id: true,
          username: true,
          coins: true,
          gems: true,
          campResources: true,
          foodHeals: true,
          expBoosters: true,
          freePacks: true,
          hasStarterChosen: true
        }
      });

      // 3. Desbloquear progreso en Mundo 1
      const world1 = await tx.world.findFirst({ where: { order: 1 } });
      if (world1) {
        await tx.userWorldProgress.upsert({
          where: {
            userId_worldId: {
              userId,
              worldId: world1.id
            }
          },
          create: {
            userId,
            worldId: world1.id,
            unlocked: true,
            currentMissionOrder: 1,
            completed: false
          },
          update: {
            unlocked: true
          }
        });
      }

      // 4. Inicializar edificios de campamento para el nuevo jugador
      const catalogs = await tx.buildingCatalog.findMany();
      for (const cat of catalogs) {
        await tx.userBuilding.upsert({
          where: {
            userId_buildingId: {
              userId,
              buildingId: cat.id
            }
          },
          create: {
            userId,
            buildingId: cat.id,
            level: 1,
            lastCollectedAt: new Date()
          },
          update: {}
        });
      }

      return {
        message: 'Monstruo inicial seleccionado correctamente y campamento desbloqueado.',
        unit: newUnit,
        user: updatedUser
      };
    });
  }
}
