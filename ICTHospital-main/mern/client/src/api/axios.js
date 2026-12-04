import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

// Interceptor to inject JWT token into authorization header
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('icthospital_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor to handle unauthorized / expired tokens
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('icthospital_token');
      localStorage.removeItem('icthospital_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

