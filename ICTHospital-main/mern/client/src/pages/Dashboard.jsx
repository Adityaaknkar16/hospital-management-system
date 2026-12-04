import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    patients: 0,
    appointments: 0,
    bedsOccupied: 0,
    totalBeds: 0,
    revenue: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const today = new Date().toISOString().split('T')[0];
        const [patientsRes, apptsRes, bedsRes, accountingRes] = await Promise.all([
          api.get('/patients?limit=5'),
          api.get(`/appointments?date=${today}`),
          api.get('/reports/occupancy'),
          api.get('/accounting/summary'),
        ]);

        setStats({
          patients: patientsRes.data.pagination?.total || 0,
          appointments: apptsRes.data.count || 0,
          bedsOccupied: bedsRes.data.occupiedBeds || 0,
          totalBeds: bedsRes.data.totalBeds || 0,
          revenue: accountingRes.data.data?.totalRevenue || 0,
        });

        setRecentAppointments(apptsRes.data.data.slice(0, 5));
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

      {/* Metric Cards */}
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

      {/* Main Grid: Appointments & Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }}>
        {/* Appointments Table */}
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

        {/* Quick Actions Panel */}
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
    </div>
  );
};

export default Dashboard;

