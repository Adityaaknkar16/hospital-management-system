import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import {
  subscribePopups,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo,
} from '../utils/actionPopup';

const ToastContext = createContext(null);

const supportsNativePopover = () =>
  typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const regionRef = useRef(null);
  const timersRef = useRef(new Map());
  const pausedIdsRef = useRef(new Set());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    pausedIdsRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleRemoval = useCallback(
    (id, ms) => {
      if (!ms || ms <= 0) return;
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const handle = setTimeout(() => {
        if (!pausedIdsRef.current.has(id)) {
          dismissToast(id);
        }
      }, ms);
      timersRef.current.set(id, handle);
    },
    [dismissToast]
  );

  useEffect(() => {
    const unsubscribe = subscribePopups((toast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 5));
      scheduleRemoval(toast.id, toast.duration);

      const spoken = `${toast.title}. ${toast.message}`;
      setLiveAnnouncement(spoken);
      if (typeof document !== 'undefined' && typeof document.ariaNotify === 'function') {
        try {
          document.ariaNotify(spoken);
        } catch (_) {}
      }
    });

    return () => {
      unsubscribe();
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer);
      }
      timersRef.current.clear();
    };
  }, [scheduleRemoval]);

  // Promote toast stack into the native Top Layer when available so it appears above open modal dialogs
  useEffect(() => {
    const el = regionRef.current;
    if (!el || !supportsNativePopover()) return;

    if (!el.hasAttribute('popover')) {
      el.setAttribute('popover', 'manual');
    }

    try {
      if (toasts.length > 0) {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } else if (el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch (_) {
      // Fallback fixed positioning remains active
    }
  }, [toasts.length]);

  const handlePause = (id) => {
    pausedIdsRef.current.add(id);
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  };

  const handleResume = (toast) => {
    pausedIdsRef.current.delete(toast.id);
    scheduleRemoval(toast.id, 2500);
  };

  const iconFor = (variant) => {
    switch (variant) {
      case 'success':
        return <CheckCircle2 size={20} color="#16a34a" aria-hidden="true" />;
      case 'error':
        return <XCircle size={20} color="#dc2626" aria-hidden="true" />;
      case 'warning':
        return <AlertTriangle size={20} color="#d97706" aria-hidden="true" />;
      default:
        return <Info size={20} color="#0284c7" aria-hidden="true" />;
    }
  };

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showSuccess: notifySuccess,
        showError: notifyError,
        showWarning: notifyWarning,
        showInfo: notifyInfo,
        dismissToast,
      }}
    >
      {children}

      {/* Pre-mounted polite live region fallback for screen readers */}
      <p className="visually-hidden">Action status notifications</p>
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {liveAnnouncement}
      </div>

      <div
        ref={regionRef}
        role="region"
        aria-label="Action Status Popups"
        className={`action-toast-region no-print${toasts.length === 0 ? ' is-empty' : ''}`}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`action-toast-card action-toast--${toast.variant}`}
            onMouseEnter={() => handlePause(toast.id)}
            onMouseLeave={() => handleResume(toast)}
            onFocus={() => handlePause(toast.id)}
            onBlur={() => handleResume(toast)}
          >
            <div className="action-toast-icon">{iconFor(toast.variant)}</div>
            <div className="action-toast-content">
              <div className="action-toast-title">{toast.title}</div>
              <div className="action-toast-message">{toast.message}</div>
            </div>
            <button
              type="button"
              className="action-toast-close"
              aria-label="Close message"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
