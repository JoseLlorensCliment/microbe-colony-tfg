import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { GeminiChatService } from '../services/geminiChatService';
import { publicErrorMessage } from '../lib/errors';

/** Longitud máxima de un mensaje al monstruo (limita el coste de cada llamada a Gemini) */
export const MAX_CHAT_MESSAGE_LENGTH = 500;

export class ChatController {
  static async getHistory(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;
      if (!userId || !unitId) return res.status(400).json({ error: 'unitId requerido' });

      const history = await GeminiChatService.getHistory(userId, unitId);
      return res.status(200).json({ data: history });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al obtener historial') });
    }
  }

  static async sendMessage(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { unitId } = req.params;
      const { message } = req.body;

      if (!userId || !unitId || !message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'unitId y mensaje son requeridos' });
      }
      if (message.length > MAX_CHAT_MESSAGE_LENGTH) {
        return res.status(400).json({ error: `El mensaje no puede superar los ${MAX_CHAT_MESSAGE_LENGTH} caracteres` });
      }

      const result = await GeminiChatService.sendMessage(userId, unitId, message);
      return res.status(200).json({ data: result });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al procesar mensaje') });
    }
  }
}
