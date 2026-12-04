import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Activity, Plus, PhoneCall, CheckCircle, HeartPulse, User } from 'lucide-react';

const OpdQueue = () => {
  const [queue, setQueue] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [loading, setLoading] = useState(true);

  // Walk-in modal
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    patient: '',
    doctor: '',
    b_p: '120/80',
    pulse: '72 bpm',
    temprature: '98.4 F',
    weight: '70 kg',
    visit_type: 'Consultation',
  });

  // Check-in / Vitals triage modal
  const [showVitalsModal, setShowVitalsModal] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [vitalsForm, setVitalsForm] = useState({
    b_p: '',
    pulse: '',
    temprature: '',
    weight: '',
  });

  const fetchQueue = async () => {
    try {
      setLoading(true);
      let url = '/opd/queue';
      if (selectedDoctor) url += `?doctor=${selectedDoctor}`;
      const res = await api.get(url);
      setQueue(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInitialData = async () => {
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
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [selectedDoctor]);

  const handleWalkIn = async (e) => {
    e.preventDefault();
    try {
      await api.post('/opd/walk-in', walkInForm);
      setShowWalkInModal(false);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error generating token');
    }
  };

  const openCheckIn = (appt) => {
    setSelectedAppt(appt);
    setVitalsForm({
      b_p: appt.b_p || '120/80',
      pulse: appt.pulse || '72 bpm',
      temprature: appt.temprature || '98.4 F',
      weight: appt.weight || '70 kg',
    });
    setShowVitalsModal(true);
  };

  const handleCheckInSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/opd/${selectedAppt._id}/check-in`, vitalsForm);
      setShowVitalsModal(false);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error during check-in');
    }
  };

  const handleCallIn = async (id) => {
    try {
      await api.post(`/opd/${id}/call-in`);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating status');
    }
  };

  const handleDone = async (id) => {
    try {
      await api.post(`/opd/${id}/done`);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating status');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">OPD Patient Queue & Token Display</h1>
          <p className="page-subtitle">Front desk triage, vital signs intake, waiting and treatment times</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowWalkInModal(true)}>
          <Plus size={16} />
          <span>Walk-in Token</span>
        </button>
      </div>

      {/* Filter Doctor */}
      <div className="card" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Doctor Clinic Queue:</span>
          <select
            className="form-control"
            style={{ width: '250px' }}
            value={selectedDoctor}
            onChange={(e) => setSelectedDoctor(e.target.value)}
          >
            <option value="">All Active Clinics</option>
            {doctors.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name} ({d.department})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Queue Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Token #</th>
                <th>Patient Name</th>
                <th>Doctor</th>
                <th>Triage Vitals (BP / Pulse / Temp / Wt)</th>
                <th>Queue Status</th>
                <th style={{ textAlign: 'right' }}>Front Desk Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading OPD queue...
                  </td>
                </tr>
              ) : queue.length > 0 ? (
                queue.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '36px',
                        height: '36px',
                        backgroundColor: '#e0f2fe',
                        color: '#0284c7',
                        borderRadius: '50%',
                        fontWeight: 700,
                        fontSize: '1rem',
                      }}>
                        {item.token_no || '-'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.patient?.name || item.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {item.patient?.sex}, {item.patient?.age || 'N/A'} yrs - {item.patient?.phone}
                      </div>
                    </td>
                    <td>{item.doctor?.name || item.doctor_name}</td>
                    <td>
                      {item.b_p ? (
                        <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                          BP: <strong>{item.b_p}</strong> | Pulse: <strong>{item.pulse}</strong> | Temp: <strong>{item.temprature}</strong> | Wt: <strong>{item.weight}</strong>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Vitals not recorded</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        item.status === 'in consultation' ? 'badge-info' :
                        item.status === 'arrived' ? 'badge-warning' : 'badge-secondary'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        {item.status === 'confirmed' && (
                          <button className="btn btn-primary btn-sm" onClick={() => openCheckIn(item)}>
                            <HeartPulse size={14} />
                            <span>Check-in & Vitals</span>
                          </button>
                        )}
                        {item.status === 'arrived' && (
                          <button className="btn btn-secondary btn-sm" onClick={() => handleCallIn(item._id)}>
                            <PhoneCall size={14} color="#0284c7" />
                            <span>Call In</span>
                          </button>
                        )}
                        {item.status === 'in consultation' && (
                          <button className="btn btn-success btn-sm" onClick={() => handleDone(item._id)}>
                            <CheckCircle size={14} />
                            <span>Mark Done</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No patients currently waiting in the OPD queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Walk-in Modal */}
      {showWalkInModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Issue Walk-in OPD Token</h3>
              <button
                type="button"
                onClick={() => setShowWalkInModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleWalkIn}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Patient *</label>
                  <select
                    className="form-control"
                    value={walkInForm.patient}
                    onChange={(e) => setWalkInForm({ ...walkInForm, patient: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.patient_id})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Doctor *</label>
                  <select
                    className="form-control"
                    value={walkInForm.doctor}
                    onChange={(e) => setWalkInForm({ ...walkInForm, doctor: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Doctor --</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Blood Pressure (BP)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.b_p}
                      onChange={(e) => setWalkInForm({ ...walkInForm, b_p: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pulse Rate</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.pulse}
                      onChange={(e) => setWalkInForm({ ...walkInForm, pulse: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Temperature</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.temprature}
                      onChange={(e) => setWalkInForm({ ...walkInForm, temprature: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Weight</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.weight}
                      onChange={(e) => setWalkInForm({ ...walkInForm, weight: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowWalkInModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Generate Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Check-in Vitals Modal */}
      {showVitalsModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Record Vitals for Token Check-in</h3>
              <button
                type="button"
                onClick={() => setShowVitalsModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCheckInSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                  Patient: <strong>{selectedAppt?.patient?.name || selectedAppt?.patient_name}</strong>
                </p>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Blood Pressure (BP)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 120/80"
                      value={vitalsForm.b_p}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, b_p: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pulse</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 72 bpm"
                      value={vitalsForm.pulse}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, pulse: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Temperature</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 98.6 F"
                      value={vitalsForm.temprature}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, temprature: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Weight</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 70 kg"
                      value={vitalsForm.weight}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, weight: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowVitalsModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Arrival & Assign Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OpdQueue;

