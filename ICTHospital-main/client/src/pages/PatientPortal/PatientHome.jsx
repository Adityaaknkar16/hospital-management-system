import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  CalendarPlus,
  Clock,
  Activity,
  FileText,
  FlaskConical,
  Receipt,
  User,
  Heart,
  ArrowRight,
  ShieldCheck,
  MapPin,
} from 'lucide-react';

const PatientHome = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [profileData, setProfileData] = useState(null);
  const [activeBooking, setActiveBooking] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchPortalHome = async () => {
    try {
      setLoading(true);
      const [profRes, bookingsRes] = await Promise.all([
        api.get('/portal/profile'),
        api.get('/portal/my-bookings'),
      ]);

      setProfileData(profRes.data.data);

      const today = new Date().toISOString().split('T')[0];
      const bookings = bookingsRes.data.data || [];
      const todayActive = bookings.find(
        (b) => b.date === today && ['pending', 'confirmed', 'arrived', 'in consultation', 'awaiting_reports'].includes(b.status)
      );
      setActiveBooking(todayActive || bookings[0] || null);
    } catch (err) {
      console.error('Portal home fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortalHome();
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.on('queue:updated', fetchPortalHome);
    socket.on('queue:called', fetchPortalHome);
    return () => {
      socket.off('queue:updated', fetchPortalHome);
      socket.off('queue:called', fetchPortalHome);
    };
  }, [socket]);

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading Patient Health Portal...</div>;
  }

  const patient = profileData?.patient;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.firstname}!</h1>
          <p className="page-subtitle">Personal Health Portal & Outpatient Appointment Center</p>
        </div>
        <Link to="/portal/book" className="btn btn-primary">
          <CalendarPlus size={16} />
          <span>Book Doctor Consultation</span>
        </Link>
      </div>

      {/* Patient Health ID Card */}
      {patient && (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
            color: '#ffffff',
            borderRadius: '12px',
            padding: '1.5rem',
            marginBottom: '1.5rem',
            boxShadow: '0 10px 25px -5px rgba(2, 132, 199, 0.3)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.85 }}>
                Official Hospital Health ID
              </span>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, margin: '0.25rem 0' }}>{patient.name}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.875rem', opacity: 0.95 }}>
                <span>MRN: <strong>{patient.patient_id}</strong></span>
                <span>•</span>
                <span>Blood Group: <strong>{patient.bloodgroup || 'O+'}</strong></span>
                <span>•</span>
                <span>Gender: <strong>{patient.sex}</strong></span>
                <span>•</span>
                <span>Age: <strong>{patient.age || 'N/A'} yrs</strong></span>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span className="badge" style={{ backgroundColor: '#ffffff', color: '#0284c7', fontWeight: 700 }}>
                {patient.patient_type || 'General Patient'}
              </span>
              <div style={{ fontSize: '0.75rem', marginTop: '0.5rem', opacity: 0.9 }}>
                Contact: {patient.phone || user?.phone || 'On file'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Queue / Active Token Alert Card */}
      {activeBooking && ['confirmed', 'arrived', 'in consultation'].includes(activeBooking.status) ? (
        <div
          className="card"
          style={{
            borderLeft: '5px solid #0284c7',
            backgroundColor: '#f0f9ff',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <span className="badge badge-info" style={{ textTransform: 'uppercase', fontSize: '0.7rem' }}>
                  Live Queue Token Active
                </span>
                <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Date: {activeBooking.date}</span>
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                Consultant: {activeBooking.doctor?.name || activeBooking.doctor_name}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.4rem', fontSize: '0.875rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <MapPin size={15} color="#0284c7" />
                  <strong>{activeBooking.room_number || activeBooking.doctor?.room_number || 'Room 101'}</strong>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Clock size={15} color="#0284c7" />
                  Est. Wait: <strong>{activeBooking.estimated_wait_mins || 15} mins</strong>
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Your Token #</div>
                <div
                  style={{
                    fontSize: '2rem',
                    fontWeight: 900,
                    color: '#0284c7',
                    lineHeight: 1,
                    marginTop: '0.2rem',
                  }}
                >
                  #{activeBooking.token_no || '-'}
                </div>
              </div>
              <Link to="/portal/bookings" className="btn btn-primary btn-sm">
                <span>View Details</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Quick Navigation Action Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.25rem' }}>
        <Link to="/portal/book" className="card" style={{ textDecoration: 'none', color: 'inherit', transition: 'transform 0.2s' }}>
          <div className="stat-icon blue" style={{ marginBottom: '1rem' }}>
            <CalendarPlus size={24} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.25rem' }}>Book Consultation</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Search medical specialists, check live queue estimates, and reserve clinic tokens.
          </p>
        </Link>

        <Link to="/portal/bookings" className="card" style={{ textDecoration: 'none', color: 'inherit', transition: 'transform 0.2s' }}>
          <div className="stat-icon amber" style={{ marginBottom: '1rem' }}>
            <Activity size={24} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.25rem' }}>Live Queue Tracker</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Monitor your position in line, cabin room number, and physician arrival notifications.
          </p>
        </Link>

        <Link to="/portal/prescriptions" className="card" style={{ textDecoration: 'none', color: 'inherit', transition: 'transform 0.2s' }}>
          <div className="stat-icon green" style={{ marginBottom: '1rem' }}>
            <FileText size={24} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.25rem' }}>Digital Prescriptions</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
            View doctor medication regimens, dosages, food relations, and lifestyle advice.
          </p>
        </Link>

        <Link to="/portal/lab-reports" className="card" style={{ textDecoration: 'none', color: 'inherit', transition: 'transform 0.2s' }}>
          <div className="stat-icon blue" style={{ marginBottom: '1rem' }}>
            <FlaskConical size={24} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.25rem' }}>Diagnostic Lab Reports</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Access verified pathology blood tests, cultures, and biological reference ranges.
          </p>
        </Link>

        <Link to="/invoices" className="card" style={{ textDecoration: 'none', color: 'inherit', transition: 'transform 0.2s' }}>
          <div className="stat-icon amber" style={{ marginBottom: '1rem' }}>
            <Receipt size={24} />
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.25rem' }}>Bills & Receipts</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Review itemized hospital invoices, advance deposits, and settlement payment receipts.
          </p>
        </Link>
      </div>
    </div>
  );
};

export default PatientHome;

