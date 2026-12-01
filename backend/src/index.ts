import { createApp } from './app';
import { getPort } from './lib/config';

const PORT = getPort();

createApp().listen(PORT, () => {
  console.log(`🚀 Server Backend escuchando en http://localhost:${PORT}`);
  console.log(`📡 Rutas API expuestas en http://localhost:${PORT}/api/v1`);
});
