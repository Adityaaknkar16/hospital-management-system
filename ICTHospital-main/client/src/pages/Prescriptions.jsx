import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError } from '../utils/actionPopup';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import ModalDialog from '../components/ModalDialog';
import {
  Plus,
  Trash2,
  Printer,
  Eye,
  BedDouble,
  Search,
  Send,
} from 'lucide-react';

const STRENGTH_OPTIONS = ['100mg', '250mg', '500mg', '625mg', '1g', '20mg', '40mg', '5ml', '10ml'];
const DOSE_OPTIONS = ['1 tablet', '1/2 tablet', '2 tablets', '1 capsule', '5 ml', '10 ml', '1 vial', '1 puff', '1 drop'];
const FREQUENCY_OPTIONS = [
  { value: '1-0-1', label: '1-0-1 (Twice daily M/E)' },
  { value: '1-1-1', label: '1-1-1 (Three times daily)' },
  { value: '1-0-0', label: '1-0-0 (Morning once)' },
  { value: '0-0-1', label: '0-0-1 (Evening/Night once)' },
  { value: '1-1-1-1', label: '1-1-1-1 (Four times daily)' },
  { value: 'SOS', label: 'SOS (As needed)' },
];
const DURATION_OPTIONS = [1, 3, 5, 7, 10, 14, 30];

const FOOD_LABELS = {
  before: 'Before meals',
  after: 'After meals',
  with: 'With meals',
  'before meals': 'Before meals',
  'after meals': 'After meals',
  'with meals': 'With meals',
  'empty stomach': 'Empty stomach',
  'as needed': 'As needed (SOS)',
};

