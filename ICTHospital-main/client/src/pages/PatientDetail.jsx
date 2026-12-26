import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';
import { popupApiError } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import Code128Barcode from '../components/Code128Barcode';
import { openAuthenticatedReportFile } from '../utils/blobFile';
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
  Stethoscope,
  Scan,
  CreditCard,
} from 'lucide-react';

const PatientDetail = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [cardModal, setCardModal] = useState(null); // 'card' | 'wristband' | null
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
      popupApiError(err, 'Error recording history');
    }
  };

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading medical record...</div>;
  if (!data) return <div style={{ padding: '2rem', textAlign: 'center' }}>Patient record not found.</div>;

  const { patient, billing = { billed: 0, paid: 0, outstanding: 0 }, records } = data;

  return (
    <div>
      <div className="page-header no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/patients" className="btn btn-secondary btn-sm">
            <ArrowLeft size={16} />
            <span>Back to Directory</span>
          </Link>
          {patient.img_url ? (
            <img
              src={patient.img_url}
              alt=""
              style={{ width: '48px', height: '48px', borderRadius: '10px', objectFit: 'cover', border: '1px solid #cbd5e1' }}
            />
          ) : null}
          <div>
            <h1 className="page-title">
              {patient.name}{' '}
              {patient.mlc && <span className="badge badge-danger">MLC</span>}
            </h1>
            <p className="page-subtitle">
              MRN: {patient.patient_id}
              {patient.old_mrn ? ` | Legacy: ${patient.old_mrn}` : ''}
              {patient.cnic ? ` | CNIC: ${patient.cnic}` : ''}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setCardModal('card')}>
            <CreditCard size={16} />
            <span>Health Card</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setCardModal('wristband')}>
            <Printer size={16} />
            <span>Wristband</span>
          </button>
        </div>
      </div>

      <div className="card no-print">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '1rem' }}>
          <div>
            <div className="stat-label">Gender & Age</div>
            <div style={{ fontWeight: 600 }}>{patient.sex}, {patient.age || 'N/A'} yrs</div>
            {patient.father_name && (
              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                {patient.guardian_relation ? `${patient.guardian_relation} ` : 'Guardian: '}
                {patient.father_name}
              </div>
            )}
          </div>
          <div>
            <div className="stat-label">Blood Group</div>
            <div style={{ fontWeight: 600, color: '#dc2626' }}>{patient.bloodgroup || 'Not Tested'}</div>
          </div>
          <div>
            <div className="stat-label">Contact Phone</div>
            <div style={{ fontWeight: 600 }}>{patient.phone || '-'}</div>
            {patient.alt_phone && (
              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Alt: {patient.alt_phone}</div>
            )}
          </div>
          <div>
            <div className="stat-label">Attending Doctor</div>
            <div style={{ fontWeight: 600 }}>{patient.doctor?.name || patient.doctor_name || 'General OPD'}</div>
          </div>
          <div>
            <div className="stat-label">Category / Rate Tier</div>
            <div><span className="badge badge-secondary">{patient.patient_type_id?.name || patient.patient_type}</span></div>
          </div>
          <div>
            <div className="stat-label">Billing Summary</div>
            <div style={{ fontSize: '0.82rem' }}>
              Billed: <strong>${billing.billed}</strong> | Paid: <strong style={{ color: '#15803d' }}>${billing.paid}</strong>
              <div style={{ color: billing.outstanding > 0 ? '#dc2626' : '#15803d', fontWeight: 700 }}>
                Outstanding: ${billing.outstanding}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="tab-bar no-print" role="tablist" aria-label="Patient electronic health record tabs">
        {[
          { id: 'history', label: 'Medical History', icon: ShieldAlert },
          { id: 'consultations', label: `Consultations (${(records.consultations || []).length})`, icon: Stethoscope },
          { id: 'appointments', label: `Appointments (${(records.appointments || []).length})`, icon: Calendar },
          { id: 'prescriptions', label: `Prescriptions (${(records.prescriptions || []).length})`, icon: FileText },
          { id: 'lab', label: `Lab Orders (${(records.labOrders || []).length})`, icon: Activity },
          { id: 'radiology', label: `Radiology (${(records.radiologyOrders || []).length})`, icon: Scan },
          { id: 'admissions', label: `Admissions (${(records.admissions || []).length})`, icon: BedDouble },
          { id: 'invoices', label: `Invoices (${(records.invoices || []).length})`, icon: Receipt },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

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
                      <td>
                        {pr.rx_number && (
                          <div style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.78rem' }}>{pr.rx_number}</div>
                        )}
                        <div>{pr.date}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{pr.doctor_name}</td>
                      <td>{pr.symptom || '-'}</td>
                      <td>
                        {pr.items.map((med, i) => (
                          <div key={i} style={{ fontSize: '0.8rem' }}>
                            • <strong>{med.name || med.medicine_name}</strong> - {[med.strength, med.dose].filter(Boolean).join(' ') || med.dosage} ({med.frequency}, {med.food_relation || '-'}, {med.duration_days || med.days} days)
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

      {activeTab === 'lab' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Laboratory Investigations</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Order / Date</th>
                  <th>Doctor &amp; Room</th>
                  <th>Tests &amp; Findings</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Report File</th>
                </tr>
              </thead>
              <tbody>
                {records.labOrders.length > 0 ? (
                  records.labOrders.map((lo) => (
                    <tr key={lo._id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0284c7' }}>{lo.order_number || '-'}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{lo.date}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{lo.doctor_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{lo.room_number || 'Lab Room 108'}</div>
                      </td>
                      <td>
                        {lo.tests.map((t, idx) => (
                          <div key={idx} style={{ fontSize: '0.85rem' }}>
                            • <strong>{t.test_name}</strong>: {t.result || 'Pending'} ({t.reference_range || ''})
                          </div>
                        ))}
                        {lo.report_summary && (
                          <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
                            Summary: {lo.report_summary}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${lo.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                          {lo.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {lo.report_file?.storage_key || lo.report_file_url ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              openAuthenticatedReportFile(
                                lo.report_file_url || `/api/lab/${lo._id}/report-file`,
                                lo.report_file?.original_name || `${lo.order_number}-report`
                              ).catch((err) => popupApiError(err, 'Unable to open report file'))
                            }
                          >
                            <FileText size={14} />
                            <span>Open Report</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>No upload</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No laboratory requests on record.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'consultations' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Structured Doctor Consultations</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Doctor</th>
                  <th>Chief Complaint</th>
                  <th>Diagnosis</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(records.consultations || []).length > 0 ? (
                  records.consultations.map((c) => (
                    <tr key={c._id}>
                      <td>{c.date}</td>
                      <td>{c.doctor_name || '-'}</td>
                      <td>{c.chief_complaint || '-'}</td>
                      <td>{c.provisional_diagnosis || '-'}</td>
                      <td>
                        <span className={`badge ${c.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No clinical consultation records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Appointments & OPD Visits</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Token #</th>
                  <th>Doctor</th>
                  <th>Type / Mode</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {(records.appointments || []).length > 0 ? (
                  records.appointments.map((a) => (
                    <tr key={a._id}>
                      <td>{a.date} {a.s_time ? `(${a.s_time})` : ''}</td>
                      <td>{a.token_no ? `#${a.token_no}` : '-'}</td>
                      <td>{a.doctor?.name || a.doctor_name}</td>
                      <td>
                        {a.visit_type}
                        {a.mode === 'video' ? ' • Video' : ''}
                      </td>
                      <td>
                        <span className={`badge ${a.status === 'completed' ? 'badge-success' : a.status === 'cancelled' ? 'badge-danger' : 'badge-warning'}`}>
                          {a.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/consultations/visit/${a._id}`} className="btn btn-secondary btn-sm">
                          Open Visit
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No appointments recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'radiology' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Radiology & Imaging Orders</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Exam & Modality</th>
                  <th>Ordered By</th>
                  <th>Findings / Impression</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(records.radiologyOrders || []).length > 0 ? (
                  records.radiologyOrders.map((r) => (
                    <tr key={r._id}>
                      <td><strong>{r.order_number}</strong></td>
                      <td>
                        {r.exam_name} <span className="badge badge-secondary">{r.modality}</span>
                        {r.urgent && <span className="badge badge-danger" style={{ marginLeft: '0.25rem' }}>Urgent</span>}
                      </td>
                      <td>{r.doctor_name || '-'}</td>
                      <td style={{ fontSize: '0.84rem' }}>{r.impression || r.findings || 'Pending report'}</td>
                      <td><span className={`badge ${r.status === 'reported' || r.status === 'verified' ? 'badge-success' : 'badge-warning'}`}>{r.status}</span></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No imaging studies recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'admissions' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Inpatient Bed Admissions</h2>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Bed & Ward</th>
                  <th>Admitted</th>
                  <th>Discharged</th>
                  <th>Diagnosis</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(records.admissions || []).length > 0 ? (
                  records.admissions.map((adm) => (
                    <tr key={adm._id}>
                      <td><strong>{adm.bed?.number || '-'}</strong> ({adm.bed?.category || '-'})</td>
                      <td>{adm.a_time || '-'}</td>
                      <td>{adm.d_time || 'Currently Admitted'}</td>
                      <td>{adm.diagnosis || '-'}</td>
                      <td>
                        <span className={`badge ${adm.status === 'discharged' ? 'badge-secondary' : 'badge-info'}`}>
                          {adm.status || (adm.d_time ? 'discharged' : 'admitted')}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No inpatient admission history.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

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

      <ModalDialog
        open={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Record Medical Condition or Allergy"
      >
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
      </ModalDialog>

      <ModalDialog
        open={!!cardModal}
        onClose={() => setCardModal(null)}
        title={cardModal === 'wristband' ? 'Inpatient Identification Wristband' : 'Patient Health Card'}
      >
        {cardModal === 'wristband' ? (
          <div className="modal-body">
            <div style={{ border: '2px solid #0f172a', borderRadius: '8px', padding: '0.85rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: '#fff' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a' }}>{patient.name}</div>
                <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                  MRN: <strong>{patient.patient_id}</strong> | {patient.sex}, {patient.age || '-'}y | BG: <strong style={{ color: '#dc2626' }}>{patient.bloodgroup || '-'}</strong>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Ph: {patient.phone || '-'} | {patient.doctor?.name || patient.doctor_name || 'General'}
                </div>
              </div>
              <Code128Barcode value={patient.patient_id} height={40} />
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.15rem', background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '0.85rem' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0284c7', textTransform: 'uppercase' }}>
                    ICT Hospital Patient Health Card
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>{patient.name}</div>
                  <div style={{ fontSize: '0.85rem', color: '#334155' }}>MRN: <strong>{patient.patient_id}</strong></div>
                </div>
                {patient.img_url && (
                  <img
                    src={patient.img_url}
                    alt=""
                    style={{ width: '56px', height: '56px', borderRadius: '8px', objectFit: 'cover', border: '1px solid #94a3b8' }}
                  />
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.82rem', marginBottom: '0.85rem' }}>
                <div>Sex / Age: <strong>{patient.sex}, {patient.age || '-'}y</strong></div>
                <div>Blood Group: <strong style={{ color: '#dc2626' }}>{patient.bloodgroup || '-'}</strong></div>
                <div>Phone: <strong>{patient.phone || '-'}</strong></div>
                <div>Tier: <strong>{patient.patient_type_id?.name || patient.patient_type}</strong></div>
              </div>
              <div style={{ textAlign: 'center', background: '#ffffff', padding: '0.35rem', borderRadius: '6px' }}>
                <Code128Barcode value={patient.patient_id} />
              </div>
            </div>
          </div>
        )}
        <div className="modal-footer no-print">
          <button type="button" className="btn btn-secondary" onClick={() => setCardModal(null)}>Close</button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} />
            <span>Print {cardModal === 'wristband' ? 'Wristband' : 'Card'}</span>
          </button>
        </div>
      </ModalDialog>
    </div>
  );
};

export default PatientDetail;

