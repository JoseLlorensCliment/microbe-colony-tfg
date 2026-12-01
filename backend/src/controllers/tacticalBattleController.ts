import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { TacticalBattleService } from '../services/tacticalBattleService';
import { publicErrorMessage } from '../lib/errors';

export class TacticalBattleController {
  static async start(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { missionId, unitIds } = req.body;
      if (!userId || !missionId) return res.status(400).json({ error: 'Identificador de misión requerido' });
      const battle = await TacticalBattleService.start(userId, missionId, unitIds);
      return res.status(201).json({ data: battle });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al iniciar el combate') });
    }
  }

  static async getActive(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'No autorizado' });
      const battle = await TacticalBattleService.getActive(userId);
      return res.status(200).json({ data: battle });
    } catch (error: any) {
      return res.status(500).json({ error: 'Error al recuperar el combate' });
    }
  }

  static async act(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { battleId } = req.params;
      if (!userId || !battleId) return res.status(400).json({ error: 'Combate no especificado' });
      const battle = await TacticalBattleService.act(userId, battleId, req.body || {});
      return res.status(200).json({ data: battle });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Acción no válida') });
    }
  }
}
