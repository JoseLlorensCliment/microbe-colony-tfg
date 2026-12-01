import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { GachaService } from '../services/gachaService';
import { publicErrorMessage } from '../lib/errors';

export class GachaController {
  static async summon(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'No autorizado' });
      }

      const { preferredPayment } = req.body;
      const result = await GachaService.pullGacha(userId, preferredPayment);

      return res.status(200).json({
        message: 'Invocación completada con éxito',
        data: result
      });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error en la invocación') });
    }
  }
}
