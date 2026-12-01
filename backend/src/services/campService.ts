import { prisma } from '../lib/prisma';
import { elapsedMinutesSince, pendingProduction, upgradeCost } from './campFormula';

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
        const { resources: upgradeCostResources, coins: upgradeCostCoins } = upgradeCost(catalog, level);

        // Calcular producción acumulada desde la última recolección
        const elapsedMinutes = elapsedMinutesSince(userB.lastCollectedAt, now);
        const { coins: pendingCoins, resources: pendingResources, food: pendingFood } = pendingProduction(
          catalog.type,
          level,
          elapsedMinutes
        );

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

      const { resources: costResources, coins: costCoins } = upgradeCost(userB.building, userB.level);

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
      const elapsedMinutes = elapsedMinutesSince(userB.lastCollectedAt, now);
      const { coins: addCoins, resources: addResources, food: addFood } = pendingProduction(
        userB.building.type,
        userB.level,
        elapsedMinutes
      );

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
