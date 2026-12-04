import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ permission }) => {
  const { user, loading, hasPermission } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontSize: '1.1rem', color: '#64748b' }}>
        Loading ICTHospital...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Access Denied</h2>
        <p style={{ color: '#64748b', marginTop: '0.5rem' }}>
          Your current account role does not possess the <code>{permission}</code> permission required to view this module.
        </p>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;

