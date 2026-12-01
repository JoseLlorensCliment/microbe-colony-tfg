import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { GeminiChatService } from '../services/geminiChatService';

export class ChatController {
  static async getHistory(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;
      if (!userId || !unitId) return res.status(400).json({ error: 'unitId requerido' });

      const history = await GeminiChatService.getHistory(userId, unitId);
      return res.status(200).json({ data: history });
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Error al obtener historial' });
    }
  }

  static async sendMessage(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;
      const { message } = req.body;

      if (!userId || !unitId || !message || typeof message !== 'string') {
        return res.status(400).json({ error: 'unitId y mensaje son requeridos' });
      }

      const result = await GeminiChatService.sendMessage(userId, unitId, message);
      return res.status(200).json({ data: result });
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Error al procesar mensaje' });
    }
  }
}
