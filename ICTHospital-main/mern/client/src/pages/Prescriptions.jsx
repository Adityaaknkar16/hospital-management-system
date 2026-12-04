import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Pill, Plus, Trash2, Printer, Eye } from 'lucide-react';

const Prescriptions = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewPrescription, setViewPrescription] = useState(null);

  const [formData, setFormData] = useState({
    patient: '',
    doctor: '',
    symptom: '',
    advice: '',
    validity: 30,
    items: [
      { medicine: '', medicine_name: '', dosage: '500mg', frequency: '1-0-1', days: 5, instructions: 'After meals' },
    ],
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
      items: [
        ...formData.items,
        { medicine: '', medicine_name: '', dosage: '500mg', frequency: '1-0-1', days: 5, instructions: 'After meals' },
      ],
    });
  };

  const handleRemoveMedicineRow = (index) => {
    const updated = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: updated });
  };

  const handleMedicineChange = (index, medId) => {
    const med = medicines.find(m => m._id === medId);
    const updated = [...formData.items];
    updated[index].medicine = medId;
    updated[index].medicine_name = med ? med.name : '';
    setFormData({ ...formData, items: updated });
  };

  const handleItemFieldChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index][field] = value;
    setFormData({ ...formData, items: updated });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/prescriptions', formData);
      setShowModal(false);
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
                <th>Prescribed Medicines</th>
                <th>Advice</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading prescriptions...
                  </td>
                </tr>
              ) : prescriptions.length > 0 ? (
                prescriptions.map((p) => (
                  <tr key={p._id}>
                    <td>{p.date}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.patient?.name || p.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.patient?.patient_id}</div>
                    </td>
                    <td>{p.doctor?.name || p.doctor_name}</td>
                    <td>
                      {p.items?.map((item, i) => (
                        <div key={i} style={{ fontSize: '0.85rem' }}>
                          • <strong>{item.medicine_name}</strong> {item.dosage} ({item.frequency}, {item.days}d)
                        </div>
                      ))}
                    </td>
                    <td>{p.advice || '-'}</td>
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
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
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
          <div className="modal-dialog" style={{ maxWidth: '700px' }}>
            <div className="modal-header no-print">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Prescription Rx Details</h3>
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
            <div className="modal-body print-area" style={{ padding: '2rem' }}>
              <div style={{ borderBottom: '2px solid #0284c7', paddingBottom: '1rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0284c7' }}>ICTHospital</h2>
                  <p style={{ fontSize: '0.8rem', color: '#64748b' }}>Outpatient & Inpatient Clinical Department</p>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                  <div><strong>Date:</strong> {viewPrescription.date}</div>
                  <div><strong>Consultant:</strong> {viewPrescription.doctor?.name || viewPrescription.doctor_name}</div>
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div><strong>Patient Name:</strong> {viewPrescription.patient?.name || viewPrescription.patient_name}</div>
                <div><strong>Age / Gender:</strong> {viewPrescription.patient?.age || 'N/A'} yrs / {viewPrescription.patient?.sex}</div>
                <div><strong>MRN / Patient ID:</strong> {viewPrescription.patient?.patient_id}</div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '0.9rem', color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                  Symptoms & Examination
                </h4>
                <p style={{ fontSize: '0.9rem' }}>{viewPrescription.symptom || 'Not specified'}</p>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>Rx</span>
                </h4>
                <table className="table" style={{ border: '1px solid #e2e8f0' }}>
                  <thead>
                    <tr>
                      <th>Medicine Name</th>
                      <th>Dosage</th>
                      <th>Frequency</th>
                      <th>Duration</th>
                      <th>Instructions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewPrescription.items?.map((item, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{item.medicine_name}</td>
                        <td>{item.dosage}</td>
                        <td>{item.frequency}</td>
                        <td>{item.days} days</td>
                        <td>{item.instructions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 style={{ fontSize: '0.9rem', color: '#64748b', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                  Doctor's Advice
                </h4>
                <p style={{ fontSize: '0.9rem' }}>{viewPrescription.advice || 'Follow-up as advised.'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Write Prescription Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Write New Clinical Prescription</h3>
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
                    <label className="form-label">Prescribing Doctor *</label>
                    <select
                      className="form-control"
                      value={formData.doctor}
                      onChange={(e) => setFormData({ ...formData, doctor: e.target.value })}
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
                </div>

                <div className="form-group">
                  <label className="form-label">Chief Complaint / Symptoms</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Mild fever, dry cough, body ache"
                    value={formData.symptom}
                    onChange={(e) => setFormData({ ...formData, symptom: e.target.value })}
                  />
                </div>

                <div style={{ margin: '1.5rem 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Medication Regimen (Rx)</h4>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddMedicineRow}>
                      <Plus size={14} />
                      <span>Add Medicine</span>
                    </button>
                  </div>

                  {formData.items.map((item, index) => (
                    <div key={index} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 2fr auto', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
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
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Dosage"
                        value={item.dosage}
                        onChange={(e) => handleItemFieldChange(index, 'dosage', e.target.value)}
                      />
                      <input
                        type="text"
                        className="form-control"
                        placeholder="1-0-1"
                        value={item.frequency}
                        onChange={(e) => handleItemFieldChange(index, 'frequency', e.target.value)}
                      />
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Days"
                        value={item.days}
                        onChange={(e) => handleItemFieldChange(index, 'days', Number(e.target.value))}
                      />
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Instructions"
                        value={item.instructions}
                        onChange={(e) => handleItemFieldChange(index, 'instructions', e.target.value)}
                      />
                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveMedicineRow(index)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="form-group">
                  <label className="form-label">Doctor's Advice & Lifestyle Guidance</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Dietary instructions, rest, warning signs..."
                    value={formData.advice}
                    onChange={(e) => setFormData({ ...formData, advice: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save & Issue Prescription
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

