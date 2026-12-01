import { prisma } from '../lib/prisma';
import { RewardFormula } from './rewardFormula';
import { fighterStats } from './contagionStats';
import { loadCamp } from './contagionSetup';
import { ascensionInfo, assertCanAscend } from './ascension';

export class InventoryService {
  /**
   * Obtiene el inventario completo del usuario calculando estadísticas escaladas por nivel y equipamiento.
   */
  static async getUserInventory(userId: string) {
    const inventory = await prisma.userInventory.findMany({
      where: { userId },
      include: {
        character: true,
        equippedItems: {
          include: { item: true }
        }
      },
      orderBy: { obtainedAt: 'desc' }
    });
    const camp = await loadCamp(prisma as any, userId);

    return inventory.map((item) => {
      // Estadísticas del combate Contagio (PV y daño pequeños)
      const combat = fighterStats(
        {
          level: item.level,
          rarity: item.character.rarity,
          baseAttack: item.character.baseAttack,
          baseSpeed: item.character.baseSpeed,
          diseaseType: item.character.diseaseType,
          currentHp: item.currentHp,
          maxHp: item.maxHp,
          items: item.equippedItems.map((e) => e.item),
          stars: item.stars
        },
        camp
      );
      // Escalado de estadísticas por nivel: statBase * (1 + (level - 1) * 0.12)
      const levelMultiplier = 1 + (item.level - 1) * 0.12;

      let bonusAttack = 0;
      let bonusDefense = 0;
      let bonusHp = 0;

      for (const eq of item.equippedItems) {
        bonusAttack += eq.item.bonusAttack;
        bonusDefense += eq.item.bonusDefense;
        bonusHp += eq.item.bonusHp;
      }

      const totalMaxHp = item.maxHp + bonusHp;
      const totalAttack = Math.round(item.character.baseAttack * levelMultiplier) + bonusAttack;
      const totalDefense = Math.round(item.character.baseDefense * levelMultiplier) + bonusDefense;
      const totalSpeed = Math.round(item.character.baseSpeed * levelMultiplier);

      const expNeededNext = RewardFormula.expForNextLevel(item.level);

      return {
        id: item.id,
        characterId: item.characterId,
        name: item.character.name,
        rarity: item.character.rarity,
        diseaseType: item.character.diseaseType,
        description: item.character.description,
        level: item.level,
        experience: item.experience,
        expNeededNext,
        currentHp: item.currentHp,
        maxHp: totalMaxHp,
        baseMaxHp: item.maxHp,
        expMultiplierNextMission: item.expMultiplierNextMission,
        duplicates: item.duplicates,
        stars: item.stars,
        ascension: ascensionInfo(item.stars, item.duplicates),
        isBusy: item.isBusy,
        seed: item.seed || item.id,
        combat,
        equippedItems: item.equippedItems.map((e) => ({
          id: e.id,
          name: e.item.name,
          type: e.item.type,
          rarity: e.item.rarity,
          bonusAttack: e.item.bonusAttack,
          bonusDefense: e.item.bonusDefense,
          bonusHp: e.item.bonusHp,
          description: e.item.description
        })),
        stats: {
          attack: totalAttack,
          defense: totalDefense,
          speed: totalSpeed,
          bonusAttack,
          bonusDefense,
          bonusHp
        },
        obtainedAt: item.obtainedAt
      };
    });
  }

  /**
   * Sube de nivel a un personaje del inventario consumiendo monedas del usuario.
   */
  static async upgradeUnitLevel(userId: string, unitId: string) {
    return await prisma.$transaction(async (tx) => {
      const unit = await tx.userInventory.findUnique({
        where: { id: unitId },
        include: {
          character: true,
          equippedItems: { include: { item: true } }
        }
      });

      if (!unit || unit.userId !== userId) {
        throw new Error('Unidad no encontrada o no pertenece al usuario');
      }

      const levelUpCost = unit.level * 150; // Coste incremental en monedas

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user || user.coins < levelUpCost) {
        throw new Error(`Monedas insuficientes. Requiere ${levelUpCost} monedas para subir a nivel ${unit.level + 1}.`);
      }

      // Descontar monedas
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { coins: { decrement: levelUpCost } }
      });

      // Incrementar nivel de la unidad y aumentar su salud máxima
      const newMaxHp = Math.round(unit.character.maxHp * (1 + unit.level * 0.12));
      const updatedUnit = await tx.userInventory.update({
        where: { id: unitId },
        data: {
          level: { increment: 1 },
          maxHp: newMaxHp,
          currentHp: newMaxHp // Curación automática al subir de nivel
        },
        include: {
          character: true,
          equippedItems: { include: { item: true } }
        }
      });

      const levelMultiplier = 1 + (updatedUnit.level - 1) * 0.12;

