import React, { useEffect, useId, useRef } from 'react';

/**
 * Accessible native <dialog> wrapper using showModal() so browser-native
 * focus containment, top-layer stacking, Esc dismissal, and inert background apply.
 */
const ModalDialog = ({ open, onClose, title, large = false, closedBy = 'any', children }) => {
  const dialogRef = useRef(null);
  const headingId = useId();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (open && !dlg.open) {
      dlg.returnValue = '';
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    const handleClose = () => {
      dlg.returnValue = '';
      if (onClose) onClose();
    };

    dlg.addEventListener('close', handleClose);

    // Light-dismiss fallback when closedby="any" is unsupported in older browsers
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e) => {
      if (closedBy === 'any' && !('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const onPointerUp = (e) => {
      if (closedBy === 'any' && !('closedBy' in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        dlg.close();
      }
      pressedOutside = false;
    };

    dlg.addEventListener('pointerdown', onPointerDown);
    dlg.addEventListener('pointerup', onPointerUp);

    return () => {
      dlg.removeEventListener('close', handleClose);
      dlg.removeEventListener('pointerdown', onPointerDown);
      dlg.removeEventListener('pointerup', onPointerUp);
    };
  }, [onClose, closedBy]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className={`native-modal ${large ? 'native-modal-lg' : ''}`}
      aria-labelledby={headingId}
      {...(closedBy ? { closedby: closedBy } : {})}
    >
      <div className="modal-header">
        <h1 id={headingId} style={{ fontSize: '1.12rem', fontWeight: 700, margin: 0 }}>
          {title}
        </h1>
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={() => dialogRef.current?.close()}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontSize: '1.35rem',
            lineHeight: 1,
            color: '#64748b',
            padding: '0.25rem 0.4rem',
          }}
        >
          &times;
        </button>
      </div>
      {children}
    </dialog>
  );
};

export default ModalDialog;

