import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  Calendar,
  BedDouble,
  DollarSign,
  Activity,
  ArrowRight,
  PlusCircle,
  FileText,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();

  if (user?.group === 'patient') {
    return <Navigate to="/portal" replace />;
  }

  const [stats, setStats] = useState({
    patients: 0,
    appointments: 0,
    bedsOccupied: 0,
    totalBeds: 0,
    revenue: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [pharmacyAlerts, setPharmacyAlerts] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const today = new Date().toISOString().split('T')[0];
        const [patientsRes, apptsRes, bedsRes, accountingRes, medAlertRes] = await Promise.all([
          api.get('/patients?limit=5'),
          api.get(`/appointments?date=${today}`),
          api.get('/reports/occupancy'),
          api.get('/accounting/summary'),
          api.get('/medicines/alerts').catch(() => null),
        ]);

        setStats({
          patients: patientsRes.data.pagination?.total || 0,
          appointments: apptsRes.data.count || 0,
          bedsOccupied: bedsRes.data.occupiedBeds || 0,
          totalBeds: bedsRes.data.totalBeds || 0,
          revenue: accountingRes.data.data?.totalRevenue || 0,
        });

        setRecentAppointments(apptsRes.data.data.slice(0, 5));
        if (medAlertRes?.data?.success) {
          setPharmacyAlerts(medAlertRes.data);
        }
      } catch (err) {
        console.error('Error fetching dashboard metrics', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.firstname}!</h1>
          <p className="page-subtitle">Hospital Operations & Activity Overview</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/opd-queue" className="btn btn-primary btn-sm">
            <Activity size={16} />
            <span>OPD Queue</span>
          </Link>
          <Link to="/patients" className="btn btn-secondary btn-sm">
            <UserPlus size={16} />
            <span>New Patient</span>
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-icon blue">
            <Users size={24} />
          </div>
          <div>
            <div className="stat-label">Registered Patients</div>
            <div className="stat-value">{stats.patients}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon amber">
            <Calendar size={24} />
          </div>
          <div>
            <div className="stat-label">Appointments Today</div>
            <div className="stat-value">{stats.appointments}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <BedDouble size={24} />
          </div>
          <div>
            <div className="stat-label">Bed Occupancy</div>
            <div className="stat-value">{stats.bedsOccupied} / {stats.totalBeds}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">
            <DollarSign size={24} />
          </div>
          <div>
            <div className="stat-label">Total Collections</div>
            <div className="stat-value">${stats.revenue.toLocaleString()}</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Today's Appointment Schedule</h2>
            <Link to="/appointments" className="btn btn-secondary btn-sm">
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Slot / Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAppointments.length > 0 ? (
                  recentAppointments.map((appt) => (
                    <tr key={appt._id}>
                      <td>
                        <span style={{ fontWeight: 700, color: '#0284c7' }}>
                          {appt.token_no ? `#${appt.token_no}` : '-'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{appt.patient?.name || appt.patient_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{appt.patient?.phone}</div>
                      </td>
                      <td>{appt.doctor?.name || appt.doctor_name}</td>
                      <td>{appt.time_slot || appt.s_time || 'Walk-in'}</td>
                      <td>
                        <span className={`badge ${
                          appt.status === 'completed' ? 'badge-success' :
                          appt.status === 'in consultation' ? 'badge-info' :
                          appt.status === 'arrived' ? 'badge-warning' : 'badge-secondary'
                        }`}>
                          {appt.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No appointments scheduled for today yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Quick Actions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Link to="/patients" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <PlusCircle size={18} color="#0284c7" />
              <span>Register Walk-in Patient</span>
            </Link>
            <Link to="/appointments" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <Calendar size={18} color="#d97706" />
              <span>Schedule Doctor Visit</span>
            </Link>
            <Link to="/beds" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <BedDouble size={18} color="#16a34a" />
              <span>Admit to Inpatient Ward</span>
            </Link>
            <Link to="/prescriptions" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <FileText size={18} color="#8b5cf6" />
              <span>Write Clinical Prescription</span>
            </Link>
            <Link to="/invoices" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <DollarSign size={18} color="#0284c7" />
              <span>Raise Patient Invoice</span>
            </Link>
          </div>
        </div>
      </div>

      {pharmacyAlerts && (
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertTriangle size={18} color="#d97706" />
              <span>Pharmacy Low-Stock &amp; Near-Expiry Alerts</span>
            </h2>
            <Link to="/pharmacy" className="btn btn-secondary btn-sm">
              <span>Open Pharmacy</span>
              <ArrowRight size={14} />
            </Link>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
            <span className="badge badge-danger">Low Stock: {pharmacyAlerts.counts?.lowStock || 0}</span>
            <span className="badge badge-danger">Out of Stock: {pharmacyAlerts.counts?.outOfStock || 0}</span>
            <span className="badge badge-warning">Near Expiry ({pharmacyAlerts.expiryWindowDays || 60}d): {pharmacyAlerts.counts?.nearExpiry || 0}</span>
            <span className="badge badge-secondary">Expired: {pharmacyAlerts.counts?.expired || 0}</span>
          </div>
          {(pharmacyAlerts.data?.lowStock?.length > 0 || pharmacyAlerts.data?.nearExpiry?.length > 0 || pharmacyAlerts.data?.expired?.length > 0) ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
              {pharmacyAlerts.data.lowStock.slice(0, 4).map((m) => (
                <div key={`low-${m._id}`} style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', fontSize: '0.84rem' }}>
                  <div style={{ fontWeight: 700, color: '#b91c1c' }}>{m.name}</div>
                  <div style={{ color: '#64748b' }}>
                    Stock: <strong>{m.quantity}</strong> (Reorder level: {m.reorder_level ?? 10})
                  </div>
                </div>
              ))}
              {pharmacyAlerts.data.nearExpiry.slice(0, 4).map((m) => (
                <div key={`exp-${m._id}`} style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid #fde68a', backgroundColor: '#fffbeb', fontSize: '0.84rem' }}>
                  <div style={{ fontWeight: 700, color: '#92400e' }}>{m.name}</div>
                  <div style={{ color: '#64748b' }}>
                    Expires: <strong>{m.e_date}</strong> ({m.quantity} units left)
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: '#15803d', fontSize: '0.88rem' }}>All pharmacy inventory items are above reorder level and within shelf life.</div>
          )}
        </div>
      )}
    </div>
  );
};

export default Dashboard;

