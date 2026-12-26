import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X, HelpCircle } from 'lucide-react';
import {
  subscribePopups,
  subscribeConfirm,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo,
  confirmAction,
} from '../utils/actionPopup';

const ToastContext = createContext(null);

const supportsNativePopover = () =>
  typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [confirmQueue, setConfirmQueue] = useState([]);

  const regionRef = useRef(null);
  const confirmDialogRef = useRef(null);
  const confirmTitleId = useId();
  const confirmDescId = useId();
  const timersRef = useRef(new Map());
  const pausedIdsRef = useRef(new Set());

  const activeConfirm = confirmQueue[0] || null;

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
    const unsubPopups = subscribePopups((toast) => {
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

    const unsubConfirm = subscribeConfirm((req) => {
      setConfirmQueue((prev) => [...prev, req]);
    });

    return () => {
      unsubPopups();
      unsubConfirm();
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

  // Sync themed confirmation <dialog> lifecycle cleanly
  useEffect(() => {
    const dlg = confirmDialogRef.current;
    if (!dlg) return;

    if (activeConfirm && !dlg.open) {
      dlg.returnValue = '';
      dlg.showModal();
    } else if (!activeConfirm && dlg.open) {
      dlg.close();
    }
  }, [activeConfirm]);

  useEffect(() => {
    const dlg = confirmDialogRef.current;
    if (!dlg) return;

    const handleClose = () => {
      const confirmed = dlg.returnValue === 'confirm';
      dlg.returnValue = '';
      setConfirmQueue((prev) => {
        const [current, ...rest] = prev;
        if (current?.resolve) {
          current.resolve(confirmed);
        }
        return rest;
      });
    };

    dlg.addEventListener('close', handleClose);
    return () => dlg.removeEventListener('close', handleClose);
  }, []);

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
        return <CheckCircle2 size={18} color="#16a34a" aria-hidden="true" />;
      case 'error':
        return <XCircle size={18} color="#dc2626" aria-hidden="true" />;
      case 'warning':
        return <AlertTriangle size={18} color="#d97706" aria-hidden="true" />;
      default:
        return <Info size={18} color="#0284c7" aria-hidden="true" />;
    }
  };

  const tagFor = (variant) => {
    switch (variant) {
      case 'success':
        return 'Success';
      case 'error':
        return 'Failed';
      case 'warning':
        return 'Warning';
      default:
        return 'Notice';
    }
  };

  const confirmIconFor = (variant) => {
    if (variant === 'danger') return <XCircle size={22} color="#dc2626" aria-hidden="true" />;
    if (variant === 'warning') return <AlertTriangle size={22} color="#d97706" aria-hidden="true" />;
    return <HelpCircle size={22} color="#0284c7" aria-hidden="true" />;
  };

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showSuccess: notifySuccess,
        showError: notifyError,
        showWarning: notifyWarning,
        showInfo: notifyInfo,
        confirm: confirmAction,
        dismissToast,
      }}
    >
      {children}

      {/* Pre-mounted polite live region fallback for screen readers */}
      <p className="visually-hidden">Action status notifications</p>
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {/* Global Action Success / Failed Toast Stack */}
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
            <div className="action-toast-icon-badge">{iconFor(toast.variant)}</div>
            <div className="action-toast-content">
              <div className="action-toast-header-row">
                <span className="action-toast-title">{toast.title}</span>
                <span className="action-toast-pill">{tagFor(toast.variant)}</span>
              </div>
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

      {/* Themed Native <dialog> Confirmation Prompt (replaces window.confirm globally) */}
      <dialog
        ref={confirmDialogRef}
        className="native-modal confirm-modal no-print"
        aria-labelledby={confirmTitleId}
        aria-describedby={confirmDescId}
        {...({ closedby: 'closerequest' })}
      >
        {activeConfirm && (
          <form method="dialog" className="confirm-modal-form">
            <div className="modal-header confirm-modal-header">
              <div className="confirm-modal-heading-group">
                <div className={`confirm-modal-icon confirm-modal-icon--${activeConfirm.variant}`}>
                  {confirmIconFor(activeConfirm.variant)}
                </div>
                <h1 id={confirmTitleId} className="confirm-modal-title">
                  {activeConfirm.title}
                </h1>
              </div>
              <button
                type="submit"
                value="cancel"
                className="action-toast-close"
                aria-label={`Close ${activeConfirm.title}`}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body confirm-modal-body">
              <p id={confirmDescId} className="confirm-modal-message">
                {activeConfirm.message}
              </p>
            </div>

            <div className="modal-footer confirm-modal-footer">
              <button
                type="submit"
                value="cancel"
                className="btn btn-secondary"
                autoFocus
              >
                {activeConfirm.cancelText}
              </button>
              <button
                type="submit"
                value="confirm"
                className={`btn ${
                  activeConfirm.variant === 'danger'
                    ? 'btn-danger'
                    : activeConfirm.variant === 'warning'
                    ? 'btn-warning'
                    : 'btn-primary'
                }`}
              >
                {activeConfirm.confirmText}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
