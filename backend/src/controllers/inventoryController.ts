import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { InventoryService } from '../services/inventoryService';
import { publicErrorMessage } from '../lib/errors';

export class InventoryController {
  static async getInventory(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'No autorizado' });
      }

      const inventory = await InventoryService.getUserInventory(userId);
      return res.status(200).json({ data: inventory });
    } catch (error: any) {
      return res.status(500).json({ error: 'Error al recuperar inventario' });
    }
  }

  static async upgradeUnit(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;

      if (!userId || !unitId) {
        return res.status(400).json({ error: 'ID de unidad requerido' });
      }

      const result = await InventoryService.upgradeUnitLevel(userId, unitId);
      return res.status(200).json({
        message: 'Unidad mejorada con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al mejorar unidad') });
    }
  }

  static async healUnit(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;

      if (!userId || !unitId) {
        return res.status(400).json({ error: 'ID de unidad requerido' });
      }

      const result = await InventoryService.healUnit(userId, unitId);
      return res.status(200).json({
        message: 'Monstruo curado con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al curar monstruo') });
    }
  }

  static async boostExp(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;

      if (!userId || !unitId) {
        return res.status(400).json({ error: 'ID de unidad requerido' });
      }

      const result = await InventoryService.boostUnitExp(userId, unitId);
      return res.status(200).json({
        message: 'Potenciador de experiencia aplicado con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al aplicar potenciador de experiencia') });
    }
  }

  static async ascendUnit(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;
      if (!userId || !unitId) {
        return res.status(400).json({ error: 'ID de unidad requerido' });
      }

      const result = await InventoryService.ascendUnit(userId, unitId);
      return res.status(200).json({ message: 'Ascensión completada', data: result });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al ascender al monstruo') });
    }
  }
}
