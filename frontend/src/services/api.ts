import axios from 'axios';

// URL base de la API REST backend (con fallback para desarrollo o contenedor Docker via Nginx)
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor para inyectar automáticamente el Token JWT en los headers de cada petición
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('gacha_jwt_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de respuesta para manejar sesiones expiradas (HTTP 401/403)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      // Token inválido o expirado: limpiar almacenamiento local
      localStorage.removeItem('gacha_jwt_token');
    }
    return Promise.reject(error);
  }
);
