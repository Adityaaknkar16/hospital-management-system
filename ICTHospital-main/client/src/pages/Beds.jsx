import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError } from '../utils/actionPopup';
import { BedDouble, Plus, LogOut, Check, AlertCircle } from 'lucide-react';

const Beds = () => {
  const [beds, setBeds] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('board');
  const [loading, setLoading] = useState(true);

  // Admit Modal
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [selectedBed, setSelectedBed] = useState(null);
  const [admitForm, setAdmitForm] = useState({
    patient: '',
    bed: '',
    attending_doctor: '',
    admission_notes: '',
  });

  // Discharge Modal
  const [showDischargeModal, setShowDischargeModal] = useState(false);
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [dischargeSummary, setDischargeSummary] = useState('');

  const fetchBedsAndAdmissions = async () => {
    try {
      setLoading(true);
      const [bedsRes, admRes, catRes] = await Promise.all([
        api.get('/beds'),
        api.get('/beds/admissions'),
        api.get('/beds/categories'),
      ]);
      setBeds(bedsRes.data.data);
      setAdmissions(admRes.data.data);
      setCategories(catRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [patientsRes, docsRes] = await Promise.all([
        api.get('/patients?limit=100'),
        api.get('/doctors'),
      ]);
      setPatients(patientsRes.data.data);
      setDoctors(docsRes.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBedsAndAdmissions();
    fetchOptions();
  }, []);

  const openAdmitModal = (bed) => {
    setSelectedBed(bed);
    setAdmitForm({
      patient: '',
      bed: bed._id,
      attending_doctor: '',
      admission_notes: '',
    });
    setShowAdmitModal(true);
  };

  const handleAdmitSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/beds/admissions', admitForm);
      setShowAdmitModal(false);
      fetchBedsAndAdmissions();
    } catch (err) {
      popupApiError(err, 'Error admitting patient');
    }
  };

  const openDischargeModal = (adm) => {
    setSelectedAdmission(adm);
    setDischargeSummary('Patient recovered and discharged in stable vitals.');
    setShowDischargeModal(true);
  };

  const handleDischargeSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/beds/admissions/${selectedAdmission._id}/discharge`, {
        discharge_summary: dischargeSummary,
      });
      setShowDischargeModal(false);
      fetchBedsAndAdmissions();
    } catch (err) {
      popupApiError(err, 'Error discharging patient');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ward Board & Inpatient Admissions</h1>
          <p className="page-subtitle">Real-time bed allocations, occupancy tracking and discharge management</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        <button
          onClick={() => setActiveTab('board')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'board' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'board' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Ward Bed Board
        </button>
        <button
          onClick={() => setActiveTab('admissions')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'admissions' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'admissions' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Active Inpatient List ({admissions.filter(a => !a.d_time).length})
        </button>
      </div>

      {/* Ward Board View */}
      {activeTab === 'board' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
          {beds.map((bed) => {
            const isOccupied = bed.status === 'occupied';
            const currentAdmission = admissions.find(a => String(a.bed?._id || a.bed) === String(bed._id) && !a.d_time);

            return (
              <div
                key={bed._id}
                className="card"
                style={{
                  borderLeft: `4px solid ${isOccupied ? '#dc2626' : '#16a34a'}`,
                  marginBottom: 0,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Bed #{bed.number}</h3>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{bed.category} ({bed.bed_id})</div>
                  </div>
                  <span className={`badge ${isOccupied ? 'badge-danger' : 'badge-success'}`}>
                    {bed.status}
                  </span>
                </div>

                {isOccupied && currentAdmission ? (
                  <div style={{ backgroundColor: '#fef2f2', padding: '0.65rem', borderRadius: '6px', margin: '0.5rem 0', fontSize: '0.8rem' }}>
                    <div>Patient: <strong>{currentAdmission.patient?.name || currentAdmission.patient_name}</strong></div>
                    <div>Doctor: {currentAdmission.attending_doctor?.name || 'Assigned Staff'}</div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.2rem' }}>
                      Admitted: {new Date(currentAdmission.a_time).toLocaleDateString()}
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.75rem 0' }}>
                    Bed is clean, sanitized and ready for patient admission.
                  </p>
                )}

                <div style={{ marginTop: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                  {isOccupied && currentAdmission ? (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', color: '#dc2626' }}
                      onClick={() => openDischargeModal(currentAdmission)}
                    >
                      <LogOut size={14} />
                      <span>Discharge Patient</span>
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={() => openAdmitModal(bed)}
                    >
                      <Plus size={14} />
                      <span>Admit Patient Here</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Inpatients Table */}
      {activeTab === 'admissions' && (
        <div className="card">
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Bed #</th>
                  <th>Ward Category</th>
                  <th>Attending Doctor</th>
                  <th>Admission Time</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admissions.filter(a => !a.d_time).length > 0 ? (
                  admissions.filter(a => !a.d_time).map((adm) => (
                    <tr key={adm._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{adm.patient?.name || adm.patient_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{adm.patient?.phone}</div>
                      </td>
                      <td>
                        <strong style={{ color: '#0284c7' }}>#{adm.bed?.number || adm.bed_number}</strong>
                      </td>
                      <td>{adm.category}</td>
                      <td>{adm.attending_doctor?.name || 'Staff Physician'}</td>
                      <td>{new Date(adm.a_time).toLocaleString()}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} onClick={() => openDischargeModal(adm)}>
                          <LogOut size={14} />
                          <span>Discharge</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No active inpatient admissions currently.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admit Modal */}
      {showAdmitModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                Admit Patient to Bed #{selectedBed?.number} ({selectedBed?.category})
              </h3>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleAdmitSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Select Patient *</label>
                  <select
                    className="form-control"
                    value={admitForm.patient}
                    onChange={(e) => setAdmitForm({ ...admitForm, patient: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Inpatient --</option>
                    {patients.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.patient_id} - {p.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Attending Doctor</label>
                  <select
                    className="form-control"
                    value={admitForm.attending_doctor}
                    onChange={(e) => setAdmitForm({ ...admitForm, attending_doctor: e.target.value })}
                  >
                    <option value="">-- Choose Doctor --</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Admission Clinical Notes / Diagnosis</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Reason for admission, provisional diagnosis, initial orders..."
                    value={admitForm.admission_notes}
                    onChange={(e) => setAdmitForm({ ...admitForm, admission_notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdmitModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Admission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discharge Modal */}
      {showDischargeModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Discharge Patient & Release Bed</h3>
              <button
                type="button"
                onClick={() => setShowDischargeModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleDischargeSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                  Patient: <strong>{selectedAdmission?.patient?.name || selectedAdmission?.patient_name}</strong> | Bed: <strong>#{selectedAdmission?.bed?.number || selectedAdmission?.bed_number}</strong>
                </p>
                <div className="form-group">
                  <label className="form-label">Discharge Summary & Instructions</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    value={dischargeSummary}
                    onChange={(e) => setDischargeSummary(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowDischargeModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Finalize Discharge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Beds;

