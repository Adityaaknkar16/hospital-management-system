import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { popupApiError, confirmAction } from '../../utils/actionPopup';
import { useSocket } from '../../context/SocketContext';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  XCircle,
  Activity,
  Plus,
  Receipt,
  AlertTriangle,
} from 'lucide-react';

const MyBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/portal/my-bookings');
      setBookings(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Real-time queue update listener
  useEffect(() => {
    if (!socket) return;

    socket.on('queue:updated', () => {
      fetchBookings();
    });

    socket.on('queue:called', () => {
      fetchBookings();
    });

    return () => {
      socket.off('queue:updated');
      socket.off('queue:called');
    };
  }, [socket]);

  const handleCancel = async (id) => {
    const ok = await confirmAction({
      title: 'Cancel Appointment',
      message: 'Are you sure you want to cancel this appointment?',
      confirmText: 'Cancel Appointment',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.put(`/portal/my-bookings/${id}/cancel`);
      fetchBookings();
    } catch (err) {
      popupApiError(err, 'Error cancelling appointment');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Appointments & Live Queue Tokens</h1>
          <p className="page-subtitle">Track your position in clinic queue, doctor rooms, and digital payment receipts</p>
        </div>
        <Link to="/portal/book" className="btn btn-primary">
          <Plus size={16} />
          <span>Book New Appointment</span>
        </Link>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Token #</th>
                <th>Doctor & Specialty</th>
                <th>Clinic Room</th>
                <th>Date & Slot</th>
                <th>Payment</th>
                <th>Queue Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading your bookings...
                  </td>
                </tr>
              ) : bookings.length > 0 ? (
                bookings.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '38px',
                          height: '38px',
                          backgroundColor: b.status === 'in consultation' ? '#dcfce7' : '#e0f2fe',
                          color: b.status === 'in consultation' ? '#16a34a' : '#0284c7',
                          borderRadius: '50%',
                          fontWeight: 800,
                          fontSize: '1.05rem',
                        }}
                      >
                        {b.token_no ? `#${b.token_no}` : '-'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {b.doctor?.name || b.doctor_name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {b.doctor?.department || 'Specialist'}
                      </div>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600 }}>
                        <MapPin size={14} color="#0284c7" />
                        {b.room_number || b.doctor?.room_number || 'Room 101'}
                      </span>
                    </td>
                    <td>
                      <div><strong>{b.date}</strong></div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{b.time_slot || b.s_time}</div>
                    </td>
                    <td>
                      {b.payment_status === 'paid' ? (
                        <div>
                          <span className="badge badge-success">Paid Online</span>
                          {(b.payment_ref?.receipt_number || b.payment_id?.invoice_number) && (
                            <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.15rem' }}>
                              {b.payment_ref?.receipt_number || b.payment_id?.invoice_number}
                            </div>
                          )}
                        </div>
                      ) : b.payment_status === 'exempt' ? (
                        <span className="badge badge-info">Exempt</span>
                      ) : (
                        <div>
                          <span className="badge badge-warning">
                            {b.payment_mode === 'counter' ? 'Pay at Counter' : b.payment_status || 'Unpaid'}
                          </span>
                          {b.payment_id?.invoice_number && (
                            <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.15rem' }}>
                              {b.payment_id.invoice_number}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          b.status === 'in consultation'
                            ? 'badge-info'
                            : b.status === 'awaiting_reports'
                            ? 'badge-primary'
                            : b.status === 'arrived' || b.status === 'pending'
                            ? 'badge-warning'
                            : b.status === 'completed'
                            ? 'badge-success'
                            : b.status === 'cancelled'
                            ? 'badge-danger'
                            : 'badge-secondary'
                        }`}
                      >
                        {b.status === 'awaiting_reports' ? 'Awaiting Reports' : b.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {['confirmed', 'pending'].includes(b.status) && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#dc2626' }}
                          onClick={() => handleCancel(b._id)}
                        >
                          <XCircle size={14} />
                          <span>Cancel</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    You have no active appointments booked. Click "Book New Appointment" to schedule one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MyBookings;

