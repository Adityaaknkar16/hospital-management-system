import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import ModalDialog from '../components/ModalDialog';
import { Scan, Plus, Receipt, Printer, CheckCircle, AlertTriangle, Calendar, XCircle } from 'lucide-react';

const MODALITIES = {
  xray: 'X-ray',
  ultrasound: 'Ultrasound',
  ct: 'CT',
  mri: 'MRI',
  mammography: 'Mammography',
  fluoroscopy: 'Fluoroscopy',
  other: 'Other',
};

const Radiology = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState('worklist');
  const [orders, setOrders] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [radStaff, setRadStaff] = useState([]);
  const [services, setServices] = useState([]);
  const [filters, setFilters] = useState({ status: 'open', modality: '' });
  const [loading, setLoading] = useState(true);

  // Order Modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    patient: '',
    doctor: '',
    assigned_to: '',
    exams: [],
    urgent: false,
    clinical_notes: '',
    bill: true,
  });

  // Report Modal
  const [activeOrder, setActiveOrder] = useState(null);
  const [reportForm, setReportForm] = useState({ findings: '', impression: '' });
  const [printOrder, setPrintOrder] = useState(null);

  // Catalogue Modal
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [examForm, setExamForm] = useState({
    name: '',
    modality: 'xray',
    service: '',
    report_template: '',
    active: true,
  });

  const fetchAll = async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (filters.status) q.set('status', filters.status);
      if (filters.modality) q.set('modality', filters.modality);

      const [ordRes, catRes, patRes, docRes, srvRes, staffRes] = await Promise.all([
        api.get(`/radiology?${q.toString()}`),
        api.get('/radiology/catalogue'),
        api.get('/patients?limit=200'),
        api.get('/doctors'),
        api.get('/invoices/services/all'),
        api.get('/staff/department-assignable').catch(() => null),
      ]);

      setOrders(ordRes.data.data || []);
      setCatalogue(catRes.data.data || []);
      setPatients(patRes.data.data || []);
      setDoctors(docRes.data.data || []);
      setServices(srvRes.data.data || []);
      if (staffRes?.data?.data?.radiology) {
        setRadStaff(staffRes.data.data.radiology);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, [filters.status, filters.modality]);

  useEffect(() => {
    if (!socket) return;
    const onRadiologyEvent = () => fetchAll();
    socket.on('radiology:new_order', onRadiologyEvent);
    socket.on('radiology:status_changed', onRadiologyEvent);
    socket.on('referral:received', onRadiologyEvent);
    return () => {
      socket.off('radiology:new_order', onRadiologyEvent);
      socket.off('radiology:status_changed', onRadiologyEvent);
      socket.off('referral:received', onRadiologyEvent);
    };
  }, [socket, filters.status, filters.modality]);

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/radiology', orderForm);
      setShowOrderModal(false);
      setOrderForm({ patient: '', doctor: '', assigned_to: '', exams: [], urgent: false, clinical_notes: '', bill: true });
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error placing radiology order');
    }
  };

  const handleWorkflowAction = async (id, action) => {
    try {
      await api.put(`/radiology/${id}`, { action });
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Workflow update failed');
    }
  };

  const openReportModal = (order) => {
    setActiveOrder(order);
    setReportForm({
      findings: order.findings || order.exam?.report_template || '',
      impression: order.impression || '',
    });
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/radiology/${activeOrder._id}`, {
        action: 'report',
        findings: reportForm.findings,
        impression: reportForm.impression,
      });
      setActiveOrder(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving report');
    }
  };

  const handleBill = async (id) => {
    try {
      const res = await api.post(`/radiology/${id}/bill`);
      alert(res.data.message);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to bill radiology exam');
    }
  };

  const handleExamSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingExam) {
        await api.put(`/radiology/catalogue/${editingExam._id}`, examForm);
      } else {
        await api.post('/radiology/catalogue', examForm);
      }
      setShowExamModal(false);
      setEditingExam(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving exam');
    }
  };

  const toggleExamChoice = (examId) => {
    setOrderForm((prev) => ({
      ...prev,
      exams: prev.exams.includes(examId)
        ? prev.exams.filter((x) => x !== examId)
        : [...prev.exams, examId],
    }));
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Radiology &amp; Diagnostic Imaging</h1>
          <p className="page-subtitle">Worklist queue (urgent first), imaging reports, billing and exam catalogue</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-primary" onClick={() => setShowOrderModal(true)}>
            <Plus size={16} />
            <span>Order Radiology Exam</span>
          </button>
        </div>
      </div>

      <div className="tab-bar no-print">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'worklist' ? 'active' : ''}`}
          onClick={() => setActiveTab('worklist')}
        >
          Worklist ({orders.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'catalogue' ? 'active' : ''}`}
          onClick={() => setActiveTab('catalogue')}
        >
          Exam Catalogue ({catalogue.length})
        </button>
      </div>

      {activeTab === 'worklist' && (
        <>
          <div className="card no-print" style={{ padding: '0.875rem' }}>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div>
                <label className="form-label" htmlFor="rad-status">Queue Filter</label>
                <select
                  id="rad-status"
                  className="form-control"
                  style={{ width: '180px' }}
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                >
                  <option value="open">Open Worklist</option>
                  <option value="ordered">Ordered</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="done">Performed</option>
                  <option value="reported">Reported</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="all">All Orders</option>
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="rad-mod">Modality</label>
                <select
                  id="rad-mod"
                  className="form-control"
                  style={{ width: '180px' }}
                  value={filters.modality}
                  onChange={(e) => setFilters({ ...filters, modality: e.target.value })}
                >
                  <option value="">All Modalities</option>
                  {Object.entries(MODALITIES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="table-responsive" tabIndex={0} role="region" aria-label="Radiology Worklist">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Order #</th>
                    <th scope="col">Patient</th>
                    <th scope="col">Exam &amp; Modality</th>
                    <th scope="col">Referring Doctor</th>
                    <th scope="col">Status</th>
                    <th scope="col">Billing</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2rem' }}>Loading radiology worklist...</td></tr>
                  ) : orders.length > 0 ? (
                    orders.map((o) => (
                      <tr key={o._id} style={{ backgroundColor: o.urgent ? '#fef2f2' : undefined }}>
                        <td>
                          <strong>{o.order_number || o._id.slice(-6)}</strong>
                          {o.urgent && (
                            <div>
                              <span className="badge badge-danger"><AlertTriangle size={11} /> URGENT</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{o.patient?.name || o.patient_name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{o.patient?.patient_id}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{o.exam_name}</div>
                          <span className="badge badge-info">{MODALITIES[o.modality] || o.category}</span>
                        </td>
                        <td>
                          <div>{o.doctor?.name || o.doctor_name || '-'}</div>
                          {o.assigned_to_name && (
                            <span
                              className={`badge ${String(o.assigned_to?._id || o.assigned_to) === String(user?._id) ? 'badge-primary' : 'badge-info'}`}
                              style={{ fontSize: '0.68rem', marginTop: '2px' }}
                            >
                              {String(o.assigned_to?._id || o.assigned_to) === String(user?._id) ? '★ Assigned to You' : `Staff: ${o.assigned_to_name}`}
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${
                            o.status === 'reported' || o.status === 'completed' ? 'badge-success' :
                            o.status === 'cancelled' ? 'badge-danger' : 'badge-warning'
                          }`}>
                            {o.status}
                          </span>
                        </td>
                        <td>
                          {o.invoice_id ? (
                            <span className="badge badge-success">{o.invoice_id.invoice_number || 'Billed'}</span>
                          ) : (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleBill(o._id)}>
                              <Receipt size={13} /> Bill
                            </button>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {o.status === 'ordered' && (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleWorkflowAction(o._id, 'schedule')}>
                                <Calendar size={13} /> Schedule
                              </button>
                            )}
                            {['ordered', 'scheduled'].includes(o.status) && (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleWorkflowAction(o._id, 'done')}>
                                <CheckCircle size={13} /> Done
                              </button>
                            )}
                            {o.status !== 'cancelled' && (
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => openReportModal(o)}>
                                <Scan size={13} /> Report
                              </button>
                            )}
                            {(o.status === 'reported' || o.status === 'completed') && (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPrintOrder(o)}>
                                <Printer size={13} /> Print
                              </button>
                            )}
                            {!['reported', 'completed', 'cancelled'].includes(o.status) && (
                              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleWorkflowAction(o._id, 'cancel')} aria-label={`Cancel ${o.exam_name}`}>
                                <XCircle size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No radiology orders found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'catalogue' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Radiology Exam Catalogue</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingExam(null);
                setExamForm({ name: '', modality: 'xray', service: '', report_template: '', active: true });
                setShowExamModal(true);
              }}
            >
              <Plus size={14} /> Add Exam
            </button>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Radiology Catalogue">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Exam Name</th>
                  <th scope="col">Modality</th>
                  <th scope="col">Linked Billable Service</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {catalogue.map((ex) => (
                  <tr key={ex._id}>
                    <td style={{ fontWeight: 600 }}>{ex.name}</td>
                    <td><span className="badge badge-info">{MODALITIES[ex.modality] || ex.modality}</span></td>
                    <td>{ex.service ? `${ex.service.category} ($${ex.service.c_price})` : 'Not linked'}</td>
                    <td><span className={`badge ${ex.active ? 'badge-success' : 'badge-secondary'}`}>{ex.active ? 'Active' : 'Inactive'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingExam(ex);
                          setExamForm({
                            name: ex.name,
                            modality: ex.modality,
                            service: ex.service?._id || '',
                            report_template: ex.report_template || '',
                            active: ex.active,
                          });
                          setShowExamModal(true);
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Modal */}
      <ModalDialog open={showOrderModal} onClose={() => setShowOrderModal(false)} title="Order Radiology Examination">
        <form onSubmit={handleOrderSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="ro-pat">Patient *</label>
                <select id="ro-pat" className="form-control" required value={orderForm.patient} onChange={(e) => setOrderForm({ ...orderForm, patient: e.target.value })}>
                  <option value="">-- Select Patient --</option>
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.patient_id})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ro-doc">Ordering Doctor</label>
                <select id="ro-doc" className="form-control" value={orderForm.doctor} onChange={(e) => setOrderForm({ ...orderForm, doctor: e.target.value })}>
                  <option value="">-- Select Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ro-assigned">Appointed Radiology Staff (Optional)</label>
              <select
                id="ro-assigned"
                className="form-control"
                value={orderForm.assigned_to}
                onChange={(e) => setOrderForm({ ...orderForm, assigned_to: e.target.value })}
              >
                <option value="">-- Auto-Notify Radiology Department Staff --</option>
                {radStaff.map((s) => (
                  <option key={s._id} value={s._id}>{s.name} ({s.role})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <span className="form-label">Select Exams *</span>
              <div style={{ maxHeight: '190px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.5rem' }}>
                {catalogue.filter((c) => c.active).map((ex) => (
                  <label key={ex._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <input type="checkbox" checked={orderForm.exams.includes(ex._id)} onChange={() => toggleExamChoice(ex._id)} />
                      <span>{ex.name}</span>
                    </span>
                    <span className="badge badge-info">{MODALITIES[ex.modality]}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ro-notes">Clinical Notes / Indication</label>
              <textarea id="ro-notes" className="form-control" rows={2} value={orderForm.clinical_notes} onChange={(e) => setOrderForm({ ...orderForm, clinical_notes: e.target.value })} />
            </div>

            <div style={{ display: 'flex', gap: '1.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <input type="checkbox" checked={orderForm.urgent} onChange={(e) => setOrderForm({ ...orderForm, urgent: e.target.checked })} />
                <span>Mark Urgent</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <input type="checkbox" checked={orderForm.bill} onChange={(e) => setOrderForm({ ...orderForm, bill: e.target.checked })} />
                <span>Raise Invoice Immediately</span>
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowOrderModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Place Radiology Order</button>
          </div>
        </form>
      </ModalDialog>

      {/* Report Modal */}
      <ModalDialog open={Boolean(activeOrder)} onClose={() => setActiveOrder(null)} title={`Radiology Report: ${activeOrder?.exam_name || ''}`}>
        <form onSubmit={handleReportSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="rr-findings">Findings</label>
              <textarea id="rr-findings" className="form-control" rows={5} value={reportForm.findings} onChange={(e) => setReportForm({ ...reportForm, findings: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rr-imp">Impression *</label>
              <textarea id="rr-imp" className="form-control" rows={3} required value={reportForm.impression} onChange={(e) => setReportForm({ ...reportForm, impression: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setActiveOrder(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Finalize &amp; Sign Report</button>
          </div>
        </form>
      </ModalDialog>

      {/* Printable Report Modal */}
      <ModalDialog open={Boolean(printOrder)} onClose={() => setPrintOrder(null)} title={`Radiology Report — ${printOrder?.order_number || ''}`}>
        <div className="modal-body print-area">
          {printOrder && (
            <div>
              <h2 style={{ marginBottom: '0.25rem' }}>{printOrder.exam_name} ({MODALITIES[printOrder.modality]})</h2>
              <p style={{ color: '#64748b', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Patient: <strong>{printOrder.patient?.name || printOrder.patient_name}</strong> • Date: {printOrder.date} • Referring Dr: {printOrder.doctor_name || '-'}
              </p>
              <div style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '0.95rem', marginBottom: '0.25rem' }}>Findings</h3>
                <p style={{ whiteSpace: 'pre-wrap' }}>{printOrder.findings || 'No abnormalities detailed.'}</p>
              </div>
              <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: '6px' }}>
                <h3 style={{ fontSize: '0.95rem', marginBottom: '0.25rem' }}>Impression</h3>
                <p style={{ whiteSpace: 'pre-wrap', fontWeight: 600 }}>{printOrder.impression}</p>
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer no-print">
          <button type="button" className="btn btn-secondary" onClick={() => setPrintOrder(null)}>Close</button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Print Report
          </button>
        </div>
      </ModalDialog>

      {/* Catalogue Exam Modal */}
      <ModalDialog open={showExamModal} onClose={() => setShowExamModal(false)} title={editingExam ? 'Edit Radiology Exam' : 'Add Radiology Exam'}>
        <form onSubmit={handleExamSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="ex-name">Exam Name *</label>
              <input id="ex-name" className="form-control" required value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="ex-mod">Modality *</label>
                <select id="ex-mod" className="form-control" value={examForm.modality} onChange={(e) => setExamForm({ ...examForm, modality: e.target.value })}>
                  {Object.entries(MODALITIES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ex-srv">Linked Service (for Billing)</label>
                <select id="ex-srv" className="form-control" value={examForm.service} onChange={(e) => setExamForm({ ...examForm, service: e.target.value })}>
                  <option value="">-- Optional Service --</option>
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>{s.category} (${s.c_price})</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ex-tpl">Default Report Template</label>
              <textarea id="ex-tpl" className="form-control" rows={3} value={examForm.report_template} onChange={(e) => setExamForm({ ...examForm, report_template: e.target.value })} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <input type="checkbox" checked={examForm.active} onChange={(e) => setExamForm({ ...examForm, active: e.target.checked })} />
              <span>Active</span>
            </label>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowExamModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Exam</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Radiology;

