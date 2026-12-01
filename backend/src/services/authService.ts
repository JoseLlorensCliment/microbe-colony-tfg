import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { getJwtSecret, JWT_EXPIRES_IN } from '../lib/config';
const SALT_ROUNDS = 10;

const USER_SELECT_FIELDS = {
  id: true,
  username: true,
  coins: true,
  gems: true,
  campResources: true,
  foodHeals: true,
  expBoosters: true,
  freePacks: true,
  hasStarterChosen: true,
  pityCounter: true,
  createdAt: true
};

export class AuthService {
  static async register(username: string, passwordPlain: string) {
    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      throw new Error('El nombre de usuario ya está registrado');
    }

    const passwordHash = await bcrypt.hash(passwordPlain, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash
      },
      select: USER_SELECT_FIELDS
    });

    const token = jwt.sign({ userId: user.id, username: user.username }, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });

    return { user, token };
  }

  static async login(username: string, passwordPlain: string) {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      throw new Error('Credenciales inválidas');
    }

    const isPasswordValid = await bcrypt.compare(passwordPlain, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Credenciales inválidas');
    }

    const token = jwt.sign({ userId: user.id, username: user.username }, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });

    return {
      user: {
        id: user.id,
        username: user.username,
        coins: user.coins,
        gems: user.gems,
        campResources: user.campResources,
        foodHeals: user.foodHeals,
        expBoosters: user.expBoosters,
        freePacks: user.freePacks,
        hasStarterChosen: user.hasStarterChosen,
        pityCounter: user.pityCounter
      },
      token
    };
  }

  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: USER_SELECT_FIELDS
    });
    if (!user) {
      throw new Error('Usuario no encontrado');
    }
    return user;
  }
}
