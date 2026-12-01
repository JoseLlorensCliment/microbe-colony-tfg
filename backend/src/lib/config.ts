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

/**
 * Orígenes autorizados para peticiones CORS (lista separada por comas en CORS_ORIGINS).
 * El frontend accede a la API por el mismo origen (proxy de Vite en desarrollo y nginx en Docker),
 * así que por defecto no se permite ningún origen externo.
 */
export function getCorsOrigins(): string[] {
  return (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/**
 * Número de proxies de confianza delante del backend (nginx en Docker = 1).
 * Necesario para que la limitación de peticiones use la IP real del cliente.
 */
export function getTrustProxy(): number {
  return Number(process.env.TRUST_PROXY) || 0;
}

export function getPort(): number {
  return Number(process.env.PORT) || 4000;
}
