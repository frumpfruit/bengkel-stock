import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'bengkel_stock_token';
export const USER_STORAGE_KEY = 'bengkel_stock_user';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Bearer token from localStorage on every outgoing request
apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // ignore storage errors
  }
  return config;
});

// Normalize API errors into user-friendly Indonesian messages
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMsg = error.response?.data?.message;
    const isNetwork = !error.response;
    const userMessage = isNetwork
      ? 'Tidak dapat terhubung ke server API. Pastikan server API berjalan (bun run api).'
      : serverMsg || error.message || 'Terjadi kesalahan pada server API.';

    error.userMessage = userMessage;
    return Promise.reject(error);
  }
);
