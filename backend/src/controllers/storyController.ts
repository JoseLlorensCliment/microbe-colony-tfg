import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { StoryService } from '../services/storyService';
import { publicErrorMessage } from '../lib/errors';

export class StoryController {
  static async getUserWorlds(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'No autorizado' });

      const worlds = await StoryService.getUserWorlds(userId);
      return res.status(200).json({ data: worlds });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener mundos') });
    }
  }
}
