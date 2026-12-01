import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ExpeditionService } from '../services/expeditionService';
import { publicErrorMessage } from '../lib/errors';

export class ExpeditionController {
  static async start(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { missionId, unitId, unitIds } = req.body;

      if (!userId || !missionId) {
        return res.status(400).json({ error: 'Identificador de misión requerido' });
      }

      // Soporte para selección individual o escuadrón múltiple (hasta 3 unidades)
      const selectedIds: string[] = unitIds && Array.isArray(unitIds) && unitIds.length > 0
        ? unitIds
        : unitId ? [unitId] : [];

      if (selectedIds.length === 0) {
        return res.status(400).json({ error: 'Debes seleccionar al menos un monstruo para la expedición' });
      }

      const expedition = await ExpeditionService.startExpedition(userId, missionId, selectedIds);
      return res.status(201).json({
        message: 'Expedición iniciada correctamente',
        data: expedition
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al iniciar expedición') });
    }
  }

  static async claim(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { expeditionId } = req.params;

      if (!userId || !expeditionId) {
        return res.status(400).json({ error: 'ID de expedición requerido' });
      }

      const result = await ExpeditionService.claimReward(userId, expeditionId);
      return res.status(200).json({
        message: 'Recompensa y simulación de combate procesadas con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al reclamar recompensa') });
    }
  }

  static async getUserExpeditions(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'No autorizado' });
      }

      const expeditions = await ExpeditionService.getUserExpeditions(userId);
      return res.status(200).json({ data: expeditions });
    } catch (error: any) {
      return res.status(500).json({ error: 'Error al recuperar expediciones' });
    }
  }
}
