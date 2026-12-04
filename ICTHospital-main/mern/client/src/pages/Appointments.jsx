import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Calendar, Plus, Clock, User, CheckCircle, XCircle } from 'lucide-react';

const Appointments = () => {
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
  });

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/appointments', formData);
      setShowModal(false);
      fetchAppointments();
    } catch (err) {
      alert(err.response?.data?.message || 'Error booking appointment');
    }
  };

  const handleCancel = async (id) => {
    if (window.confirm('Are you sure you want to cancel this appointment slot?')) {
      try {
        await api.delete(`/appointments/${id}`);
        fetchAppointments();
      } catch (err) {
        alert(err.response?.data?.message || 'Error cancelling appointment');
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
                    <td>{appt.visit_type}</td>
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
                      {appt.status !== 'cancelled' && (
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#dc2626' }}
                          onClick={() => handleCancel(appt._id)}
                          title="Cancel Slot"
                        >
                          <XCircle size={14} />
                        </button>
                      )}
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

      {/* Booking Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Book Clinic Slot</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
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
                    <label className="form-label">Start Time</label>
                    <input
                      type="time"
                      className="form-control"
                      value={formData.s_time}
                      onChange={(e) => setFormData({ ...formData, s_time: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">End Time</label>
                    <input
                      type="time"
                      className="form-control"
                      value={formData.e_time}
                      onChange={(e) => setFormData({ ...formData, e_time: e.target.value })}
                      required
                    />
                  </div>
                </div>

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
          </div>
        </div>
      )}
    </div>
  );
};

export default Appointments;