const Prescriptions = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [pharmacists, setPharmacists] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewPrescription, setViewPrescription] = useState(null);

  const defaultMedicineItem = () => ({
    medicine: '',
    name: '',
    medicine_name: '',
    strength: '500mg',
    dose: '1 tablet',
    dosage: '500mg 1 tablet',
    timing: { morning: true, afternoon: false, evening: true, night: false },
    frequency: '1-0-1',
    food_relation: 'after',
    duration_days: 5,
    days: 5,
    duration: '5 days',
    instructions: 'Take after meals',
  });

  const [formData, setFormData] = useState({
    patient: '',
    doctor: '',
    assigned_to: '',
    symptom: '',
    diagnosis: '',
    advice: '',
    note: '',
    validity: 30,
    outcome: 'continue_opd',
    follow_up_date: '',
    admission_recommended: false,
    admission_department: 'General Ward',
    admission_urgency: 'routine',
    items: [defaultMedicineItem()],
  });

  const fetchPrescriptions = async (q = searchQuery) => {
    try {
      setLoading(true);
      const url = q.trim() ? `/prescriptions?q=${encodeURIComponent(q.trim())}` : '/prescriptions';
      const res = await api.get(url);
      setPrescriptions(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [pRes, dRes, mRes, staffRes] = await Promise.all([
        api.get('/patients?limit=100'),
        api.get('/doctors'),
        api.get('/medicines'),
        api.get('/staff/department-assignable', { skipErrorToast: true }).catch(() => null),
      ]);
      setPatients(pRes.data.data || []);
      setDoctors(dRes.data.data || []);
      setMedicines(mRes.data.data || []);
      if (staffRes?.data?.data?.pharmacy) {
        setPharmacists(staffRes.data.data.pharmacy);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPrescriptions('');
    fetchOptions();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refreshRx = () => fetchPrescriptions(searchQuery);
    socket.on('prescription:new', refreshRx);
    socket.on('prescription:dispensed', refreshRx);
    return () => {
      socket.off('prescription:new', refreshRx);
      socket.off('prescription:dispensed', refreshRx);
    };
  }, [socket, searchQuery]);

  const handleAddMedicineRow = () => {
    setFormData({
      ...formData,
      items: [...formData.items, defaultMedicineItem()],
    });
  };

  const handleRemoveMedicineRow = (index) => {
    const updated = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: updated });
  };

  const handleMedicineChange = (index, medId) => {
    const med = medicines.find((m) => m._id === medId);
    const updated = [...formData.items];
    const medName = med ? med.name : '';
    updated[index].medicine = medId;
    updated[index].name = medName;
    updated[index].medicine_name = medName;
    const strengthMatch = medName.match(/\b(\d+\s?(?:mg|mcg|g|ml))\b/i);
    if (strengthMatch) {
      updated[index].strength = strengthMatch[1].replace(/\s+/g, '');
      updated[index].dosage = `${updated[index].strength} ${updated[index].dose}`.trim();
    }
    setFormData({ ...formData, items: updated });
  };

  const handleTimingToggle = (index, slot) => {
    const updated = [...formData.items];
    const timing = { ...updated[index].timing, [slot]: !updated[index].timing[slot] };
    updated[index].timing = timing;

    const m = timing.morning ? '1' : '0';
    const a = timing.afternoon ? '1' : '0';
    const e = timing.evening ? '1' : '0';
    const n = timing.night ? '1' : '0';
    updated[index].frequency = timing.night ? `${m}-${a}-${e}-${n}` : `${m}-${a}-${e}`;

    setFormData({ ...formData, items: updated });
  };

  const handleFrequencyPreset = (index, freq) => {
    const updated = [...formData.items];
    updated[index].frequency = freq;
    if (freq === 'SOS') {
      updated[index].timing = { morning: false, afternoon: false, evening: false, night: false };
    } else {
      const parts = freq.split('-');
      updated[index].timing = {
        morning: parts[0] === '1',
        afternoon: parts[1] === '1',
        evening: parts[2] === '1',
        night: parts[3] === '1',
      };
    }
    setFormData({ ...formData, items: updated });
  };

  const handleItemFieldChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index][field] = value;
    if (field === 'duration_days' || field === 'days') {
      const num = Math.max(1, Number(value) || 1);
      updated[index].duration_days = num;
      updated[index].days = num;
      updated[index].duration = `${num} days`;
    }
    if (field === 'strength' || field === 'dose') {
      const str = field === 'strength' ? value : updated[index].strength;
      const dos = field === 'dose' ? value : updated[index].dose;
      updated[index].dosage = [str, dos].filter(Boolean).join(' ').trim();
    }
    setFormData({ ...formData, items: updated });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        admission_recommended: formData.outcome === 'recommend_admission',
      };
      await api.post('/prescriptions', payload);
      setShowModal(false);
      setFormData({
        patient: '',
        doctor: '',
        assigned_to: '',
        symptom: '',
        diagnosis: '',
        advice: '',
        note: '',
        validity: 30,
        outcome: 'continue_opd',
        follow_up_date: '',
        admission_recommended: false,
        admission_department: 'General Ward',
        admission_urgency: 'routine',
        items: [defaultMedicineItem()],
      });
      fetchPrescriptions(searchQuery);
    } catch (err) {
      popupApiError(err, 'Error creating prescription');
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Prescriptions & Clinical Rx</h1>
          <p className="page-subtitle">Structured medication regimens, dropdown dosing schedules & printable digital Rx</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          <span>Write Prescription</span>
        </button>
      </div>

      {/* Lookup Bar */}
      <div className="card no-print" style={{ padding: '0.85rem' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchPrescriptions(searchQuery);
          }}
          style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            className="form-control"
            style={{ flex: 1, minWidth: '240px' }}
            placeholder="Lookup by Prescription ID (e.g. RX-1001), Patient MRN (P1001), or Patient Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={15} />
            <span>Lookup Rx</span>
          </button>
          {searchQuery && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                fetchPrescriptions('');
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Prescription List */}
      <div className="card no-print">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Rx ID & Date</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Structured Regimen</th>
                <th>Clinical Outcome</th>
                <th>Dispense</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading prescriptions...
                  </td>
                </tr>
              ) : prescriptions.length > 0 ? (
                prescriptions.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0284c7' }}>{p.rx_number || p._id.slice(-6).toUpperCase()}</div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{p.date}</div>
                      {p.follow_up_date && (
                        <div style={{ fontSize: '0.74rem', color: '#0284c7' }}>Next: {p.follow_up_date}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.patient?.name || p.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.patient?.patient_id}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.doctor?.name || p.doctor_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.doctor?.department}</div>
                      {p.assigned_to_name && (
                        <span
                          className={`badge ${String(p.assigned_to?._id || p.assigned_to) === String(user?._id) ? 'badge-primary' : 'badge-info'}`}
                          style={{ fontSize: '0.68rem', marginTop: '2px' }}
                        >
                          {String(p.assigned_to?._id || p.assigned_to) === String(user?._id) ? '★ Assigned to You' : `Pharm: ${p.assigned_to_name}`}
                        </span>
                      )}
                    </td>
                    <td>
                      {p.items?.map((item, i) => (
                        <div key={i} style={{ fontSize: '0.84rem', marginBottom: '0.25rem' }}>
                          • <strong>{item.name || item.medicine_name}</strong>{' '}
                          <span style={{ color: '#475569' }}>
                            {[item.strength, item.dose].filter(Boolean).join(' • ') || item.dosage}
                          </span>
                          <span
                            style={{
                              marginLeft: '6px',
                              backgroundColor: '#e0f2fe',
                              color: '#0284c7',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                            }}
                          >
                            {item.frequency || '1-0-1'}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '6px' }}>
                            ({FOOD_LABELS[item.food_relation] || item.food_relation || 'after'}, {item.duration_days || item.days}d)
                          </span>
                        </div>
                      ))}
                    </td>
                    <td>
                      {p.admission_recommended || p.outcome === 'recommend_admission' ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            backgroundColor: '#fee2e2',
                            color: '#dc2626',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                          }}
                        >
                          <BedDouble size={14} /> Recommend Admission ({p.admission_urgency || 'routine'})
                        </span>
                      ) : (
                        <span
                          style={{
                            backgroundColor: '#dcfce7',
                            color: '#15803d',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                          }}
                        >
                          Continue OPD
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          p.dispense_status === 'dispensed'
                            ? 'badge-success'
                            : p.dispense_status === 'partially_dispensed'
                            ? 'badge-warning'
                            : 'badge-secondary'
                        }`}
                      >
                        {p.dispense_status || 'pending'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewPrescription(p)}>
                        <Eye size={14} />
                        <span>View / Print</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No prescriptions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Digital Prescription Dialog */}
      <ModalDialog
        open={Boolean(viewPrescription)}
        onClose={() => setViewPrescription(null)}
        title={`Digital Prescription ${viewPrescription?.rx_number ? `(${viewPrescription.rx_number})` : ''}`}
        large
      >
        {viewPrescription && (
          <>
            <div className="modal-body print-area" style={{ padding: '1.75rem', backgroundColor: '#ffffff' }}>
              <div style={{ borderBottom: '2px solid #0284c7', paddingBottom: '1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0284c7', margin: 0 }}>ICTHospital</h2>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>Digital Clinical Prescription</p>
                  {viewPrescription.rx_number && (
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
                      Rx ID: {viewPrescription.rx_number}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                  <div><strong>Date:</strong> {viewPrescription.date}</div>
                  <div><strong>Consultant:</strong> {viewPrescription.doctor?.name || viewPrescription.doctor_name}</div>
                  <div style={{ color: '#0284c7', fontWeight: 600 }}>Room: {viewPrescription.doctor?.room_number || 'Room 101'}</div>
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', marginBottom: '1.25rem', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.5rem', fontSize: '0.85rem' }}>
                <div><strong>Patient Name:</strong> {viewPrescription.patient?.name || viewPrescription.patient_name}</div>
                <div><strong>Patient ID:</strong> {viewPrescription.patient?.patient_id}</div>
                <div><strong>Age / Sex:</strong> {viewPrescription.patient?.age || 'N/A'}y / {viewPrescription.patient?.sex}</div>
              </div>

              {viewPrescription.symptom && (
                <div style={{ marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                  <strong>Chief Complaints:</strong> {viewPrescription.symptom}
                </div>
              )}

              {viewPrescription.diagnosis && (
                <div style={{ marginBottom: '1.15rem', fontSize: '0.85rem' }}>
                  <strong>Diagnosis:</strong> <span style={{ color: '#0284c7', fontWeight: 600 }}>{viewPrescription.diagnosis}</span>
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.65rem' }}>Rx (Medications)</h4>
                <table className="table" style={{ border: '1px solid #e2e8f0', fontSize: '0.83rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9' }}>
                      <th>Medicine</th>
                      <th>Strength</th>
                      <th>Dose</th>
                      <th>Timing / Freq</th>
                      <th>Food Relation</th>
                      <th>Duration</th>
                      <th>Instructions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewPrescription.items?.map((item, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{item.name || item.medicine_name}</td>
                        <td>{item.strength || item.dosage || '-'}</td>
                        <td>{item.dose || '-'}</td>
                        <td>
                          <span style={{ backgroundColor: '#e0f2fe', color: '#0284c7', padding: '2px 7px', borderRadius: '4px', fontWeight: 800 }}>
                            {item.frequency || '1-0-1'}
                          </span>
                          {item.timing && (
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                              {[
                                item.timing.morning && 'Morning',
                                item.timing.afternoon && 'Afternoon',
                                item.timing.evening && 'Evening',
                                item.timing.night && 'Night',
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                          )}
                        </td>
                        <td>{FOOD_LABELS[item.food_relation] || item.food_relation || '-'}</td>
                        <td>{item.duration_days || item.days} days</td>
                        <td>{item.instructions || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {viewPrescription.advice && (
                <div style={{ marginBottom: '1rem', backgroundColor: '#f1f5f9', padding: '0.75rem', borderRadius: '6px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                    Doctor&apos;s Advice
                  </div>
                  <div style={{ fontSize: '0.9rem' }}>{viewPrescription.advice}</div>
                </div>
              )}

              {viewPrescription.follow_up_date && (
                <div style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600 }}>
                  Follow-up Date: {viewPrescription.follow_up_date}
                </div>
              )}

              <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px dashed #cbd5e1', paddingTop: '0.85rem', fontSize: '0.75rem', color: '#64748b' }}>
                <div>Electronically verified and synced to Pharmacy &amp; Patient Portal</div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{viewPrescription.doctor?.name || viewPrescription.doctor_name}</div>
                  <div>Licensed Medical Practitioner</div>
                </div>
              </div>
            </div>
            <div className="modal-footer no-print">
              <button type="button" className="btn btn-secondary" onClick={() => setViewPrescription(null)}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={14} />
                <span>Print Digital Prescription</span>
              </button>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Write Structured Prescription Dialog */}
      <ModalDialog
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Write Structured Digital Prescription"
        large
      >
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="rx-patient">Patient *</label>
                <select
                  id="rx-patient"
                  className="form-control"
                  value={formData.patient}
                  onChange={(e) => setFormData({ ...formData, patient: e.target.value })}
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
                <label className="form-label" htmlFor="rx-doctor">Attending Doctor *</label>
                <select
                  id="rx-doctor"
                  className="form-control"
                  value={formData.doctor}
                  onChange={(e) => setFormData({ ...formData, doctor: e.target.value })}
                  required
                >
                  <option value="">-- Choose Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} ({d.department} - {d.room_number || 'Room 101'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="rx-pharmacist">Appointed Pharmacist (Optional)</label>
              <select
                id="rx-pharmacist"
                className="form-control"
                value={formData.assigned_to}
                onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
              >
                <option value="">-- Auto-Notify All Active Pharmacists --</option>
                {pharmacists.map((ph) => (
                  <option key={ph._id} value={ph._id}>{ph.name} ({ph.role})</option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="rx-symptom">Symptoms / Chief Complaints</label>
                <input
                  id="rx-symptom"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Fever, sore throat x 3 days"
                  value={formData.symptom}
                  onChange={(e) => setFormData({ ...formData, symptom: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rx-diagnosis">Diagnosis</label>
                <input
                  id="rx-diagnosis"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Acute pharyngitis"
                  value={formData.diagnosis}
                  onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                />
              </div>
            </div>

            <div style={{ margin: '1rem 0', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.9rem', backgroundColor: '#f8fafc' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0 }}>Structured Medication Items (Rx)</h4>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                    Use dropdowns for medicine, strength, dose, timing, food relation, frequency &amp; duration
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddMedicineRow}>
                  <Plus size={14} /> Add Medicine
                </button>
              </div>

              {formData.items.map((item, index) => (
                <div
                  key={index}
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.85rem',
                    marginBottom: '0.75rem',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Medicine Name *</label>
                      <select
                        className="form-control"
                        value={item.medicine}
                        onChange={(e) => handleMedicineChange(index, e.target.value)}
                        required
                      >
                        <option value="">-- Select Drug --</option>
                        {medicines.map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.name} (Stock: {m.quantity})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Strength</label>
                      <select
                        className="form-control"
                        value={STRENGTH_OPTIONS.includes(item.strength) ? item.strength : 'custom'}
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            handleItemFieldChange(index, 'strength', e.target.value);
                          }
                        }}
                      >
                        {STRENGTH_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                        <option value="custom">Custom...</option>
                      </select>
                      {!STRENGTH_OPTIONS.includes(item.strength) && (
                        <input
                          type="text"
                          className="form-control"
                          style={{ marginTop: '0.25rem' }}
                          placeholder="e.g. 250mcg"
                          value={item.strength}
                          onChange={(e) => handleItemFieldChange(index, 'strength', e.target.value)}
                        />
                      )}
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Dose</label>
                      <select
                        className="form-control"
                        value={DOSE_OPTIONS.includes(item.dose) ? item.dose : 'custom'}
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            handleItemFieldChange(index, 'dose', e.target.value);
                          }
                        }}
                      >
                        {DOSE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                        <option value="custom">Custom...</option>
                      </select>
                    </div>
                    <div style={{ alignSelf: 'end' }}>
                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleRemoveMedicineRow(index)}
                          title="Remove medicine item"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.4fr', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Frequency</label>
                      <select
                        className="form-control"
                        value={FREQUENCY_OPTIONS.some((f) => f.value === item.frequency) ? item.frequency : '1-0-1'}
                        onChange={(e) => handleFrequencyPreset(index, e.target.value)}
                      >
                        {FREQUENCY_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Food Relation</label>
                      <select
                        className="form-control"
                        value={item.food_relation}
                        onChange={(e) => handleItemFieldChange(index, 'food_relation', e.target.value)}
                      >
                        <option value="before">Before food</option>
                        <option value="after">After food</option>
                        <option value="with">With food</option>
                        <option value="empty stomach">Empty stomach</option>
                        <option value="as needed">As needed (SOS)</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Duration (Days)</label>
                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <select
                          className="form-control"
                          value={DURATION_OPTIONS.includes(item.duration_days) ? item.duration_days : 'custom'}
                          onChange={(e) => {
                            if (e.target.value !== 'custom') {
                              handleItemFieldChange(index, 'duration_days', Number(e.target.value));
                            }
                          }}
                        >
                          {DURATION_OPTIONS.map((d) => (
                            <option key={d} value={d}>{d} days</option>
                          ))}
                          <option value="custom">Custom</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          className="form-control"
                          style={{ width: '68px' }}
                          value={item.duration_days}
                          onChange={(e) => handleItemFieldChange(index, 'duration_days', Number(e.target.value))}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Instructions</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. Take with water"
                        value={item.instructions}
                        onChange={(e) => handleItemFieldChange(index, 'instructions', e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Timing checkboxes */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', borderTop: '1px dashed #e2e8f0', paddingTop: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Timing:</span>
                      {[
                        { key: 'morning', label: 'Morning' },
                        { key: 'afternoon', label: 'Afternoon' },
                        { key: 'evening', label: 'Evening' },
                        { key: 'night', label: 'Night' },
                      ].map((slot) => (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => handleTimingToggle(index, slot.key)}
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            border: item.timing[slot.key] ? '1px solid #0284c7' : '1px solid #cbd5e1',
                            backgroundColor: item.timing[slot.key] ? '#e0f2fe' : '#ffffff',
                            color: item.timing[slot.key] ? '#0369a1' : '#64748b',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                    <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      Pattern: <strong style={{ color: '#0284c7' }}>{item.frequency}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ backgroundColor: '#f1f5f9', padding: '0.85rem', borderRadius: '8px', marginBottom: '1rem' }}>
              <label className="form-label" style={{ fontWeight: 700 }}>Consultation Outcome Decision</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem', borderRadius: '8px', border: formData.outcome === 'continue_opd' ? '2px solid #0284c7' : '1px solid #cbd5e1', backgroundColor: '#ffffff', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="outcome"
                    value="continue_opd"
                    checked={formData.outcome === 'continue_opd'}
                    onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                  />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>Continue OPD Treatment</div>
                  </div>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem', borderRadius: '8px', border: formData.outcome === 'recommend_admission' ? '2px solid #ef4444' : '1px solid #cbd5e1', backgroundColor: '#ffffff', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="outcome"
                    value="recommend_admission"
                    checked={formData.outcome === 'recommend_admission'}
                    onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#b91c1c' }}>Recommend Admission</div>
                  </div>
                </label>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Follow-up Date (Optional)</label>
                <input
                  type="date"
                  className="form-control"
                  value={formData.follow_up_date}
                  onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Doctor&apos;s Advice</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Rest and hydrate well"
                  value={formData.advice}
                  onChange={(e) => setFormData({ ...formData, advice: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Send size={15} />
              <span>Issue &amp; Push to Patient App</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Prescriptions;
