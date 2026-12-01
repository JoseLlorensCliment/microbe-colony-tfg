import { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { publicErrorMessage } from '../lib/errors';
import { z } from 'zod';

// bcrypt solo tiene en cuenta los primeros 72 bytes de la contraseña
const registerSchema = z.object({
  username: z
    .string({ required_error: 'El nombre de usuario es obligatorio' })
    .trim()
    .min(3, 'El nombre de usuario debe tener al menos 3 caracteres')
    .max(32, 'El nombre de usuario no puede superar los 32 caracteres')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'El nombre de usuario solo puede contener letras, números, guiones, puntos y guiones bajos'),
  password: z
    .string({ required_error: 'La contraseña es obligatoria' })
    .min(6, 'La contraseña debe tener al menos 6 caracteres')
    .max(72, 'La contraseña no puede superar los 72 caracteres')
});

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(72)
});

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const parsed = registerSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0].message });
      }
      const { username, password } = parsed.data;

      const result = await AuthService.register(username, password);
      return res.status(201).json(result);
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error en el registro') });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const parsed = loginSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
      }
      const { username, password } = parsed.data;

      const result = await AuthService.login(username, password);
      return res.json(result);
    } catch (error: any) {
      return res.status(401).json({ error: publicErrorMessage(error, 'Error en autenticación') });
    }
  }

  static async me(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.userId;
      const user = await AuthService.getMe(userId);
      return res.json(user);
    } catch (error: any) {
      return res.status(400).json({ error: publicErrorMessage(error, 'Error al obtener datos del usuario') });
    }
  }
}
