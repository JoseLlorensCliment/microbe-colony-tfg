import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { RetentionService } from '../services/retentionService';
import { publicErrorMessage } from '../lib/errors';

export class RetentionController {
  static async getDaily(req: AuthenticatedRequest, res: Response) {
    try {
      const data = await RetentionService.getDaily(req.user!.userId);
      return res.status(200).json({ data });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al consultar la recompensa diaria') });
    }
  }

  static async claimDaily(req: AuthenticatedRequest, res: Response) {
    try {
      const data = await RetentionService.claimDaily(req.user!.userId);
      return res.status(200).json({ message: 'Recompensa diaria cobrada', data });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al cobrar la recompensa diaria') });
    }
  }

  static async getOnboarding(req: AuthenticatedRequest, res: Response) {
    try {
      const data = await RetentionService.getOnboarding(req.user!.userId);
      return res.status(200).json({ data });
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al consultar los primeros pasos') });
    }
  }

  static async claimOnboarding(req: AuthenticatedRequest, res: Response) {
    try {
      const data = await RetentionService.claimOnboarding(req.user!.userId);
      return res.status(200).json({ message: 'Premio de primeros pasos cobrado', data });
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al cobrar el premio') });
    }
  }
}
