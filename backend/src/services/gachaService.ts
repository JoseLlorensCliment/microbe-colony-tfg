import { Rarity } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { RewardFormula } from './rewardFormula';
import { GEMS_PER_MAXED_DUPLICATE, MAX_STARS } from './ascension';

/** EXP extra que recibe un monstruo al obtener un duplicado suyo */
export const DUPLICATE_BONUS_EXP = 60;

export interface GachaPullResult {
  obtainedCharacter: {
    id: string;
    name: string;
    rarity: string;
    diseaseType: string;
    description: string | null;
    baseAttack: number;
    baseDefense: number;
    baseSpeed: number;
  };
  isDuplicate: boolean;
  currentDuplicatesCount: number;
  /** Qué se obtuvo por el duplicado: un fragmento de ascensión o gemas si ya tenía ★5 */
  duplicateReward: { type: 'fragment' | 'gems'; amount: number } | null;
  paymentMethod: 'free_pack' | 'gems' | 'coins';
  remainingCoins: number;
  remainingGems: number;
  remainingFreePacks: number;
  pityCounter: number;
  inventoryItemId: string;
  seed: string;
}

export class GachaService {
  private static GEM_COST = 50;
  private static COIN_COST = 250;
  static readonly SOFT_PITY_THRESHOLD = 45;
  static readonly HARD_PITY_THRESHOLD = 75;

  /**
   * Algoritmo RNG Ponderado con soporte para Soft Pity y Hard Pity.
   */
  static selectWeightedRandomItem<T extends { id: string; rarity: Rarity; weight: number }>(
    items: T[],
    currentPity: number,
    rng: () => number = Math.random
  ): T {
    // 1. Hard Pity (Garantía de Legendario)
    if (currentPity >= GachaService.HARD_PITY_THRESHOLD - 1) {
      const legendaries = items.filter((item) => item.rarity === Rarity.LEGENDARY);
      if (legendaries.length > 0) {
        const randomIndex = Math.floor(rng() * legendaries.length);
        return legendaries[randomIndex];
      }
    }

    // 2. Soft Pity
    let softPityMultiplier = 1;
    if (currentPity >= GachaService.SOFT_PITY_THRESHOLD) {
      const extraPity = currentPity - GachaService.SOFT_PITY_THRESHOLD + 1;
      softPityMultiplier = 1 + extraPity * 3.0;
    }

    const modifiedItems = items.map((item) => {
      const weight = item.rarity === Rarity.LEGENDARY ? item.weight * softPityMultiplier : item.weight;
      return { ...item, effectiveWeight: weight };
    });

    const totalWeight = modifiedItems.reduce((sum, item) => sum + item.effectiveWeight, 0);
    const randomValue = rng() * totalWeight;

    let cumulativeWeight = 0;
    for (const item of modifiedItems) {
      cumulativeWeight += item.effectiveWeight;
      if (randomValue <= cumulativeWeight) {
        return item;
      }
    }

    return modifiedItems[modifiedItems.length - 1];
  }

  /**
   * Ejecuta tirada de Gacha atómica con soporte para Sobres Gratis de Mundos, Gemas o Monedas.
   */
  static async pullGacha(userId: string, preferredPayment?: 'free_pack' | 'gems' | 'coins'): Promise<GachaPullResult> {
    const catalog = await prisma.characterCatalog.findMany({
      where: { weight: { gt: 0 } }
    });
    if (!catalog || catalog.length === 0) {
      throw new Error('El catálogo de personajes está vacío. No se pueden realizar invocaciones.');
    }

    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        throw new Error('Usuario no encontrado.');
      }

      // Determinar método de pago con prioridad: Sobre Gratis > Gemas > Monedas
      let method: 'free_pack' | 'gems' | 'coins' = 'free_pack';
      let userUpdateData: any = {};

      if (user.freePacks > 0 && (!preferredPayment || preferredPayment === 'free_pack')) {
        method = 'free_pack';
        userUpdateData = { freePacks: { decrement: 1 } };
      } else if (preferredPayment === 'gems' || (user.gems >= GachaService.GEM_COST && preferredPayment !== 'coins')) {
        if (user.gems < GachaService.GEM_COST) {
          throw new Error(`Gemas insuficientes. Necesitas ${GachaService.GEM_COST} gemas para abrir un sobre.`);
        }
        method = 'gems';
        userUpdateData = { gems: { decrement: GachaService.GEM_COST } };
      } else {
        if (user.coins < GachaService.COIN_COST) {
          throw new Error(`Monedas insuficientes. Necesitas ${GachaService.COIN_COST} monedas para abrir un sobre.`);
        }
        method = 'coins';
        userUpdateData = { coins: { decrement: GachaService.COIN_COST } };
      }

