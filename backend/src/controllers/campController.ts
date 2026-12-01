import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { CampService } from '../services/campService';
import { publicErrorMessage } from '../lib/errors';

export class CampController {
  static async getOverview(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'No autorizado' });

      const overview = await CampService.getCampOverview(userId);
      return res.status(200).json({ data: overview });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener campamento') });
    }
  }

  static async upgrade(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { buildingId } = req.body;
      if (!userId || !buildingId) {
        return res.status(400).json({ error: 'buildingId es requerido' });
      }

      const result = await CampService.upgradeBuilding(userId, buildingId);
      return res.status(200).json({
        message: 'Edificio mejorado con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al mejorar edificio') });
    }
  }

  static async collect(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { buildingId } = req.body;
      if (!userId || !buildingId) {
        return res.status(400).json({ error: 'buildingId es requerido' });
      }

      const result = await CampService.collectProduction(userId, buildingId);
      return res.status(200).json({
        message: 'Producción recolectada con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al recolectar producción') });
    }
  }
}
