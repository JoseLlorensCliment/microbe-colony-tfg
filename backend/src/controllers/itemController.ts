import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ItemService } from '../services/itemService';
import { publicErrorMessage } from '../lib/errors';

export class ItemController {
  static async getCatalog(req: AuthenticatedRequest, res: Response) {
    try {
      const items = await ItemService.getCatalog();
      return res.status(200).json({ data: items });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener catálogo de objetos') });
    }
  }

  static async getUserItems(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'No autorizado' });

      const items = await ItemService.getUserItems(userId);
      return res.status(200).json({ data: items });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener inventario de objetos') });
    }
  }

  static async buy(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { itemId } = req.body;
      if (!userId || !itemId) return res.status(400).json({ error: 'itemId es requerido' });

      const result = await ItemService.buyItem(userId, itemId);
      return res.status(200).json({
        message: 'Objeto adquirido correctamente',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al comprar objeto') });
    }
  }

  static async equip(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { userItemId, unitId } = req.body;
      if (!userId || !userItemId || !unitId) {
        return res.status(400).json({ error: 'userItemId y unitId son requeridos' });
      }

      const result = await ItemService.equipItem(userId, userItemId, unitId);
      return res.status(200).json({
        message: 'Objeto equipado correctamente',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al equipar objeto') });
    }
  }

  static async unequip(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { userItemId } = req.body;
      if (!userId || !userItemId) {
        return res.status(400).json({ error: 'userItemId es requerido' });
      }

      const result = await ItemService.unequipItem(userId, userItemId);
      return res.status(200).json({
        message: 'Objeto desequipado correctamente',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al desequipar objeto') });
    }
  }
}
