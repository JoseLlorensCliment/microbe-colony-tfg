import { Request, Response } from 'express';
import { StarterService } from '../services/starterService';
import { publicErrorMessage } from '../lib/errors';

export class StarterController {
  static async getOptions(req: Request, res: Response) {
    try {
      const options = await StarterService.getStarterOptions();
      return res.json(options);
    } catch (error: any) {
      return res.status(500).json({ error: publicErrorMessage(error, 'Error al obtener opciones de starter') });
    }
  }

  static async select(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.userId;
      const { characterId } = req.body;

      if (!characterId) {
        return res.status(400).json({ error: 'Se requiere el ID del personaje seleccionado' });
      }

      const result = await StarterService.selectStarter(userId, characterId);
      return res.json(result);
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al seleccionar starter') });
    }
  }
}
