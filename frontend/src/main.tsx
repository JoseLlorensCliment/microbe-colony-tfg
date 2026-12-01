import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { MonsterGallery } from './dev/MonsterGallery';
import './index.css';
import { installClickSounds } from './services/sfx';

// Sonido de videojuego en cada clic (sintetizado, ver services/sfx.ts)
installClickSounds();

// /#galeria muestra el generador procedural de monstruos sin necesidad de backend
const showGallery = window.location.hash === '#galeria';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{showGallery ? <MonsterGallery /> : <App />}</React.StrictMode>
);
