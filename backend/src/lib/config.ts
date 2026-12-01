import 'dotenv/config';

/*
 * Configuración centralizada. Se importa `dotenv/config` aquí para que el .env
 * esté cargado antes de que cualquier módulo lea una variable, y los valores se
 * leen bajo demanda para que firma y verificación de JWT usen siempre el mismo secreto.
 */

const DEV_JWT_SECRET = 'dev-only-jwt-secret-change-me';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET es obligatorio en producción');
  }
  return DEV_JWT_SECRET;
}

export const JWT_EXPIRES_IN = '24h';

export function getPort(): number {
  return Number(process.env.PORT) || 4000;
}
