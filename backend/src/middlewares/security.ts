import { ErrorRequestHandler, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { HttpError } from '../lib/errors';

/* Middlewares transversales de seguridad: limitación de peticiones, 404 y errores */

export interface RateLimitOptions {
  /** Peticiones por minuto y IP a toda la API */
  apiPerMinute: number;
  /** Intentos de login fallidos por IP cada 15 minutos (los correctos no cuentan) */
  failedLoginsPer15Min: number;
  /** Registros por IP cada hora */
  registrationsPerHour: number;
  /** Mensajes al chat con IA por IP y minuto (cada uno consume la API de Gemini) */
  chatMessagesPerMinute: number;
}

export const DEFAULT_RATE_LIMITS: RateLimitOptions = {
  apiPerMinute: 300,
  failedLoginsPer15Min: 10,
  registrationsPerHour: 20,
  chatMessagesPerMinute: 20
};

function limiter(windowMs: number, limit: number, message: string, skipSuccessfulRequests = false) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: message }
  });
}

export function createRateLimiters(o: RateLimitOptions) {
  return {
    api: limiter(60_000, o.apiPerMinute, 'Demasiadas peticiones. Espera un momento antes de continuar.'),
    login: limiter(
      15 * 60_000,
      o.failedLoginsPer15Min,
      'Demasiados intentos de inicio de sesión fallidos. Inténtalo de nuevo en 15 minutos.',
      true
    ),
    register: limiter(60 * 60_000, o.registrationsPerHour, 'Se han creado demasiadas cuentas desde esta conexión. Inténtalo más tarde.'),
    chat: limiter(60_000, o.chatMessagesPerMinute, 'Tu monstruo necesita descansar: espera un minuto antes de enviar más mensajes.')
  };
}

/** Respuesta JSON para rutas de la API que no existen */
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
};

/** Manejador global: cualquier error no capturado acaba aquí en vez de en la página HTML de Express */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;

  // JSON mal formado o cuerpo demasiado grande (lanzados por express.json)
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande.' });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  console.error('[error no controlado]', req.method, req.path, err);
  return res.status(500).json({ error: 'Error interno del servidor.' });
};
