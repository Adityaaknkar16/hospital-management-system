import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';
import {
  ArrowLeft,
  Printer,
  Calendar,
  FileText,
  Activity,
  BedDouble,
  Receipt,
  Plus,
  ShieldAlert,
} from 'lucide-react';

const PatientDetail = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyForm, setHistoryForm] = useState({
    title: '',
    category: 'Allergy',
    description: '',
  });

  const fetchPatientData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/patients/${id}`);
      setData(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientData();
  }, [id]);

  const handleAddHistory = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/patients/${id}/history`, historyForm);
      setShowHistoryModal(false);
      setHistoryForm({ title: '', category: 'Allergy', description: '' });
      fetchPatientData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error recording history');
    }
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading medical record...</div>;
  if (!data) return <div style={{ padding: '2rem', textAlign: 'center' }}>Patient record not found.</div>;

  const { patient, records } = data;

  return (
    <div>
      <div className="page-header no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/patients" className="btn btn-secondary btn-sm">
            <ArrowLeft size={16} />
            <span>Back to Directory</span>
          </Link>
          <div>
            <h1 className="page-title">{patient.name}</h1>
            <p className="page-subtitle">Medical Record: {patient.patient_id}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print Patient Card / Wristband</span>
          </button>
        </div>
      </div>

      {/* Patient Demographic Card */}
      <div className="card">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
          <div>
            <div className="stat-label">Gender & Age</div>
            <div style={{ fontWeight: 600 }}>{patient.sex}, {patient.age || 'N/A'} yrs</div>
          </div>
          <div>
            <div className="stat-label">Blood Group</div>
            <div style={{ fontWeight: 600, color: '#dc2626' }}>{patient.bloodgroup || 'Not Tested'}</div>
          </div>
          <div>
            <div className="stat-label">Contact Phone</div>
            <div style={{ fontWeight: 600 }}>{patient.phone || '-'}</div>
          </div>
          <div>
            <div className="stat-label">Attending Doctor</div>
            <div style={{ fontWeight: 600 }}>{patient.doctor?.name || patient.doctor_name || 'General OPD'}</div>
          </div>
          <div>
            <div className="stat-label">Category / Coverage</div>
            <div><span className="badge badge-secondary">{patient.patient_type}</span></div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        {[
          { id: 'history', label: 'Medical History', icon: ShieldAlert },
          { id: 'appointments', label: 'Appointments', icon: Calendar },
          { id: 'prescriptions', label: 'Prescriptions', icon: FileText },
          { id: 'lab', label: 'Lab Orders', icon: Activity },
          { id: 'admissions', label: 'Admissions', icon: BedDouble },
          { id: 'invoices', label: 'Invoices & Billing', icon: Receipt },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.75rem 1rem',
                border: 'none',
                background: 'transparent',
                fontWeight: 600,
                fontSize: '0.875rem',
                color: isActive ? '#0284c7' : '#64748b',
                borderBottom: isActive ? '2px solid #0284c7' : '2px solid transparent',
                cursor: 'pointer',
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab: Medical History */}
      {activeTab === 'history' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Allergies, Chronic Conditions & Surgical History</h2>
            <button className="btn btn-primary btn-sm" onClick={() => setShowHistoryModal(true)}>
              <Plus size={14} />
              <span>Add History Note</span>
            </button>
          </div>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Title / Condition</th>
                  <th>Clinical Notes</th>
                  <th>Date Recorded</th>
                </tr>
              </thead>
              <tbody>
                {records.history.length > 0 ? (
                  records.history.map((h) => (
                    <tr key={h._id}>
                      <td><span className="badge badge-warning">{h.category}</span></td>
                      <td style={{ fontWeight: 600 }}>{h.title}</td>
                      <td>{h.description || '-'}</td>
                      <td>{h.date}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No chronic conditions or allergies flagged for this patient.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Prescriptions */}
      {activeTab === 'prescriptions' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Prescriptions Written</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Prescribing Doctor</th>
                  <th>Symptoms</th>
                  <th>Medications Prescribed</th>
                  <th>Advice</th>
                </tr>
              </thead>
              <tbody>
                {records.prescriptions.length > 0 ? (
                  records.prescriptions.map((pr) => (
                    <tr key={pr._id}>
                      <td>{pr.date}</td>
                      <td style={{ fontWeight: 600 }}>{pr.doctor_name}</td>
                      <td>{pr.symptom || '-'}</td>
                      <td>
                        {pr.items.map((med, i) => (
                          <div key={i} style={{ fontSize: '0.8rem' }}>
                            • <strong>{med.medicine_name}</strong> - {med.dosage} ({med.frequency}, {med.days} days)
                          </div>
                        ))}
                      </td>
                      <td>{pr.advice || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No prescriptions found on record.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Lab Orders */}
      {activeTab === 'lab' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Laboratory Investigations</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Requesting Doctor</th>
                  <th>Tests</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.labOrders.length > 0 ? (
                  records.labOrders.map((lo) => (
                    <tr key={lo._id}>
                      <td>{lo.date}</td>
                      <td>{lo.doctor_name}</td>
                      <td>
                        {lo.tests.map((t, idx) => (
                          <div key={idx} style={{ fontSize: '0.85rem' }}>
                            • <strong>{t.test_name}</strong>: {t.result || 'Pending'} ({t.reference_range || ''})
                          </div>
                        ))}
                      </td>
                      <td>
                        <span className={`badge ${lo.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                          {lo.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No laboratory requests on record.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Invoices */}
      {activeTab === 'invoices' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Patient Invoices & Settlements</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Total Amount</th>
                  <th>Amount Paid</th>
                  <th>Balance Due</th>
                  <th>Settlement</th>
                </tr>
              </thead>
              <tbody>
                {records.invoices.length > 0 ? (
                  records.invoices.map((inv) => (
                    <tr key={inv._id}>
                      <td style={{ fontWeight: 600 }}>{inv.invoice_number}</td>
                      <td>{inv.date}</td>
                      <td>${inv.gross_total}</td>
                      <td>${inv.amount_paid}</td>
                      <td style={{ fontWeight: 700, color: inv.balance > 0 ? '#dc2626' : '#16a34a' }}>
                        ${inv.balance}
                      </td>
                      <td>
                        <span className={`badge ${inv.settlement === 'paid' ? 'badge-success' : inv.settlement === 'part paid' ? 'badge-warning' : 'badge-danger'}`}>
                          {inv.settlement}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No billing history found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add History Modal */}
      {showHistoryModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Record Medical Condition or Allergy</h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleAddHistory}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Classification</label>
                  <select
                    className="form-control"
                    value={historyForm.category}
                    onChange={(e) => setHistoryForm({ ...historyForm, category: e.target.value })}
                  >
                    <option value="Allergy">Allergy</option>
                    <option value="Chronic Condition">Chronic Condition</option>
                    <option value="Surgery">Past Surgical Procedure</option>
                    <option value="Family History">Family History</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Condition / Allergen Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Penicillin Allergy or Type 2 Diabetes"
                    value={historyForm.title}
                    onChange={(e) => setHistoryForm({ ...historyForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Clinical Details / Severity</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Describe reaction, year diagnosed, current medication..."
                    value={historyForm.description}
                    onChange={(e) => setHistoryForm({ ...historyForm, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowHistoryModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save to Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDetail;

