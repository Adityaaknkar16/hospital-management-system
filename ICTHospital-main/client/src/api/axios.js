import axios from 'axios';
import { notifySuccess, notifyError } from '../utils/actionPopup';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

const api = axios.create({
  baseURL,
});

const MUTATION_METHODS = new Set(['post', 'put', 'patch', 'delete']);

const defaultSuccessMsg = (method, url = '') => {
  if (url.includes('/auth/login')) return 'Signed in successfully.';
  if (url.includes('/auth/register-patient')) return 'Patient account created successfully.';
  if (method === 'delete') return 'Record removed successfully.';
  if (method === 'put' || method === 'patch') return 'Updated successfully.';
  return 'Action completed successfully.';
};

const shouldSkipSuccess = (config = {}) => {
  if (config.skipSuccessToast) return true;
  const method = (config.method || 'get').toLowerCase();
  if (!MUTATION_METHODS.has(method)) return true;
  const url = String(config.url || '');
  // Avoid noisy popup when clicking an individual notification bell link
  if (/\/notifications\/[^/]+\/read$/.test(url)) return true;
  return false;
};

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

api.interceptors.response.use(
  (response) => {
    if (!shouldSkipSuccess(response.config)) {
      const method = (response.config?.method || '').toLowerCase();
      const url = String(response.config?.url || '');
      const msg = response.data?.message || defaultSuccessMsg(method, url);
      notifySuccess(msg);
    }
    return response;
  },
  async (error) => {
    const status = error.response?.status;
    const config = error.config || {};
    const url = String(config.url || '');

    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('icthospital_token');
      localStorage.removeItem('icthospital_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    if (!config.skipErrorToast && !(status === 409 && error.response?.data?.duplicatePhone)) {
      let msg = error.response?.data?.message || '';
      if (!msg && error.response?.data instanceof Blob) {
        try {
          const text = await error.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) msg = parsed.message;
        } catch (_) {
          // Ignore non-JSON blob error body
        }
      }
      if (!msg) {
        msg = error.message || 'Action failed. Please try again.';
      }
      error.parsedMessage = msg;
      error._toastShown = true;

      const title =
        url.includes('/auth/login')
          ? 'Sign In Failed'
          : status === 403
          ? 'Access Restricted'
          : 'Action Failed';
      notifyError(msg, title);
    }

    return Promise.reject(error);
  }
);

export default api;

