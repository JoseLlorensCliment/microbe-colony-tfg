import { Request, Response } from 'express';
import { AuthService } from '../services/authService';

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const { username, password } = req.body;
      if (!username || !password || password.length < 6) {
        return res.status(400).json({ error: 'Usuario y contraseña (min 6 caracteres) son requeridos' });
      }

      const result = await AuthService.register(username, password);
      return res.status(201).json(result);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Error en el registro' });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
      }

      const result = await AuthService.login(username, password);
      return res.json(result);
    } catch (error: any) {
      return res.status(401).json({ error: error.message || 'Error en autenticación' });
    }
  }

  static async me(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.userId;
      const user = await AuthService.getMe(userId);
      return res.json(user);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || 'Error al obtener datos del usuario' });
    }
  }
}
