import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import {
  Pill,
  Plus,
  Trash2,
  Printer,
  Eye,
  BedDouble,
  CheckCircle,
  Calendar,
  AlertCircle,
  Clock,
  Send,
  Sparkles,
} from 'lucide-react';

const Prescriptions = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewPrescription, setViewPrescription] = useState(null);

  const defaultMedicineItem = () => ({
    medicine: '',
    medicine_name: '',
    dosage: '500mg',
    timing: { morning: true, afternoon: false, evening: true, night: false },
    frequency: '1-0-1',
    food_relation: 'after meals',
    days: 5,
    duration: '5 days',
    instructions: 'After meals',
  });

  const [formData, setFormData] = useState({
    patient: '',
    doctor: '',
    symptom: '',
    diagnosis: '',
    advice: '',
    note: '',
    validity: 30,
    outcome: 'continue_opd', // 'continue_opd' | 'recommend_admission' | 'referral'
    follow_up_date: '',
    admission_recommended: false,
    admission_department: 'General Ward',
    admission_urgency: 'routine',
    items: [defaultMedicineItem()],
  });

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/prescriptions');
      setPrescriptions(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [pRes, dRes, mRes] = await Promise.all([
        api.get('/patients?limit=100'),
        api.get('/doctors'),
        api.get('/medicines'),
      ]);
      setPatients(pRes.data.data);
      setDoctors(dRes.data.data);
      setMedicines(mRes.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
    fetchOptions();
  }, []);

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
    updated[index].medicine = medId;
    updated[index].medicine_name = med ? med.name : '';
    setFormData({ ...formData, items: updated });
  };

  const handleTimingToggle = (index, slot) => {
    const updated = [...formData.items];
    const timing = { ...updated[index].timing, [slot]: !updated[index].timing[slot] };
    updated[index].timing = timing;

    // Derive 1-0-1 pattern
    const m = timing.morning ? '1' : '0';
    const a = timing.afternoon ? '1' : '0';
    const e = timing.evening ? '1' : '0';
    const n = timing.night ? '1' : '0';
    updated[index].frequency = timing.night ? `${m}-${a}-${e}-${n}` : `${m}-${a}-${e}`;

    setFormData({ ...formData, items: updated });
  };

  const handleItemFieldChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index][field] = value;
    if (field === 'days') {
      updated[index].duration = `${value} days`;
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
      fetchPrescriptions();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating prescription');
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Prescriptions & Clinical Rx</h1>
          <p className="page-subtitle">Multi-drug regimens, structured dosages and pharmacy dispensing history</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          <span>Write Prescription</span>
        </button>
      </div>

      {/* Prescription List */}
      <div className="card no-print">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Prescribed Medicines (Frequency & Timings)</th>
                <th>Clinical Outcome</th>
                <th>Dispense Status</th>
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
                      <div style={{ fontWeight: 600 }}>{p.date}</div>
                      {p.follow_up_date && (
                        <div style={{ fontSize: '0.75rem', color: '#0284c7' }}>
                          Next: {p.follow_up_date}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.patient?.name || p.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.patient?.patient_id}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.doctor?.name || p.doctor_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.doctor?.department}</div>
                    </td>
                    <td>
                      {p.items?.map((item, i) => (
                        <div key={i} style={{ fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                          • <strong>{item.medicine_name}</strong> {item.dosage}
                          <span style={{
                            marginLeft: '6px',
                            backgroundColor: '#e0f2fe',
                            color: '#0284c7',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}>
                            {item.frequency || '1-0-1'}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '6px' }}>
                            ({item.food_relation || item.instructions}, {item.days}d)
                          </span>
                        </div>
                      ))}
                    </td>
                    <td>
                      {p.admission_recommended || p.outcome === 'recommend_admission' ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          backgroundColor: '#fee2e2',
                          color: '#dc2626',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                        }}>
                          <BedDouble size={14} /> Recommend Admission ({p.admission_urgency || 'routine'})
                        </span>
                      ) : (
                        <span style={{
                          backgroundColor: '#dcfce7',
                          color: '#15803d',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}>
                          Continue OPD
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        p.dispense_status === 'dispensed' ? 'badge-success' :
                        p.dispense_status === 'partially_dispensed' ? 'badge-warning' : 'badge-secondary'
                      }`}>
                        {p.dispense_status || 'pending'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => setViewPrescription(p)}>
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

      {/* Prescription Print / Detailed Modal */}
      {viewPrescription && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '720px' }}>
            <div className="modal-header no-print">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Digital Prescription (Pushed to Patient Portal)</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} />
                  <span>Print Rx</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewPrescription(null)}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
                >
                  &times;
                </button>
              </div>
            </div>
            <div className="modal-body print-area" style={{ padding: '2rem', backgroundColor: '#ffffff', borderRadius: '8px' }}>
              <div style={{ borderBottom: '2px solid #0284c7', paddingBottom: '1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0284c7', margin: 0 }}>ICTHospital</h2>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>Smart Hospital Management System & Clinic</p>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                  <div><strong>Date:</strong> {viewPrescription.date}</div>
                  <div><strong>Consultant:</strong> {viewPrescription.doctor?.name || viewPrescription.doctor_name}</div>
                  <div style={{ color: '#0284c7', fontWeight: 600 }}>Room: {viewPrescription.doctor?.room_number || 'Room 101'}</div>
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '8px', marginBottom: '1.25rem', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.5rem', fontSize: '0.85rem' }}>
                <div><strong>Patient Name:</strong> {viewPrescription.patient?.name || viewPrescription.patient_name}</div>
                <div><strong>MRN / ID:</strong> {viewPrescription.patient?.patient_id}</div>
                <div><strong>Age / Sex:</strong> {viewPrescription.patient?.age || 'N/A'}y / {viewPrescription.patient?.sex}</div>
              </div>

              {viewPrescription.symptom && (
                <div style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>
                  <span style={{ fontWeight: 700, color: '#475569' }}>Chief Complaints: </span>
                  <span>{viewPrescription.symptom}</span>
                </div>
              )}

              {viewPrescription.diagnosis && (
                <div style={{ marginBottom: '1.25rem', fontSize: '0.85rem' }}>
                  <span style={{ fontWeight: 700, color: '#475569' }}>Provisional Diagnosis: </span>
                  <span style={{ color: '#0284c7', fontWeight: 600 }}>{viewPrescription.diagnosis}</span>
                </div>
              )}

              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>Rx</span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#64748b' }}>(Prescribed Medications)</span>
                </h4>
                <table className="table" style={{ border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9' }}>
                      <th>Medicine Name</th>
                      <th>Dosage</th>
                      <th>Timing (M-A-E-N)</th>
                      <th>Relation to Food</th>
                      <th>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewPrescription.items?.map((item, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{item.medicine_name}</td>
                        <td>{item.dosage}</td>
                        <td>
                          <span style={{
                            backgroundColor: '#e0f2fe',
                            color: '#0284c7',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: 800,
                          }}>
                            {item.frequency}
                          </span>
                        </td>
                        <td>{item.food_relation || item.instructions}</td>
                        <td>{item.days} days</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {viewPrescription.advice && (
                <div style={{ marginBottom: '1.25rem', backgroundColor: '#f1f5f9', padding: '0.75rem', borderRadius: '6px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.25rem' }}>
                    Doctor's Advice & Instructions
                  </div>
                  <div style={{ fontSize: '0.9rem' }}>{viewPrescription.advice}</div>
                </div>
              )}

              {viewPrescription.admission_recommended && (
                <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', color: '#b91c1c', fontSize: '0.85rem' }}>
                  <strong>Hospital Admission Recommended:</strong> Department: {viewPrescription.admission_department || 'General Ward'} ({viewPrescription.admission_urgency} priority)
                </div>
              )}

              {viewPrescription.follow_up_date && (
                <div style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600 }}>
                  📅 Follow-up Appointment Scheduled: {viewPrescription.follow_up_date}
                </div>
              )}

              <div style={{ marginTop: '2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px dashed #cbd5e1', paddingTop: '1rem', fontSize: '0.75rem', color: '#64748b' }}>
                <div>Electronically verified and synced to Pharmacy & Patient Portal</div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{viewPrescription.doctor?.name || viewPrescription.doctor_name}</div>
                  <div>Licensed Medical Practitioner</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Write Prescription Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '820px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Clinical Prescription & Treatment Plan</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Patient *</label>
                    <select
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
                    <label className="form-label">Attending Doctor *</label>
                    <select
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

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Symptoms / Chief Complaints</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Mild fever, persistent cough for 3 days"
                      value={formData.symptom}
                      onChange={(e) => setFormData({ ...formData, symptom: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Diagnosis</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Acute upper respiratory infection"
                      value={formData.diagnosis}
                      onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                    />
                  </div>
                </div>

                {/* Medication Regimen Items */}
                <div style={{ margin: '1.5rem 0', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                        Medication Regimen & Timings (Rx)
                      </h4>
                      <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                        Configure dosage, timing slots (M-A-E-N), and food relationship
                      </p>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddMedicineRow}>
                      <Plus size={14} /> Add Medicine
                    </button>
                  </div>

                  {formData.items.map((item, index) => (
                    <div key={index} style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '0.85rem',
                      marginBottom: '0.75rem',
                    }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.2fr auto', gap: '0.5rem', marginBottom: '0.6rem' }}>
                        <div>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Select Medicine *</label>
                          <select
                            className="form-control"
                            value={item.medicine}
                            onChange={(e) => handleMedicineChange(index, e.target.value)}
                            required
                          >
                            <option value="">-- Choose Drug --</option>
                            {medicines.map((m) => (
                              <option key={m._id} value={m._id}>
                                {m.name} (Available: {m.quantity})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Dosage</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="500mg"
                            value={item.dosage}
                            onChange={(e) => handleItemFieldChange(index, 'dosage', e.target.value)}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Food Relation</label>
                          <select
                            className="form-control"
                            value={item.food_relation}
                            onChange={(e) => handleItemFieldChange(index, 'food_relation', e.target.value)}
                          >
                            <option value="after meals">After meals</option>
                            <option value="before meals">Before meals</option>
                            <option value="with meals">With meals</option>
                            <option value="empty stomach">Empty stomach</option>
                            <option value="as needed">As needed (SOS)</option>
                          </select>
                        </div>
                        <div style={{ alignSelf: 'flex-end' }}>
                          {formData.items.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleRemoveMedicineRow(index)}
                              title="Remove item"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Timings row */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px dashed #e2e8f0', paddingTop: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Timing Slots:</span>
                          <button
                            type="button"
                            onClick={() => handleTimingToggle(index, 'morning')}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: item.timing.morning ? '1px solid #0284c7' : '1px solid #cbd5e1',
                              backgroundColor: item.timing.morning ? '#e0f2fe' : '#ffffff',
                              color: item.timing.morning ? '#0369a1' : '#64748b',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            🌅 Morning
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimingToggle(index, 'afternoon')}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: item.timing.afternoon ? '1px solid #0284c7' : '1px solid #cbd5e1',
                              backgroundColor: item.timing.afternoon ? '#e0f2fe' : '#ffffff',
                              color: item.timing.afternoon ? '#0369a1' : '#64748b',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            ☀️ Noon
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimingToggle(index, 'evening')}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: item.timing.evening ? '1px solid #0284c7' : '1px solid #cbd5e1',
                              backgroundColor: item.timing.evening ? '#e0f2fe' : '#ffffff',
                              color: item.timing.evening ? '#0369a1' : '#64748b',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            🌆 Evening
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTimingToggle(index, 'night')}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: item.timing.night ? '1px solid #0284c7' : '1px solid #cbd5e1',
                              backgroundColor: item.timing.night ? '#e0f2fe' : '#ffffff',
                              color: item.timing.night ? '#0369a1' : '#64748b',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            🌙 Night
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            Code: <strong style={{ color: '#0284c7' }}>{item.frequency}</strong>
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Days:</span>
                            <input
                              type="number"
                              min="1"
                              style={{ width: '60px', padding: '2px 6px', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                              value={item.days}
                              onChange={(e) => handleItemFieldChange(index, 'days', Number(e.target.value))}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Treatment Outcome & Decision */}
                <div style={{ backgroundColor: '#f1f5f9', padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
                  <label className="form-label" style={{ fontWeight: 700 }}>Consultation Outcome Decision</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: formData.outcome === 'continue_opd' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      backgroundColor: formData.outcome === 'continue_opd' ? '#e0f2fe' : '#ffffff',
                      cursor: 'pointer',
                    }}>
                      <input
                        type="radio"
                        name="outcome"
                        value="continue_opd"
                        checked={formData.outcome === 'continue_opd'}
                        onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                      />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Continue OPD Treatment</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Patient continues home care with medication</div>
                      </div>
                    </label>

                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: formData.outcome === 'recommend_admission' ? '2px solid #ef4444' : '1px solid #cbd5e1',
                      backgroundColor: formData.outcome === 'recommend_admission' ? '#fee2e2' : '#ffffff',
                      cursor: 'pointer',
                    }}>
                      <input
                        type="radio"
                        name="outcome"
                        value="recommend_admission"
                        checked={formData.outcome === 'recommend_admission'}
                        onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#b91c1c' }}>Recommend Hospital Admission</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Pushes request to Bed Coordinator & Nurse Supervisor</div>
                      </div>
                    </label>
                  </div>

                  {formData.outcome === 'recommend_admission' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.75rem', padding: '0.75rem', backgroundColor: '#ffffff', borderRadius: '6px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Recommended Ward / Unit</label>
                        <select
                          className="form-control"
                          value={formData.admission_department}
                          onChange={(e) => setFormData({ ...formData, admission_department: e.target.value })}
                        >
                          <option value="General Ward">General Ward</option>
                          <option value="Intensive Care Unit (ICU)">Intensive Care Unit (ICU)</option>
                          <option value="Private Deluxe Suite">Private Deluxe Suite</option>
                          <option value="Pediatrics Ward">Pediatrics Ward</option>
                        </select>
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Admission Urgency</label>
                        <select
                          className="form-control"
                          value={formData.admission_urgency}
                          onChange={(e) => setFormData({ ...formData, admission_urgency: e.target.value })}
                        >
                          <option value="routine">Routine Admission</option>
                          <option value="urgent">Urgent</option>
                          <option value="emergency">🚨 Immediate Emergency</option>
                        </select>
                      </div>
                    </div>
                  )}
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
                    <label className="form-label">Doctor's Advice & Instructions</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Drink plenty of warm fluids, rest for 3 days"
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
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Send size={15} />
                  <span>Issue & Push to Patient App</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Prescriptions;