      let bonusAttack = 0;
      let bonusDefense = 0;
      let bonusHp = 0;
      for (const eq of updatedUnit.equippedItems) {
        bonusAttack += eq.item.bonusAttack;
        bonusDefense += eq.item.bonusDefense;
        bonusHp += eq.item.bonusHp;
      }

      return {
        unitId: updatedUnit.id,
        newLevel: updatedUnit.level,
        costPaid: levelUpCost,
        remainingCoins: updatedUser.coins,
        currentHp: updatedUnit.currentHp + bonusHp,
        maxHp: updatedUnit.maxHp + bonusHp,
        stats: {
          attack: Math.round(updatedUnit.character.baseAttack * levelMultiplier) + bonusAttack,
          defense: Math.round(updatedUnit.character.baseDefense * levelMultiplier) + bonusDefense,
          speed: Math.round(updatedUnit.character.baseSpeed * levelMultiplier)
        }
      };
    });
  }

  /**
   * Restaura la salud completa de un monstruo usando 1 comida/curación del usuario.
   */
  static async healUnit(userId: string, unitId: string) {
    return await prisma.$transaction(async (tx) => {
      const unit = await tx.userInventory.findUnique({ where: { id: unitId } });
      if (!unit || unit.userId !== userId) {
        throw new Error('Monstruo no encontrado o no pertenece al usuario');
      }

      if (unit.currentHp >= unit.maxHp) {
        throw new Error('El monstruo ya tiene la vida al máximo');
      }

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user || user.foodHeals <= 0) {
        throw new Error('No tienes curaciones/comida disponibles en tu inventario');
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { foodHeals: { decrement: 1 } }
      });

      const updatedUnit = await tx.userInventory.update({
        where: { id: unitId },
        data: { currentHp: unit.maxHp }
      });

      return {
        unitId: updatedUnit.id,
        currentHp: updatedUnit.currentHp,
        maxHp: updatedUnit.maxHp,
        remainingFoodHeals: updatedUser.foodHeals
      };
    });
  }

  /**
   * Aplica un multiplicador x2 de XP para la próxima misión consumiendo 1 potenciador.
   */
  static async boostUnitExp(userId: string, unitId: string) {
    return await prisma.$transaction(async (tx) => {
      const unit = await tx.userInventory.findUnique({ where: { id: unitId } });
      if (!unit || unit.userId !== userId) {
        throw new Error('Monstruo no encontrado o no pertenece al usuario');
      }

      if (unit.expMultiplierNextMission > 1.0) {
        throw new Error('El monstruo ya tiene un potenciador de experiencia activo');
      }

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user || user.expBoosters <= 0) {
        throw new Error('No tienes potenciadores de experiencia disponibles');
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { expBoosters: { decrement: 1 } }
      });

      const updatedUnit = await tx.userInventory.update({
        where: { id: unitId },
        data: { expMultiplierNextMission: 2.0 }
      });

      return {
        unitId: updatedUnit.id,
        expMultiplierNextMission: updatedUnit.expMultiplierNextMission,
        remainingExpBoosters: updatedUser.expBoosters
      };
    });
  }

  /**
   * Asciende un monstruo una estrella gastando duplicados (fragmentos) y monedas.
   * Las actualizaciones son condicionales (comprueban estrellas, fragmentos y monedas en el
   * propio UPDATE), así dos peticiones simultáneas no pueden gastar los mismos recursos.
   */
  static async ascendUnit(userId: string, unitId: string) {
    return await prisma.$transaction(async (tx) => {
      const unit = await tx.userInventory.findUnique({ where: { id: unitId }, include: { character: true } });
      if (!unit || unit.userId !== userId) {
        throw new Error('Unidad no encontrada o no pertenece al usuario');
      }
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('Usuario no encontrado');

      const cost = assertCanAscend(unit.stars, unit.duplicates, user.coins);

      const unitUpdate = await tx.userInventory.updateMany({
        where: { id: unitId, stars: unit.stars, duplicates: { gte: cost.fragments } },
        data: { stars: { increment: 1 }, duplicates: { decrement: cost.fragments } }
      });
      const userUpdate = await tx.user.updateMany({
        where: { id: userId, coins: { gte: cost.coins } },
        data: { coins: { decrement: cost.coins } }
      });
      if (unitUpdate.count !== 1 || userUpdate.count !== 1) {
        // Otra petición gastó los recursos a la vez: se revierte toda la transacción
        throw new Error('La ascensión no se pudo completar, inténtalo de nuevo.');
      }

      const newStars = unit.stars + 1;
      const fragments = unit.duplicates - cost.fragments;
      return {
        unitId,
        name: unit.character.name,
        stars: newStars,
        costPaid: cost,
        remainingCoins: user.coins - cost.coins,
        ascension: ascensionInfo(newStars, fragments)
      };
    });
  }
}
