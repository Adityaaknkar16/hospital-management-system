import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toastAlerts, setToastAlerts] = useState([]);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState('');

  const dismissToast = useCallback((toastKey) => {
    setToastAlerts((prev) => prev.filter((t) => t.toastKey !== toastKey));
  }, []);

  const pushToast = useCallback((notif) => {
    const toastKey = String(notif?._id || `${notif?.title || 'alert'}-${Date.now()}-${Math.random()}`);
    const item = {
      ...notif,
      toastKey,
      receivedAt: notif?.createdAt || new Date().toISOString(),
    };
    setToastAlerts((prev) => [item, ...prev.slice(0, 3)]);
    setTimeout(() => {
      setToastAlerts((prev) => prev.filter((t) => t.toastKey !== toastKey));
    }, 9000);
  }, []);

  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
  };

  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setPushSupported(supported);

    if (supported && user) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setPushSubscribed(Boolean(sub)))
        .catch(() => {});
    }
  }, [user]);

  const enableWebPush = async () => {
    if (!pushSupported) {
      setPushStatusMsg('Web Push is not supported in this browser.');
      return { ok: false, message: 'Unsupported browser' };
    }
    try {
      const perm = await window.Notification.requestPermission();
      if (perm !== 'granted') {
        setPushStatusMsg('Browser notification permission denied.');
        return { ok: false, message: 'Permission denied' };
      }

      const keyRes = await api.get('/notifications/push/vapid-public-key');
      if (!keyRes.data?.enabled || !keyRes.data?.publicKey) {
        setPushStatusMsg('In-app real-time alerts active (VAPID keys not set on server).');
        return { ok: false, message: 'VAPID not configured' };
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
        });
      }

      await api.post('/notifications/push/subscribe', sub.toJSON());
      setPushSubscribed(true);
      setPushStatusMsg('Web Push alerts enabled.');
      return { ok: true };
    } catch (err) {
      setPushStatusMsg(err.response?.data?.message || err.message || 'Unable to enable Web Push');
      return { ok: false, message: err.message };
    }
  };

  const disableWebPush = async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api.post('/notifications/push/unsubscribe', { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setPushSubscribed(false);
      setPushStatusMsg('Web Push disabled.');
    } catch (err) {
      console.error(err);
    }
  };

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications?limit=25', { skipErrorToast: true });
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      // Fail silently if offline or token expired
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const token = localStorage.getItem('icthospital_token');
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    const rawSocketUrl = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || '')
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/api$/, '');

    // Connect directly to VITE_API_URL in production (Vercel -> Render) or same-origin Vite proxy locally
    const socketConfig = {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    };
    const newSocket = rawSocketUrl ? io(rawSocketUrl, socketConfig) : io(socketConfig);

    newSocket.on('connect', () => {
      setConnected(true);
      fetchNotifications();
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    // Listen for live in-app notifications (deduplicated)
    newSocket.on('notification:new', (notif) => {
      let added = true;
      setNotifications((prev) => {
        if (notif?._id && prev.some((existing) => String(existing._id) === String(notif._id))) {
          added = false;
          return prev;
        }
        return [notif, ...prev];
      });
      if (added) {
        setUnreadCount((prev) => prev + 1);
        pushToast(notif);
      }

      // Web Notification API (browser desktop notification if permission granted)
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new window.Notification(notif.title || 'ICTHospital Alert', {
            body: notif.message,
            icon: '/favicon.ico',
          });
        } catch (e) {
          // Ignore desktop notification error
        }
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user, fetchNotifications, pushToast]);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        notifications,
        unreadCount,
        toastAlerts,
        dismissToast,
        markAsRead,
        markAllAsRead,
        fetchNotifications,
        pushSupported,
        pushSubscribed,
        pushStatusMsg,
        enableWebPush,
        disableWebPush,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export default SocketContext;

