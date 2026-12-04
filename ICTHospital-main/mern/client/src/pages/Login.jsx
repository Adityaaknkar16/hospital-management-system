import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Hospital, Lock, User, AlertCircle } from 'lucide-react';

const Login = () => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(loginId, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid username or password');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (username) => {
    setLoginId(username);
    setPassword('password123');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9', padding: '1rem' }}>
      <div style={{ maxWidth: '420px', width: '100%', backgroundColor: '#ffffff', borderRadius: '12px', padding: '2rem', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'inline-flex', padding: '0.75rem', backgroundColor: '#e0f2fe', borderRadius: '12px', color: '#0284c7', marginBottom: '0.75rem' }}>
            <Hospital size={36} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>ICTHospital</h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b' }}>Hospital Management System (MERN Stack Edition)</p>
        </div>

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#fee2e2', color: '#dc2626', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username or Email</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. admin or doctor"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-control"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '1.75rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem', textAlign: 'center' }}>
            Quick Demo Accounts (Password: password123)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin')}>Admin</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('doctor')}>Doctor</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('nurse')}>Nurse</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('receptionist')}>Receptionist</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('accountant')}>Accountant</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('pharmacist')}>Pharmacist</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('laboratorist')}>Laboratorist</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

