import './lib/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import apiRouter from './routes/api';
import { getCorsOrigins, getTrustProxy } from './lib/config';
import { createRateLimiters, DEFAULT_RATE_LIMITS, errorHandler, notFoundHandler, RateLimitOptions } from './middlewares/security';

export interface AppOptions {
  rateLimits?: Partial<RateLimitOptions>;
}

/* Aplicación Express sin `listen`, para poder levantarla en los tests de integración */
export function createApp(options: AppOptions = {}) {
  const app = express();
  const limiters = createRateLimiters({ ...DEFAULT_RATE_LIMITS, ...options.rateLimits });

  // Detrás de nginx la IP real del cliente llega en X-Forwarded-For
  app.set('trust proxy', getTrustProxy());

  // Cabeceras de seguridad HTTP (nosniff, frameguard, HSTS, oculta X-Powered-By...)
  app.use(helmet());

  // Solo los orígenes configurados en CORS_ORIGINS pueden llamar a la API desde otro dominio
  app.use(cors({ origin: getCorsOrigins() }));

  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });

  // Limitación de peticiones: general y específica para rutas sensibles o costosas
  app.use('/api/v1', limiters.api);
  app.post('/api/v1/auth/login', limiters.login);
  app.post('/api/v1/auth/register', limiters.register);
  app.post('/api/v1/chat/:unitId/send', limiters.chat);

  app.use('/api/v1', apiRouter);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
