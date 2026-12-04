import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck, Clock, AlertTriangle, Info, Activity, DollarSign, BedDouble } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from 'react-router-dom';

const NotificationBell = () => {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    connected,
    pushSupported,
    pushSubscribed,
    pushStatusMsg,
    enableWebPush,
    disableWebPush,
  } = useSocket();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const getTypeIcon = (type) => {
    switch (type) {
      case 'urgent':
      case 'warning':
        return <AlertTriangle size={16} color="#dc2626" />;
      case 'clinical':
      case 'queue':
        return <Activity size={16} color="#0284c7" />;
      case 'billing':
        return <DollarSign size={16} color="#16a34a" />;
      case 'admission':
        return <BedDouble size={16} color="#8b5cf6" />;
      default:
        return <Info size={16} color="#64748b" />;
    }
  };

  const handleNotificationClick = (notif) => {
    if (!notif.read) {
      markAsRead(notif._id);
    }
    if (notif.link) {
      setOpen(false);
      navigate(notif.link);
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          position: 'relative',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: '0.5rem',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#334155',
        }}
        title={connected ? 'Real-time Alerts (Connected)' : 'Notifications (Connecting...)'}
      >
        <Bell size={20} />

        {/* Real-time connection indicator */}
        <span
          style={{
            position: 'absolute',
            bottom: '4px',
            right: '4px',
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            backgroundColor: connected ? '#16a34a' : '#cbd5e1',
          }}
        />

        {/* Unread badge count */}
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '0.65rem',
              fontWeight: 700,
              minWidth: '18px',
              height: '18px',
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
              lineHeight: 1,
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown Drawer */}
      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: '360px',
            maxWidth: '90vw',
            backgroundColor: '#ffffff',
            borderRadius: '10px',
            boxShadow: '0 12px 30px -10px rgba(0, 0, 0, 0.15), 0 4px 12px 0 rgba(0, 0, 0, 0.08)',
            border: '1px solid #e2e8f0',
            zIndex: 1000,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '0.75rem 1rem',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>Hospital Alerts</strong>
              {unreadCount > 0 && (
                <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                  {unreadCount} new
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {pushSupported && (
                <button
                  type="button"
                  onClick={() => (pushSubscribed ? disableWebPush() : enableWebPush())}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                  title={pushStatusMsg || (pushSubscribed ? 'Disable browser Web Push' : 'Enable browser Web Push')}
                >
                  {pushSubscribed ? 'Push On' : 'Enable Push'}
                </button>
              )}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#0284c7',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                  }}
                >
                  <CheckCheck size={14} />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
          </div>
          {pushStatusMsg && (
            <div style={{ padding: '0.35rem 1rem', fontSize: '0.72rem', color: '#475569', backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0' }}>
              {pushStatusMsg}
            </div>
          )}

          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {notifications.length > 0 ? (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  onClick={() => handleNotificationClick(notif)}
                  style={{
                    padding: '0.75rem 1rem',
                    borderBottom: '1px solid #f1f5f9',
                    backgroundColor: notif.read ? '#ffffff' : '#f0f9ff',
                    cursor: notif.link ? 'pointer' : 'default',
                    transition: 'background-color 0.15s ease',
                    display: 'flex',
                    gap: '0.65rem',
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{ marginTop: '2px', flexShrink: 0 }}>
                    {getTypeIcon(notif.type)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.825rem',
                        fontWeight: notif.read ? 600 : 700,
                        color: '#0f172a',
                        marginBottom: '0.15rem',
                      }}
                    >
                      {notif.title}
                    </div>
                    <div
                      style={{
                        fontSize: '0.775rem',
                        color: '#475569',
                        lineHeight: 1.35,
                        wordBreak: 'break-word',
                      }}
                    >
                      {notif.message}
                    </div>
                    <div
                      style={{
                        fontSize: '0.7rem',
                        color: '#94a3b8',
                        marginTop: '0.35rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Clock size={11} />
                      <span>{new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                No notifications right now.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;

