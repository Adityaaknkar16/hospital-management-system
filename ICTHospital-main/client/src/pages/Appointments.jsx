import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import { useSocket } from '../context/SocketContext';
import ModalDialog from '../components/ModalDialog';
import { Calendar, Plus, Clock, User, CheckCircle, XCircle, Video } from 'lucide-react';

const Appointments = () => {
  const { socket } = useSocket();
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [formData, setFormData] = useState({
    patient: '',
    doctor: '',
    date: new Date().toISOString().split('T')[0],
    s_time: '10:00',
    e_time: '10:15',
    remarks: '',
    visit_type: 'Consultation',
    mode: 'in-person',
  });
  const [freeSlots, setFreeSlots] = useState([]);
  const [freeSlotsMsg, setFreeSlotsMsg] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      let url = `/appointments?date=${selectedDate}`;
      if (selectedDoctor) url += `&doctor=${selectedDoctor}`;
      const res = await api.get(url);
      setAppointments(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [docsRes, patientsRes] = await Promise.all([
        api.get('/doctors'),
        api.get('/patients?limit=100'),
      ]);
      setDoctors(docsRes.data.data);
      setPatients(patientsRes.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [selectedDate, selectedDoctor]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchAppointments();
    socket.on('queue:updated', refresh);
    socket.on('appointment:new', refresh);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('appointment:new', refresh);
    };
  }, [socket, selectedDate, selectedDoctor]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/appointments', formData);
      setShowModal(false);
      fetchAppointments();
    } catch (err) {
      popupApiError(err, 'Error booking appointment');
    }
  };

  const fetchFreeSlots = async (doctorId, dateStr) => {
    if (!doctorId || !dateStr) {
      setFreeSlots([]);
      setFreeSlotsMsg('');
      return;
    }
    try {
      setLoadingSlots(true);
      const res = await api.get(`/opd/free-slots?doctor=${doctorId}&date=${dateStr}`);
      setFreeSlots(res.data.data || []);
      setFreeSlotsMsg(res.data.message || '');
    } catch (err) {
      console.error('Failed loading free slots', err);
      setFreeSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (showModal && formData.doctor && formData.date) {
      fetchFreeSlots(formData.doctor, formData.date);
    }
  }, [showModal, formData.doctor, formData.date]);

  const handleOpenVideo = async (appt) => {
    try {
      const res = await api.post(`/opd/${appt._id}/video`);
      const url = res.data?.data?.video_url;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      fetchAppointments();
    } catch (err) {
      popupApiError(err, 'Unable to launch video consultation room');
    }
  };

  const handleCancel = async (id) => {
    const ok = await confirmAction({
      title: 'Cancel Appointment',
      message: 'Are you sure you want to cancel this appointment slot?',
      confirmText: 'Cancel Slot',
      variant: 'danger',
    });
    if (ok) {
      try {
        await api.delete(`/appointments/${id}`);
        fetchAppointments();
      } catch (err) {
        popupApiError(err, 'Error cancelling appointment');
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointment Scheduling</h1>
          <p className="page-subtitle">Doctor day view, back-to-back slot allocations and clash prevention</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          <span>Book Appointment Slot</span>
        </button>
      </div>

      {/* Date & Doctor Filter Bar */}
      <div className="card" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Date:</span>
            <input
              type="date"
              className="form-control"
              style={{ width: '170px' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Doctor:</span>
            <select
              className="form-control"
              style={{ width: '220px' }}
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
            >
              <option value="">All Consultants</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.department})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Appointments List */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Time Window</th>
                <th>Token</th>
                <th>Patient Name</th>
                <th>Consultant</th>
                <th>Visit Purpose</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading appointment slots...
                  </td>
                </tr>
              ) : appointments.length > 0 ? (
                appointments.map((appt) => (
                  <tr key={appt._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                        <Clock size={14} color="#0284c7" />
                        <span>{appt.time_slot || `${appt.s_time} - ${appt.e_time}`}</span>
                      </div>
                    </td>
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
                    <td>
                      <span>{appt.visit_type}</span>
                      {appt.mode === 'video' && (
                        <span className="badge badge-info" style={{ marginLeft: '0.35rem' }}>Video</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        appt.status === 'completed' ? 'badge-success' :
                        appt.status === 'in consultation' ? 'badge-info' :
                        appt.status === 'arrived' ? 'badge-warning' :
                        appt.status === 'cancelled' ? 'badge-danger' : 'badge-secondary'
                      }`}>
                        {appt.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                        {appt.status !== 'cancelled' && (appt.video_room || appt.mode === 'video') && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenVideo(appt)}
                            title="Join Telemedicine Video Room"
                          >
                            <Video size={14} color="#0284c7" />
                            <span>Join Video</span>
                          </button>
                        )}
                        {appt.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ color: '#dc2626' }}
                            onClick={() => handleCancel(appt._id)}
                            title="Cancel Slot"
                            aria-label="Cancel Slot"
                          >
                            <XCircle size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No bookings found for the selected date and doctor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog open={showModal} onClose={() => setShowModal(false)} title="Book Clinic Slot">
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Select Patient *</label>
              <select
                className="form-control"
                value={formData.patient}
                onChange={(e) => setFormData({ ...formData, patient: e.target.value })}
                required
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.patient_id} - {p.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Consulting Doctor *</label>
              <select
                className="form-control"
                value={formData.doctor}
                onChange={(e) => setFormData({ ...formData, doctor: e.target.value })}
                required
              >
                <option value="">-- Choose Doctor --</option>
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.department}) - Fee: ${d.visit_fee}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input
                  type="date"
                  className="form-control"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Start Time *</label>
                <input
                  type="time"
                  className="form-control"
                  value={formData.s_time}
                  onChange={(e) => setFormData({ ...formData, s_time: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">End Time *</label>
                <input
                  type="time"
                  className="form-control"
                  value={formData.e_time}
                  onChange={(e) => setFormData({ ...formData, e_time: e.target.value })}
                  required
                />
              </div>
            </div>

            {formData.doctor && formData.date && (
              <div className="form-group" style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem', color: '#334155' }}>
                  Available Free Slots ({formData.date})
                </div>
                {loadingSlots ? (
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Checking schedule...</div>
                ) : freeSlots.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', maxHeight: '115px', overflowY: 'auto' }}>
                    {freeSlots.map((slot) => {
                      const active = formData.s_time === slot.s_time && formData.e_time === slot.e_time;
                      return (
                        <button
                          key={slot.label}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => setFormData({ ...formData, s_time: slot.s_time, e_time: slot.e_time })}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {freeSlotsMsg || 'No pre-configured slots open for this date; you may still enter a custom time window.'}
                  </div>
                )}
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Visit Type</label>
                <select
                  className="form-control"
                  value={formData.visit_type}
                  onChange={(e) => setFormData({ ...formData, visit_type: e.target.value })}
                >
                  <option value="Consultation">Consultation</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Routine">Routine Checkup</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Consultation Mode</label>
                <select
                  className="form-control"
                  value={formData.mode}
                  onChange={(e) => setFormData({ ...formData, mode: e.target.value })}
                >
                  <option value="in-person">In-Person Clinic</option>
                  <option value="video">Video Telemedicine (Jitsi)</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Clinical Remarks / Symptoms</label>
              <textarea
                className="form-control"
                rows={2}
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Confirm Booking
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Appointments;

