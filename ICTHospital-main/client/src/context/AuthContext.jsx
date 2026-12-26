import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('icthospital_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const token = localStorage.getItem('icthospital_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me', { skipErrorToast: true });
        if (res.data.success) {
          setUser(res.data.user);
          localStorage.setItem('icthospital_user', JSON.stringify(res.data.user));
        }
      } catch (err) {
        setUser(null);
        localStorage.removeItem('icthospital_token');
        localStorage.removeItem('icthospital_user');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const login = async (loginId, password) => {
    const res = await api.post('/auth/login', { login: loginId, password });
    if (res.data.success) {
      localStorage.setItem('icthospital_token', res.data.token);
      localStorage.setItem('icthospital_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      return res.data;
    }
  };

  const setAuthUser = (token, user) => {
    localStorage.setItem('icthospital_token', token);
    localStorage.setItem('icthospital_user', JSON.stringify(user));
    setUser(user);
  };

  const logout = () => {
    localStorage.removeItem('icthospital_token');
    localStorage.removeItem('icthospital_user');
    setUser(null);
    window.location.href = '/login';
  };

  const hasPermission = (permission) => {
    if (!user) return false;
    if (user.group === 'admin') return true;
    if (!user.permissions || !Array.isArray(user.permissions)) return false;

    const formatted = permission.toLowerCase().replace(/ /g, '_');
    return user.permissions.some(p => p.toLowerCase().replace(/ /g, '_') === formatted || p === '*');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, hasPermission, setAuthUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

