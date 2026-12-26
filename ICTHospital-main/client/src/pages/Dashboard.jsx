import React, { useState, useEffect, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { openAuthenticatedReportFile } from '../utils/blobFile';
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
  FlaskConical,
  Scan,
  Stethoscope,
  Bell,
  Pill,
  CheckCheck,
  Check,
  Radio,
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const {
    socket,
    connected,
    notifications = [],
    unreadCount = 0,
    markAsRead,
    markAllAsRead,
  } = useSocket();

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
  const [pharmacyReferrals, setPharmacyReferrals] = useState(null);
  const [labReport, setLabReport] = useState(null);
  const [labScope, setLabScope] = useState('auto');
  const [opdQueue, setOpdQueue] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const [patientsRes, apptsRes, bedsRes, accountingRes, medAlertRes, labReportRes, opdQueueRes, rxRes] = await Promise.all([
        api.get('/patients?limit=5', { skipErrorToast: true }).catch(() => null),
        api.get(`/appointments?date=${today}`, { skipErrorToast: true }).catch(() => null),
        api.get('/reports/occupancy', { skipErrorToast: true }).catch(() => null),
        api.get('/accounting/summary', { skipErrorToast: true }).catch(() => null),
        api.get('/medicines/alerts', { skipErrorToast: true }).catch(() => null),
        api.get('/reports/lab', { skipErrorToast: true }).catch(() => null),
        api.get('/opd/queue', { skipErrorToast: true }).catch(() => null),
        api.get('/prescriptions', { skipErrorToast: true }).catch(() => null),
      ]);

      setStats({
        patients: patientsRes?.data?.pagination?.total || 0,
        appointments: apptsRes?.data?.count || 0,
        bedsOccupied: bedsRes?.data?.occupiedBeds || 0,
        totalBeds: bedsRes?.data?.totalBeds || 0,
        revenue: accountingRes?.data?.data?.totalRevenue || 0,
      });

      setRecentAppointments((apptsRes?.data?.data || []).slice(0, 5));
      if (medAlertRes?.data?.success) {
        setPharmacyAlerts(medAlertRes.data);
      }
      if (labReportRes?.data?.success) {
        setLabReport(labReportRes.data);
      }
      if (opdQueueRes?.data?.success) {
        setOpdQueue(opdQueueRes.data.data || []);
      }
      if (rxRes?.data?.success) {
        setPharmacyReferrals(rxRes.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching dashboard metrics', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!socket) return;
    const onLiveUpdate = () => fetchDashboardData();
    socket.on('queue:updated', onLiveUpdate);
    socket.on('queue:called', onLiveUpdate);
    socket.on('lab:new_order', onLiveUpdate);
    socket.on('lab:status_changed', onLiveUpdate);
    socket.on('lab:report_ready', onLiveUpdate);
    socket.on('radiology:new_order', onLiveUpdate);
    socket.on('radiology:status_changed', onLiveUpdate);
    socket.on('prescription:new', onLiveUpdate);
    socket.on('prescription:dispensed', onLiveUpdate);
    socket.on('referral:received', onLiveUpdate);
    socket.on('notification:new', onLiveUpdate);
    return () => {
      socket.off('queue:updated', onLiveUpdate);
      socket.off('queue:called', onLiveUpdate);
      socket.off('lab:new_order', onLiveUpdate);
      socket.off('lab:status_changed', onLiveUpdate);
      socket.off('lab:report_ready', onLiveUpdate);
      socket.off('radiology:new_order', onLiveUpdate);
      socket.off('radiology:status_changed', onLiveUpdate);
      socket.off('prescription:new', onLiveUpdate);
      socket.off('prescription:dispensed', onLiveUpdate);
      socket.off('referral:received', onLiveUpdate);
      socket.off('notification:new', onLiveUpdate);
    };
  }, [socket, fetchDashboardData]);

  const effectiveLabOrders = (() => {
    if (!labReport) return [];
    const mine = labReport.doctorWorklist || [];
    const all = labReport.worklist || [];
    if (labScope === 'mine') return mine;
    if (labScope === 'all') return all;
    return mine.length > 0 ? mine : all;
  })();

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

      {/* Real-Time Notifications & Department Referrals Feed */}
      <div className="card" style={{ marginBottom: '1.25rem', borderLeft: unreadCount > 0 ? '4px solid #0284c7' : '1px solid #e2e8f0' }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <Bell size={18} color="#0284c7" />
            <h2 className="card-title" style={{ margin: 0 }}>Real-Time Department Notifications &amp; Referrals</h2>
            <span className={`badge ${connected ? 'badge-success' : 'badge-secondary'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <Radio size={11} /> {connected ? 'Live' : 'Connecting'}
            </span>
            {unreadCount > 0 && (
              <span className="badge badge-danger">{unreadCount} Unread</span>
            )}
          </div>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={markAllAsRead}>
              <CheckCheck size={14} />
              <span>Mark All Read</span>
            </button>
          )}
        </div>

        {notifications.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '280px', overflowY: 'auto' }}>
            {notifications.slice(0, 8).map((n, idx) => {
              const dept = n.metadata?.department;
              const isAppointed = Boolean(n.metadata?.appointed);
              return (
                <div
                  key={n._id || `notif-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: `1px solid ${n.read ? '#e2e8f0' : isAppointed ? '#38bdf8' : '#bae6fd'}`,
                    backgroundColor: n.read ? '#ffffff' : isAppointed ? '#f0f9ff' : '#f8fafc',
                  }}
                >
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{n.title}</strong>
                      {isAppointed && (
                        <span className="badge badge-primary">Appointed to You</span>
                      )}
                      {dept && (
                        <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                          {dept}
                        </span>
                      )}
                      {!n.read && <span className="badge badge-warning">New</span>}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#334155', marginTop: '0.2rem' }}>{n.message}</div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.15rem' }}>
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : 'Just now'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    {!n.read && n._id && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => markAsRead(n._id)}
                        title="Mark notification as read"
                      >
                        <Check size={13} />
                        <span>Read</span>
                      </button>
                    )}
                    {n.link && (
                      <Link
                        to={n.link}
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (!n.read && n._id) markAsRead(n._id);
                        }}
                      >
                        <span>Open</span>
                        <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ color: '#64748b', fontSize: '0.88rem' }}>
            All caught up. Referrals sent to Laboratory, Radiology, or Pharmacy will appear here in real time.
          </div>
        )}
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

      {labReport && (
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FlaskConical size={18} color="#0284c7" />
                <span>Doctor &amp; Hospital Lab Orders</span>
              </h2>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                <span className="badge badge-warning">Pending: {labReport.summary?.pending || 0}</span>
                <span className="badge badge-info">In Progress: {labReport.summary?.partReported || 0}</span>
                <span className="badge badge-success">Completed: {labReport.summary?.completed || 0}</span>
                {(labReport.summary?.radiologyOpen || 0) > 0 && (
                  <span className="badge badge-primary">Radiology Open: {labReport.summary.radiologyOpen}</span>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {(labReport.doctorWorklist?.length > 0 || user?.group === 'doctor') && (
                <div style={{ display: 'inline-flex', gap: '0.25rem' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${labScope !== 'all' && (labScope === 'mine' || (labReport.doctorWorklist?.length || 0) > 0) ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setLabScope('mine')}
                  >
                    My Orders ({labReport.doctorWorklist?.length || 0})
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${labScope === 'all' || (labScope === 'auto' && !(labReport.doctorWorklist?.length > 0)) ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setLabScope('all')}
                  >
                    All Hospital ({labReport.worklist?.length || 0})
                  </button>
                </div>
              )}
              <Link to="/laboratory" className="btn btn-secondary btn-sm">
                <span>Laboratory</span>
                <ArrowRight size={14} />
              </Link>
              <Link to="/radiology" className="btn btn-secondary btn-sm">
                <span>Radiology</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Patient</th>
                  <th>Checked Tests &amp; Results</th>
                  <th>Doctor / Visit</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {effectiveLabOrders.length > 0 ? (
                  effectiveLabOrders.slice(0, 10).map((order) => {
                    const patientId = order.patient?._id || order.patient;
                    const hasFile = Boolean(order.report_file?.storage_key || order.report_file_url);
                    return (
                      <tr key={order._id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0284c7' }}>{order.order_number}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{order.date}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{order.patient?.name || order.patient_name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{order.patient?.patient_id}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: '0.84rem' }}>
                            {(order.tests || []).slice(0, 3).map((t, idx) => (
                              <span key={idx}>
                                • <strong>{t.test_name}</strong>:{' '}
                                {t.result ? (
                                  <span style={{ color: '#16a34a', fontWeight: 600 }}>{t.result} {t.unit || ''}</span>
                                ) : (
                                  <span style={{ color: '#d97706' }}>{t.status || 'pending'}</span>
                                )}
                              </span>
                            ))}
                            {(order.tests || []).length > 3 && (
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>+{order.tests.length - 3} more</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div>{order.doctor?.name || order.doctor_name || '-'}</div>
                          {order.assigned_to_name && (
                            <div style={{ fontSize: '0.73rem', color: String(order.assigned_to?._id || order.assigned_to) === String(user?._id) ? '#0284c7' : '#475569', fontWeight: 600 }}>
                              {String(order.assigned_to?._id || order.assigned_to) === String(user?._id) ? '★ Assigned to You' : `Tech: ${order.assigned_to_name}`}
                            </div>
                          )}
                          {order.appointment_id?.token_no && (
                            <div style={{ fontSize: '0.75rem', color: '#0284c7' }}>
                              Token #{order.appointment_id.token_no} ({order.appointment_id.status})
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${
                            order.status === 'completed' ? 'badge-success' :
                            order.status === 'part-reported' ? 'badge-info' : 'badge-warning'
                          }`}>
                            {order.status}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem' }}>
                            {order.sample_status?.replace('_', ' ') || 'ordered'}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {hasFile && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => openAuthenticatedReportFile(`/lab/${order._id}/report-file`, order.report_file?.original_name || `${order.order_number}.pdf`).catch(() => {})}
                              >
                                Report File
                              </button>
                            )}
                            {order.appointment_id?._id && (
                              <Link to={`/consultations/visit/${order.appointment_id._id}`} className="btn btn-secondary btn-sm">
                                Consult
                              </Link>
                            )}
                            {patientId && (
                              <Link to={`/patients/${patientId}`} className="btn btn-secondary btn-sm">
                                Record
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '1.25rem' }}>
                      No laboratory orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {labReport.radiologyWorklist?.length > 0 && (
            <div style={{ marginTop: '0.9rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem' }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#334155', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Scan size={15} color="#7c3aed" />
                <span>Recent Radiology / Imaging Orders</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {labReport.radiologyWorklist.slice(0, 6).map((ro) => (
                  <Link
                    key={ro._id}
                    to="/radiology"
                    style={{
                      padding: '0.4rem 0.65rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      textDecoration: 'none',
                      color: '#1e293b',
                      backgroundColor: '#f8fafc',
                    }}
                  >
                    <strong>{ro.order_number}</strong> • {ro.patient?.name || ro.patient_name} — {ro.exam_name}{' '}
                    {ro.assigned_to_name && (
                      <span style={{ color: '#0284c7', fontSize: '0.74rem' }}>
                        ({String(ro.assigned_to?._id || ro.assigned_to) === String(user?._id) ? 'Assigned to You' : ro.assigned_to_name})
                      </span>
                    )}{' '}
                    <span className={`badge ${ro.status === 'reported' || ro.status === 'completed' ? 'badge-success' : 'badge-info'}`} style={{ marginLeft: '0.25rem' }}>
                      {ro.status}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {pharmacyReferrals && (
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Pill size={18} color="#16a34a" />
              <span>Pharmacy Referrals &amp; Incoming Prescriptions ({pharmacyReferrals.length})</span>
            </h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to="/pharmacy" className="btn btn-primary btn-sm">
                <span>Open Pharmacy</span>
                <ArrowRight size={14} />
              </Link>
              <Link to="/prescriptions" className="btn btn-secondary btn-sm">
                <span>All Rx</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          {pharmacyReferrals.length > 0 ? (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Rx #</th>
                    <th>Patient</th>
                    <th>Referring Doctor</th>
                    <th>Assigned Pharmacist</th>
                    <th>Medications</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pharmacyReferrals.slice(0, 8).map((rx) => {
                    const isMine = String(rx.assigned_to?._id || rx.assigned_to || '') === String(user?._id || '');
                    return (
                      <tr key={rx._id} style={{ backgroundColor: isMine ? '#f0fdf4' : undefined }}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0284c7' }}>{rx.rx_number || rx._id.slice(-6)}</div>
                          <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{rx.date}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{rx.patient?.name || rx.patient_name}</div>
                          <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{rx.patient?.patient_id}</div>
                        </td>
                        <td>{rx.doctor?.name || rx.doctor_name}</td>
                        <td>
                          {isMine ? (
                            <span className="badge badge-primary">★ Assigned to You</span>
                          ) : rx.assigned_to_name ? (
                            <span className="badge badge-info">{rx.assigned_to_name}</span>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Pharmacy Queue</span>
                          )}
                        </td>
                        <td style={{ fontSize: '0.82rem' }}>
                          {(rx.items || []).slice(0, 2).map((it) => it.medicine_name || it.name).join(', ')}
                          {(rx.items || []).length > 2 ? ` +${rx.items.length - 2}` : ''}
                        </td>
                        <td>
                          <span className={`badge ${
                            rx.dispense_status === 'dispensed' ? 'badge-success' :
                            rx.dispense_status === 'partially_dispensed' ? 'badge-info' : 'badge-warning'
                          }`}>
                            {rx.dispense_status || 'pending'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ color: '#64748b', fontSize: '0.88rem' }}>No pending prescriptions in the pharmacy queue yet.</div>
          )}
        </div>
      )}

      {opdQueue && (
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Stethoscope size={18} color="#0284c7" />
              <span>Live OPD Queue &amp; Ordered Tests ({opdQueue.length})</span>
            </h2>
            <Link to="/opd-queue" className="btn btn-primary btn-sm">
              <span>Manage Queue</span>
              <ArrowRight size={14} />
            </Link>
          </div>
          {opdQueue.length > 0 ? (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Patient</th>
                    <th>Doctor &amp; Room</th>
                    <th>Tests Checked</th>
                    <th>Queue Status</th>
                    <th style={{ textAlign: 'right' }}>Open</th>
                  </tr>
                </thead>
                <tbody>
                  {opdQueue.slice(0, 8).map((q) => (
                    <tr key={q._id}>
                      <td style={{ fontWeight: 700, color: '#0284c7' }}>#{q.token_no || '-'}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{q.patient?.name || q.patient_name}</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{q.patient?.patient_id}</div>
                      </td>
                      <td>
                        <div>{q.doctor?.name || q.doctor_name}</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{q.doctor?.room_number || '-'}</div>
                      </td>
                      <td>
                        {(q.lab_summary?.orderCount || 0) > 0 || (q.radiology_summary?.orderCount || 0) > 0 || (q.prescription_summary?.orderCount || 0) > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                            {(q.lab_summary?.orderCount || 0) > 0 && (
                              <span className={`badge ${q.lab_summary.hasReadyReport ? 'badge-success' : 'badge-warning'}`}>
                                Lab: {q.lab_summary.testNames.slice(0, 2).join(', ')}{q.lab_summary.testNames.length > 2 ? ` +${q.lab_summary.testNames.length - 2}` : ''} ({q.lab_summary.readyCount}/{q.lab_summary.orderCount} ready)
                              </span>
                            )}
                            {(q.radiology_summary?.orderCount || 0) > 0 && (
                              <span className="badge badge-info">
                                Rad: {q.radiology_summary.examNames.slice(0, 2).join(', ')}
                              </span>
                            )}
                            {(q.prescription_summary?.orderCount || 0) > 0 && (
                              <span className={`badge ${q.prescription_summary.pendingCount > 0 ? 'badge-primary' : 'badge-success'}`}>
                                Rx: {q.prescription_summary.rxNumbers.join(', ') || `${q.prescription_summary.orderCount} Rx`} ({q.prescription_summary.pendingCount > 0 ? 'Pending Pharmacy' : 'Dispensed'})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>None</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${
                          q.status === 'in consultation' ? 'badge-info' :
                          q.status === 'awaiting_reports' ? 'badge-primary' :
                          q.status === 'arrived' ? 'badge-warning' : 'badge-secondary'
                        }`}>
                          {q.status === 'awaiting_reports' ? 'Awaiting Reports' : q.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/consultations/visit/${q._id}`} className="btn btn-secondary btn-sm">
                          Consult
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ color: '#64748b', fontSize: '0.88rem' }}>No patients currently waiting in today&apos;s OPD queue.</div>
          )}
        </div>
      )}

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

