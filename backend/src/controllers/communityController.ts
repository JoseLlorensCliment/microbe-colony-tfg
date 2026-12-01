import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { CommunityService } from '../services/communityService';
import { isLeaderboardMetric, LEADERBOARD_METRICS } from '../services/leaderboard';
import { HttpError, publicErrorMessage } from '../lib/errors';

export class CommunityController {
  static async leaderboard(req: AuthenticatedRequest, res: Response) {
    try {
      const metric = req.query.metric ?? 'infection';
      if (!isLeaderboardMetric(metric)) {
        return res.status(400).json({ error: `Clasificación no válida. Usa: ${LEADERBOARD_METRICS.join(', ')}` });
      }
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
      const data = await CommunityService.leaderboard(metric, req.user!.userId, limit);
      return res.status(200).json({ data });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener la clasificación') });
    }
  }

  static async profile(req: AuthenticatedRequest, res: Response) {
    try {
      const { username } = req.params;
      if (!username || username.length > 64) return res.status(400).json({ error: 'Nombre de jugador no válido' });
      const data = await CommunityService.publicProfile(username);
      return res.status(200).json({ data });
    } catch (error: any) {
      if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener el perfil') });
    }
  }
}
