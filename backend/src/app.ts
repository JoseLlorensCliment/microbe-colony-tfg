import './lib/config';
import express from 'express';
import cors from 'cors';
import apiRouter from './routes/api';

/* Aplicación Express sin `listen`, para poder levantarla en los tests de integración */
export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api/v1', apiRouter);

  app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });

  return app;
}
