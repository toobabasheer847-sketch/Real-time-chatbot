import axios from 'axios';

import { API_BASE_URL, TOKEN_KEY, USER_KEY } from '../config';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      const path = window.location.pathname;
      const isPublicAuth =
        path.includes('/login') ||
        path.includes('/signup') ||
        path.includes('/setup-password');
      if (!isPublicAuth) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export default api;
