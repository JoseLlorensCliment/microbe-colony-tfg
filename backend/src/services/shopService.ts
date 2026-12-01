import { prisma } from '../lib/prisma';
import { GachaService } from './gachaService';

export type ShopItemType = 'FOOD_HEALS' | 'EXP_BOOSTER' | 'CAMP_RESOURCES' | 'GACHA_PACK';

export class ShopService {
  static async buyItem(userId: string, itemType: ShopItemType) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    switch (itemType) {
      case 'FOOD_HEALS': {
        const cost = 100;
        if (user.coins < cost) {
          throw new Error(`Monedas insuficientes. Necesitas ${cost} monedas.`);
        }
        const updatedUser = await prisma.user.update({
          where: { id: userId },
          data: {
            coins: { decrement: cost },
            foodHeals: { increment: 1 }
          }
        });
        return {
          message: '¡Curación/Comida comprada con éxito!',
          itemType,
          user: updatedUser
        };
      }

      case 'EXP_BOOSTER': {
        const cost = 250;
        if (user.coins < cost) {
          throw new Error(`Monedas insuficientes. Necesitas ${cost} monedas.`);
        }
        const updatedUser = await prisma.user.update({
          where: { id: userId },
          data: {
            coins: { decrement: cost },
            expBoosters: { increment: 1 }
          }
        });
        return {
          message: '¡Potenciador de Experiencia (x2 XP) comprado!',
          itemType,
          user: updatedUser
        };
      }

      case 'CAMP_RESOURCES': {
        const cost = 150;
        const rewardAmount = 25;
        if (user.coins < cost) {
          throw new Error(`Monedas insuficientes. Necesitas ${cost} monedas.`);
        }
        const updatedUser = await prisma.user.update({
          where: { id: userId },
          data: {
            coins: { decrement: cost },
            campResources: { increment: rewardAmount }
          }
        });
        return {
          message: `¡+${rewardAmount} Materiales de Campamento obtenidos!`,
          itemType,
          user: updatedUser
        };
      }

      case 'GACHA_PACK': {
        const gemCost = 50;
        if (user.gems < gemCost) {
          throw new Error(`Gemas insuficientes. Necesitas ${gemCost} gemas.`);
        }

        // Descontar gemas
        await prisma.user.update({
          where: { id: userId },
          data: { gems: { decrement: gemCost } }
        });

        // Tirada Gacha instantánea (pero temporalmente acreditamos las 100 monedas que requiere gacha, o permitimos invocar)
        // Nota: para no depender del contador de monedas, le sumamos 100 monedas temporalmente y ejecutamos pullGacha
        await prisma.user.update({
          where: { id: userId },
          data: { coins: { increment: 100 } }
        });

        const gachaResult = await GachaService.pullGacha(userId);
        const finalUser = await prisma.user.findUnique({ where: { id: userId } });

        return {
          message: '¡Sobre de Monstruo abierto!',
          itemType,
          gachaResult,
          user: finalUser
        };
      }

      default:
        throw new Error('Tipo de producto no válido');
    }
  }
}