      // Selección probabilística ponderada con Pity
      const selectedCharacter = GachaService.selectWeightedRandomItem(catalog, user.pityCounter);
      const isLegendary = selectedCharacter.rarity === Rarity.LEGENDARY;

      const newPityCounter = isLegendary ? 0 : user.pityCounter + 1;
      userUpdateData.pityCounter = newPityCounter;

      let updatedUser = await tx.user.update({
        where: { id: userId },
        data: userUpdateData
      });

      // Manejo de Duplicados o Nueva Unidad
      const existingInventoryUnit = await tx.userInventory.findFirst({
        where: {
          userId,
          characterId: selectedCharacter.id
        }
      });

      let inventoryItemId: string;
      let isDuplicate = false;
      let currentDuplicatesCount = 0;
      let duplicateReward: GachaPullResult['duplicateReward'] = null;
      let seed = '';

      if (existingInventoryUnit) {
        isDuplicate = true;
        const maxed = existingInventoryUnit.stars >= MAX_STARS;

        // EXP extra por duplicado, aplicando las subidas de nivel que correspondan
        const levelResult = RewardFormula.processExperienceGain(
          {
            attack: selectedCharacter.baseAttack,
            defense: selectedCharacter.baseDefense,
            speed: selectedCharacter.baseSpeed,
            maxHp: selectedCharacter.maxHp
          },
          existingInventoryUnit.level,
          existingInventoryUnit.experience,
          DUPLICATE_BONUS_EXP,
          existingInventoryUnit.currentHp
        );

        const updatedUnit = await tx.userInventory.update({
          where: { id: existingInventoryUnit.id },
          data: {
            // Con ★5 ya no hacen falta fragmentos: el duplicado se convierte en gemas
            ...(maxed ? {} : { duplicates: { increment: 1 } }),
            level: levelResult.newLevel,
            experience: levelResult.newExperience,
            maxHp: levelResult.newMaxHp,
            currentHp: levelResult.newCurrentHp
          }
        });
        if (maxed) {
          updatedUser = await tx.user.update({
            where: { id: userId },
            data: { gems: { increment: GEMS_PER_MAXED_DUPLICATE } }
          });
          duplicateReward = { type: 'gems', amount: GEMS_PER_MAXED_DUPLICATE };
        } else {
          duplicateReward = { type: 'fragment', amount: 1 };
        }
        inventoryItemId = updatedUnit.id;
        currentDuplicatesCount = updatedUnit.duplicates;
        seed = updatedUnit.seed;
      } else {
        seed = `seed-${selectedCharacter.diseaseType.toLowerCase()}-${Math.random().toString(36).substring(2, 10)}`;
        const newUnit = await tx.userInventory.create({
          data: {
            userId,
            characterId: selectedCharacter.id,
            level: 1,
            experience: 0,
            currentHp: selectedCharacter.maxHp,
            maxHp: selectedCharacter.maxHp,
            duplicates: 0,
            seed
          }
        });
        inventoryItemId = newUnit.id;
        currentDuplicatesCount = 0;
      }

      return {
        obtainedCharacter: {
          id: selectedCharacter.id,
          name: selectedCharacter.name,
          rarity: selectedCharacter.rarity,
          diseaseType: selectedCharacter.diseaseType,
          description: selectedCharacter.description,
          baseAttack: selectedCharacter.baseAttack,
          baseDefense: selectedCharacter.baseDefense,
          baseSpeed: selectedCharacter.baseSpeed
        },
        isDuplicate,
        currentDuplicatesCount,
        duplicateReward,
        paymentMethod: method,
        remainingCoins: updatedUser.coins,
        remainingGems: updatedUser.gems,
        remainingFreePacks: updatedUser.freePacks,
        pityCounter: updatedUser.pityCounter,
        inventoryItemId,
        seed
      };
    });
  }
}
