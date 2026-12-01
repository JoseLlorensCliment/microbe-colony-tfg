import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ShopService, ShopItemType } from '../services/shopService';
import { publicErrorMessage } from '../lib/errors';

export class ShopController {
  static async buy(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { itemType } = req.body as { itemType: ShopItemType };

      if (!userId || !itemType) {
        return res.status(400).json({ error: 'Se requiere el tipo de artículo a comprar' });
      }

      const result = await ShopService.buyItem(userId, itemType);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al procesar la compra') });
    }
  }
}
