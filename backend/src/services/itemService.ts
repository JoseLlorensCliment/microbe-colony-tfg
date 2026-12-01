import { prisma } from '../lib/prisma';

export class ItemService {
  /**
   * Catálogo de todas las armas y piezas de equipamiento disponibles.
   */
  static async getCatalog() {
    return prisma.itemCatalog.findMany({
      orderBy: { priceCoins: 'asc' }
    });
  }

  /**
   * Objetos y equipamiento en posesión del usuario.
   */
  static async getUserItems(userId: string) {
    return prisma.userItem.findMany({
      where: { userId },
      include: {
        item: true,
        equippedToUnit: {
          include: { character: true }
        }
      },
      orderBy: { obtainedAt: 'desc' }
    });
  }

  /**
   * Compra un arma o pieza de equipamiento usando monedas y recursos del campamento.
   */
  static async buyItem(userId: string, itemId: string) {
    return await prisma.$transaction(async (tx) => {
      const item = await tx.itemCatalog.findUnique({ where: { id: itemId } });
      if (!item) throw new Error('El objeto no existe en el catálogo');

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('Usuario no encontrado');

      if (user.coins < item.priceCoins) {
        throw new Error(`Monedas insuficientes. Requiere ${item.priceCoins} monedas.`);
      }
      if (user.campResources < item.priceResources) {
        throw new Error(`Recursos de campamento insuficientes. Requiere ${item.priceResources} materiales.`);
      }

      // Descontar monedas y recursos
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          coins: { decrement: item.priceCoins },
          campResources: { decrement: item.priceResources }
        }
      });

      // Crear objeto en el inventario del usuario
      const newUserItem = await tx.userItem.create({
        data: {
          userId,
          itemId: item.id
        },
        include: { item: true }
      });

      return {
        purchasedItem: newUserItem,
        user: {
          coins: updatedUser.coins,
          campResources: updatedUser.campResources
        }
      };
    });
  }

  /**
   * Equipa un objeto a un monstruo del inventario.
   */
  static async equipItem(userId: string, userItemId: string, unitId: string) {
    return await prisma.$transaction(async (tx) => {
      const userItem = await tx.userItem.findUnique({
        where: { id: userItemId },
        include: { item: true }
      });

      if (!userItem || userItem.userId !== userId) {
        throw new Error('El objeto no existe o no te pertenece');
      }

      const unit = await tx.userInventory.findUnique({
        where: { id: unitId },
        include: { character: true }
      });

      if (!unit || unit.userId !== userId) {
        throw new Error('El monstruo no existe o no te pertenece');
      }

      // Si el monstruo ya tiene un objeto del mismo tipo equipado, desequiparlo primero
      const alreadyEquippedSameType = await tx.userItem.findFirst({
        where: {
          userId,
          equippedToUnitId: unitId,
          item: { type: userItem.item.type }
        }
      });

      if (alreadyEquippedSameType) {
        await tx.userItem.update({
          where: { id: alreadyEquippedSameType.id },
          data: { equippedToUnitId: null }
        });
      }

      // Equipar el nuevo objeto
      const updatedUserItem = await tx.userItem.update({
        where: { id: userItemId },
        data: { equippedToUnitId: unitId },
        include: {
          item: true,
          equippedToUnit: {
            include: { character: true }
          }
        }
      });

      return updatedUserItem;
    });
  }

  /**
   * Desequipa un objeto.
   */
  static async unequipItem(userId: string, userItemId: string) {
    const userItem = await prisma.userItem.findUnique({
      where: { id: userItemId }
    });

    if (!userItem || userItem.userId !== userId) {
      throw new Error('El objeto no existe o no te pertenece');
    }

    return prisma.userItem.update({
      where: { id: userItemId },
      data: { equippedToUnitId: null },
      include: { item: true }
    });
  }
}
