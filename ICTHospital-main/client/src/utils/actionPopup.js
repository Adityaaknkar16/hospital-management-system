const listeners = new Set();
const confirmListeners = new Set();
const recentKeys = new Map();

const DEDUPE_MS = 500;

export const emitPopup = ({
  variant = 'info',
  title = '',
  message = '',
  duration,
} = {}) => {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) return null;

  const key = `${variant}:${cleanMsg}`;
  const now = Date.now();
  const lastAt = recentKeys.get(key);
  if (lastAt && now - lastAt < DEDUPE_MS) {
    return null;
  }
  recentKeys.set(key, now);

  if (recentKeys.size > 40) {
    for (const [k, t] of recentKeys.entries()) {
      if (now - t > 2000) recentKeys.delete(k);
    }
  }

  const defaultTitle =
    variant === 'success'
      ? 'Action Successful'
      : variant === 'error'
      ? 'Action Failed'
      : variant === 'warning'
      ? 'Attention Required'
      : 'Notice';

  const defaultDuration = variant === 'error' ? 6000 : 4200;

  const payload = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    variant,
    title: String(title || defaultTitle).trim(),
    message: cleanMsg,
    duration: Number.isFinite(duration) ? duration : defaultDuration,
  };

  listeners.forEach((cb) => {
    try {
      cb(payload);
    } catch (_) {
      // Ignore listener error
    }
  });

  return payload.id;
};

export const notifySuccess = (message, title = 'Action Successful') =>
  emitPopup({ variant: 'success', title, message });

export const notifyError = (message, title = 'Action Failed') =>
  emitPopup({ variant: 'error', title, message });

export const notifyWarning = (message, title = 'Attention Required') =>
  emitPopup({ variant: 'warning', title, message });

export const notifyInfo = (message, title = 'Notice') =>
  emitPopup({ variant: 'info', title, message });

export const popupApiError = (err, fallbackMessage = 'Action failed') => {
  if (err?._toastShown) return null;
  const msg =
    err?.parsedMessage ||
    err?.response?.data?.message ||
    err?.message ||
    fallbackMessage;
  return notifyError(msg);
};

export const subscribePopups = (listener) => {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const confirmAction = ({
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
} = {}) =>
  new Promise((resolve) => {
    if (confirmListeners.size === 0) {
      resolve(false);
      return;
    }
    const request = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: String(title || 'Confirm Action'),
      message: String(message || 'Are you sure you want to proceed?'),
      confirmText: String(confirmText || 'Confirm'),
      cancelText: String(cancelText || 'Cancel'),
      variant: ['danger', 'warning', 'primary'].includes(variant) ? variant : 'danger',
      resolve,
    };
    confirmListeners.forEach((cb) => cb(request));
  });

export const subscribeConfirm = (listener) => {
  if (typeof listener !== 'function') return () => {};
  confirmListeners.add(listener);
  return () => confirmListeners.delete(listener);
};
