import { BuildingType } from '@prisma/client';
import { prisma } from '../lib/prisma';

export class CampService {
  /**
   * Obtiene el estado del campamento, edificios del usuario y recursos acumulados para recolectar.
   */
  static async getCampOverview(userId: string) {
    const allCatalogs = await prisma.buildingCatalog.findMany();
    const userBuildings = await prisma.userBuilding.findMany({
      where: { userId },
      include: { building: true }
    });

    const now = new Date();

    const buildings = await Promise.all(
      allCatalogs.map(async (catalog) => {
        let userB = userBuildings.find((b) => b.buildingId === catalog.id);

        // Si el usuario no tiene aún registro de este edificio, crearlo en nivel 1
        if (!userB) {
          userB = await prisma.userBuilding.create({
            data: {
              userId,
              buildingId: catalog.id,
              level: 1,
              lastCollectedAt: now
            },
            include: { building: true }
          });
        }

        const level = userB.level;
        const upgradeCostResources = Math.round(catalog.baseCostResources * Math.pow(1.5, level - 1));
        const upgradeCostCoins = Math.round(catalog.baseCostCoins * Math.pow(1.5, level - 1));

        // Calcular producción acumulada desde la última recolección
        const elapsedMinutes = Math.max(0, (now.getTime() - new Date(userB.lastCollectedAt).getTime()) / (1000 * 60));

        let pendingCoins = 0;
        let pendingResources = 0;
        let pendingFood = 0;

        if (catalog.type === BuildingType.BIO_EXTRACTOR) {
          // Genera 5 recursos y 15 monedas cada 10 minutos por nivel (tope de 8 horas)
          const cycles = Math.min(48, Math.floor(elapsedMinutes / 10));
          pendingResources = cycles * 5 * level;
          pendingCoins = cycles * 15 * level;
        } else if (catalog.type === BuildingType.INFIRMARY) {
          // Genera 1 curación/ración cada 30 minutos por nivel (tope 16 horas)
          const cycles = Math.min(32, Math.floor(elapsedMinutes / 30));
          pendingFood = cycles * 1 * level;
        }

        return {
          id: userB.id,
          buildingId: catalog.id,
          name: catalog.name,
          type: catalog.type,
          description: catalog.description,
          level,
          maxLevel: catalog.maxLevel,
          upgradeCost: {
            resources: upgradeCostResources,
            coins: upgradeCostCoins
          },
          canUpgrade: level < catalog.maxLevel,
          pendingProduction: {
            coins: pendingCoins,
            resources: pendingResources,
            food: pendingFood,
            elapsedMinutes: Math.floor(elapsedMinutes)
          }
        };
      })
    );

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        coins: true,
        gems: true,
        campResources: true,
        foodHeals: true,
        expBoosters: true
      }
    });

    return {
      buildings,
      resources: user
    };
  }

  /**
   * Sube de nivel un edificio de campamento consumiendo recursos y monedas.
   */
  static async upgradeBuilding(userId: string, buildingId: string) {
    return await prisma.$transaction(async (tx) => {
      let userB = await tx.userBuilding.findFirst({
        where: { userId, buildingId },
        include: { building: true }
      });

      if (!userB) {
        userB = await tx.userBuilding.create({
          data: { userId, buildingId, level: 1 },
          include: { building: true }
        });
      }

      if (userB.level >= userB.building.maxLevel) {
        throw new Error(`El edificio '${userB.building.name}' ya se encuentra al nivel máximo (${userB.building.maxLevel}).`);
      }

      const costResources = Math.round(userB.building.baseCostResources * Math.pow(1.5, userB.level - 1));
      const costCoins = Math.round(userB.building.baseCostCoins * Math.pow(1.5, userB.level - 1));

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('Usuario no encontrado');

      if (user.campResources < costResources) {
        throw new Error(`Recursos insuficientes. Requiere ${costResources} materiales.`);
      }
      if (user.coins < costCoins) {
        throw new Error(`Monedas insuficientes. Requiere ${costCoins} monedas.`);
      }

      // Descontar costes
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          campResources: { decrement: costResources },
          coins: { decrement: costCoins }
        }
      });

      // Subir nivel
      const updatedBuilding = await tx.userBuilding.update({
        where: { id: userB.id },
        data: { level: { increment: 1 } },
        include: { building: true }
      });

      return {
        buildingId: updatedBuilding.buildingId,
        name: updatedBuilding.building.name,
        newLevel: updatedBuilding.level,
        costPaid: { resources: costResources, coins: costCoins },
        userResources: {
          campResources: updatedUser.campResources,
          coins: updatedUser.coins
        }
      };
    });
  }

  /**
   * Recolecta la producción pasiva de un edificio y reinicia el cronómetro de recolección.
   */
  static async collectProduction(userId: string, buildingId: string) {
    return await prisma.$transaction(async (tx) => {
      const userB = await tx.userBuilding.findFirst({
        where: { userId, buildingId },
        include: { building: true }
      });

      if (!userB) throw new Error('Edificio no encontrado para este usuario');

      const now = new Date();
      const elapsedMinutes = Math.max(0, (now.getTime() - new Date(userB.lastCollectedAt).getTime()) / (1000 * 60));

      let addCoins = 0;
      let addResources = 0;
      let addFood = 0;

      if (userB.building.type === BuildingType.BIO_EXTRACTOR) {
        const cycles = Math.min(48, Math.floor(elapsedMinutes / 10));
        addResources = cycles * 5 * userB.level;
        addCoins = cycles * 15 * userB.level;
      } else if (userB.building.type === BuildingType.INFIRMARY) {
        const cycles = Math.min(32, Math.floor(elapsedMinutes / 30));
        addFood = cycles * 1 * userB.level;
      }

      if (addCoins === 0 && addResources === 0 && addFood === 0) {
        throw new Error('Aún no se ha acumulado suficiente producción para recolectar.');
      }

      // Actualizar usuario
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          coins: { increment: addCoins },
          campResources: { increment: addResources },
          foodHeals: { increment: addFood }
        }
      });

      // Actualizar timestamp
      await tx.userBuilding.update({
        where: { id: userB.id },
        data: { lastCollectedAt: now }
      });

      return {
        collected: {
          coins: addCoins,
          resources: addResources,
          food: addFood
        },
        user: {
          coins: updatedUser.coins,
          campResources: updatedUser.campResources,
          foodHeals: updatedUser.foodHeals
        }
      };
    });
  }
}
