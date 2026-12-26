import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import ModalDialog from '../components/ModalDialog';
import { openAuthenticatedReportFile } from '../utils/blobFile';
import {
  Plus,
  Edit,
  ShieldAlert,
  Lock,
  Unlock,
  AlertTriangle,
  FileText,
  Upload,
} from 'lucide-react';

const Laboratory = () => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [orders, setOrders] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [labStaff, setLabStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Order Modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    patient: '',
    doctor: '',
    assigned_to: '',
    priority: 'routine',
    room_number: 'Lab Diagnostics - Room 108',
    slot_time: '9:00 AM - 5:00 PM',
    instructions: '',
    selectedTests: [],
  });

  // Result Entry & File Upload Modal
  const [showResultModal, setShowResultModal] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [testResults, setTestResults] = useState([]);
  const [reportSummary, setReportSummary] = useState('');
  const [reportFile, setReportFile] = useState(null);
  const [markReadyOnUpload, setMarkReadyOnUpload] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Emergency Override Modal
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideOrder, setOverrideOrder] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [overriding, setOverriding] = useState(false);

  const fetchLabData = async () => {
    try {
      setLoading(true);
      const [ordersRes, catRes, pRes, dRes, staffRes] = await Promise.all([
        api.get('/lab'),
        api.get('/lab/catalogue'),
        api.get('/patients?limit=100'),
        api.get('/doctors'),
        api.get('/staff/department-assignable').catch(() => null),
      ]);
      setOrders(ordersRes.data.data || []);
      setCatalogue(catRes.data.data || []);
      setPatients(pRes.data.data || []);
      setDoctors(dRes.data.data || []);
      if (staffRes?.data?.data?.laboratory) {
        setLabStaff(staffRes.data.data.laboratory);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabData();
  }, []);

  // Real-time socket listener
  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchLabData();
    socket.on('lab:new_order', refresh);
    socket.on('lab:status_changed', refresh);
    socket.on('lab:report_ready', refresh);
    socket.on('referral:received', refresh);
    return () => {
      socket.off('lab:new_order', refresh);
      socket.off('lab:status_changed', refresh);
      socket.off('lab:report_ready', refresh);
      socket.off('referral:received', refresh);
    };
  }, [socket]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.selectedTests.length) {
      alert('Please select at least one laboratory investigation.');
      return;
    }

    const testsToSubmit = orderForm.selectedTests.map((catId) => {
      const cat = catalogue.find((c) => c._id === catId);
      return {
        test_name: cat.category,
        category: cat.category,
        price: cat.price || 0,
        reference_range: cat.reference_range || '',
        status: 'pending',
      };
    });

    try {
      await api.post('/lab', {
        patient: orderForm.patient,
        doctor: orderForm.doctor,
        assigned_to: orderForm.assigned_to || null,
        priority: orderForm.priority,
        room_number: orderForm.room_number,
        slot_time: orderForm.slot_time,
        instructions: orderForm.instructions,
        tests: testsToSubmit,
      });

      setShowOrderModal(false);
      setOrderForm({
        patient: '',
        doctor: '',
        priority: 'routine',
        room_number: 'Lab Diagnostics - Room 108',
        slot_time: '9:00 AM - 5:00 PM',
        instructions: '',
        selectedTests: [],
      });
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error ordering test');
    }
  };

  const handleSampleStatus = async (orderId, sample_status) => {
    try {
      await api.post(`/lab/${orderId}/sample-status`, { sample_status });
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating sample status');
    }
  };

  const openResultModal = (order) => {
    setActiveOrder(order);
    setTestResults(
      order.tests.map((t) => ({
        _id: t._id,
        test_name: t.test_name,
        result: t.result || '',
        reference_range: t.reference_range || '',
        unit: t.unit || '',
        status: t.status || 'completed',
      }))
    );
    setReportSummary(order.report_summary || '');
    setReportFile(null);
    setMarkReadyOnUpload(true);
    setShowResultModal(true);
  };

  const handleUploadReportFile = async () => {
    if (!activeOrder || !reportFile) {
      alert('Please choose a PDF or image report file first.');
      return;
    }
    const fd = new FormData();
    fd.append('report', reportFile);
    fd.append('mark_ready', String(markReadyOnUpload));
    setUploadingFile(true);
    try {
      const res = await api.post(`/lab/${activeOrder._id}/upload-report`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setActiveOrder(res.data.data);
      setReportFile(null);
      fetchLabData();
      alert(res.data.message || 'Lab report file uploaded safely.');
    } catch (err) {
      alert(err.response?.data?.message || 'Error uploading report file');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleResultChange = (index, field, value) => {
    const updated = [...testResults];
    updated[index][field] = value;
    if (field === 'result' && value.trim()) {
      updated[index].status = 'completed';
    }
    setTestResults(updated);
  };

  const handleSaveResults = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/lab/${activeOrder._id}/results`, {
        tests: testResults,
        report_summary: reportSummary,
      });
      setShowResultModal(false);
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving lab results');
    }
  };

  const openEmergencyOverride = (order) => {
    setOverrideOrder(order);
    setOverrideReason('');
    setShowOverrideModal(true);
  };

  const handleEmergencyOverrideSubmit = async (e) => {
    e.preventDefault();
    if (!overrideReason.trim()) {
      alert('Clinical reason is mandatory.');
      return;
    }
    setOverriding(true);
    try {
      await api.post(`/lab/${overrideOrder._id}/emergency-override`, { reason: overrideReason.trim() });
      setShowOverrideModal(false);
      fetchLabData();
      alert('Emergency clinical override authorized. Diagnostic report is now unlocked.');
    } catch (err) {
      alert(err.response?.data?.message || 'Error executing clinical override');
    } finally {
      setOverriding(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Diagnostic Laboratory & Pathology</h1>
          <p className="page-subtitle">Investigation orders, sample tracking, partial reporting and payment gating</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowOrderModal(true)}>
          <Plus size={16} />
          <span>New Lab Order</span>
        </button>
      </div>

      {/* Orders List */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Order Ref #</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Requested Tests & Findings</th>
                <th>Sample Tracking</th>
                <th>Payment Gate</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading laboratory worklist...
                  </td>
                </tr>
              ) : orders.length > 0 ? (
                orders.map((o) => (
                  <tr key={o._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0284c7' }}>{o.order_number || 'LAB-ORD'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{o.date}</div>
                      <div style={{ fontSize: '0.74rem', color: '#475569' }}>{o.room_number || 'Room 108'} ({o.slot_time || '9:00 AM - 5:00 PM'})</div>
                      {o.priority === 'stat' && (
                        <span style={{ backgroundColor: '#dc2626', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800 }}>
                          STAT PRIORITY
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.patient?.name || o.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{o.patient?.patient_id}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.doctor?.name || o.doctor_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{o.doctor?.department}</div>
                      {o.assigned_to_name && (
                        <span
                          className={`badge ${String(o.assigned_to?._id || o.assigned_to) === String(user?._id) ? 'badge-primary' : 'badge-info'}`}
                          style={{ fontSize: '0.68rem', marginTop: '2px' }}
                        >
                          {String(o.assigned_to?._id || o.assigned_to) === String(user?._id) ? '★ Assigned to You' : `Tech: ${o.assigned_to_name}`}
                        </span>
                      )}
                    </td>
                    <td>
                      {o.tests?.map((t, idx) => (
                        <div key={idx} style={{ fontSize: '0.85rem', marginBottom: '2px' }}>
                          • <strong>{t.test_name}:</strong>{' '}
                          {t.result ? (
                            <span style={{ color: '#16a34a', fontWeight: 600 }}>{t.result} {t.unit}</span>
                          ) : (
                            <span style={{ color: '#d97706', fontSize: '0.75rem' }}>Pending</span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span className={`badge ${
                          o.sample_status === 'completed' ? 'badge-success' :
                          o.sample_status === 'processing' ? 'badge-info' :
                          o.sample_status === 'sample_collected' ? 'badge-warning' : 'badge-secondary'
                        }`}>
                          {o.sample_status?.replace('_', ' ') || 'ordered'}
                        </span>

                        {o.sample_status === 'ordered' && (
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '2px 6px' }}
                            onClick={() => handleSampleStatus(o._id, 'sample_collected')}
                          >
                            Collect Sample
                          </button>
                        )}
                        {o.sample_status === 'sample_collected' && (
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '2px 6px' }}
                            onClick={() => handleSampleStatus(o._id, 'processing')}
                          >
                            Start Processing
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      {o.payment_status === 'paid' ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#16a34a', fontWeight: 600, fontSize: '0.8rem' }}>
                          <Unlock size={14} /> Paid (${o.total_amount || 0})
                        </span>
                      ) : o.emergency_override?.is_overridden ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#ea580c', fontWeight: 700, fontSize: '0.8rem' }} title={o.emergency_override.override_reason}>
                          <ShieldAlert size={14} /> Clinical Override
                        </span>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#dc2626', fontWeight: 700, fontSize: '0.8rem' }}>
                            <Lock size={14} /> Unpaid (${o.total_amount || 0})
                          </span>
                          <button
                            className="btn btn-outline-danger btn-sm"
                            style={{ fontSize: '0.7rem', padding: '1px 5px' }}
                            onClick={() => openEmergencyOverride(o)}
                          >
                            Emergency Override
                          </button>
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {(o.report_file?.storage_key || o.report_file_url) && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              openAuthenticatedReportFile(
                                o.report_file_url || `/api/lab/${o._id}/report-file`,
                                o.report_file?.original_name || `${o.order_number}-report`
                              ).catch((err) => alert(err.response?.data?.message || 'Unable to open report file'))
                            }
                          >
                            <FileText size={14} />
                            <span>Open File</span>
                          </button>
                        )}
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => openResultModal(o)}>
                          <Edit size={14} />
                          <span>Results / Upload</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No laboratory requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Lab Order Dialog */}
      <ModalDialog
        open={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        title="Create Diagnostic Lab Request"
      >
        <form onSubmit={handleCreateOrder}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Patient *</label>
              <select
                className="form-control"
                value={orderForm.patient}
                onChange={(e) => setOrderForm({ ...orderForm, patient: e.target.value })}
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
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Requesting Doctor *</label>
                <select
                  className="form-control"
                  value={orderForm.doctor}
                  onChange={(e) => setOrderForm({ ...orderForm, doctor: e.target.value })}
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
              <div className="form-group">
                <label className="form-label">Investigation Urgency</label>
                <select
                  className="form-control"
                  value={orderForm.priority}
                  onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}
                >
                  <option value="routine">Routine</option>
                  <option value="urgent">Urgent</option>
                  <option value="stat">STAT Emergency</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Lab Room Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={orderForm.room_number}
                  onChange={(e) => setOrderForm({ ...orderForm, room_number: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Collection Slot</label>
                <input
                  type="text"
                  className="form-control"
                  value={orderForm.slot_time}
                  onChange={(e) => setOrderForm({ ...orderForm, slot_time: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Appointed Lab Technician (Optional)</label>
              <select
                className="form-control"
                value={orderForm.assigned_to}
                onChange={(e) => setOrderForm({ ...orderForm, assigned_to: e.target.value })}
              >
                <option value="">-- Auto-Notify All Active Lab Technicians --</option>
                {labStaff.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Clinical Indication / Instructions</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Fasting 12 hrs, check electrolytes"
                value={orderForm.instructions}
                onChange={(e) => setOrderForm({ ...orderForm, instructions: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Select Tests to Order *</label>
              <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #e2e8f0', padding: '0.75rem', borderRadius: '6px' }}>
                {catalogue.map((cat) => {
                  const isSelected = orderForm.selectedTests.includes(cat._id);
                  return (
                    <label
                      key={cat._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.35rem 0',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setOrderForm({ ...orderForm, selectedTests: [...orderForm.selectedTests, cat._id] });
                          } else {
                            setOrderForm({ ...orderForm, selectedTests: orderForm.selectedTests.filter((id) => id !== cat._id) });
                          }
                        }}
                      />
                      <span>
                        <strong>{cat.category}</strong> - Ref: {cat.reference_range || 'Normal'} (${cat.price})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowOrderModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Submit Lab Request
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Enter Lab Results & Report File Upload Dialog */}
      <ModalDialog
        open={showResultModal}
        onClose={() => setShowResultModal(false)}
        title={`Lab Results & Report Upload - ${activeOrder?.patient?.name || activeOrder?.patient_name || ''}`}
        large
      >
        <form onSubmit={handleSaveResults}>
          <div className="modal-body">
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.85rem', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                Attach Signed Diagnostic Report (PDF, PNG, JPG, WEBP — max 5 MB)
              </div>
              {activeOrder?.report_file?.original_name && (
                <div style={{ fontSize: '0.8rem', color: '#15803d', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span>Uploaded: <strong>{activeOrder.report_file.original_name}</strong> ({Math.round((activeOrder.report_file.size || 0) / 1024)} KB)</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      openAuthenticatedReportFile(
                        activeOrder.report_file_url || `/api/lab/${activeOrder._id}/report-file`,
                        activeOrder.report_file.original_name
                      ).catch((err) => alert(err.response?.data?.message || 'Unable to preview report'))
                    }
                  >
                    Preview Uploaded File
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={markReadyOnUpload}
                    onChange={(e) => setMarkReadyOnUpload(e.target.checked)}
                  />
                  <span>Mark report ready &amp; notify patient/doctor</span>
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!reportFile || uploadingFile}
                  onClick={handleUploadReportFile}
                >
                  <Upload size={14} />
                  <span>{uploadingFile ? 'Uploading...' : 'Upload Report File'}</span>
                </button>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.85rem' }}>
              Partial results can be saved if a culture or biopsy is still pending analysis.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
              {testResults.map((t, index) => (
                <div key={index} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.85rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <strong>{t.test_name}</strong>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Reference: {t.reference_range || 'Normal'}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.5fr', gap: '0.5rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Observed Value</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. 14.2 or Negative"
                        value={t.result}
                        onChange={(e) => handleResultChange(index, 'result', e.target.value)}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Unit</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. g/dL, mg/dL"
                        value={t.unit}
                        onChange={(e) => handleResultChange(index, 'unit', e.target.value)}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Status</label>
                      <select
                        className="form-control"
                        value={t.status}
                        onChange={(e) => handleResultChange(index, 'status', e.target.value)}
                      >
                        <option value="pending">Pending</option>
                        <option value="in-progress">In-Progress / Incubating</option>
                        <option value="completed">Completed &amp; Verified</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label">Pathologist Summary &amp; Clinical Impression</label>
              <textarea
                className="form-control"
                rows={2}
                value={reportSummary}
                onChange={(e) => setReportSummary(e.target.value)}
                placeholder="General diagnostic summary..."
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowResultModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Results &amp; Complete Report
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Emergency Override Dialog */}
      <ModalDialog
        open={showOverrideModal}
        onClose={() => setShowOverrideModal(false)}
        title="Emergency Clinical Override"
      >
        <form onSubmit={handleEmergencyOverrideSubmit}>
          <div className="modal-body">
            <div style={{ backgroundColor: '#fff7ed', border: '1px solid #ffedd5', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem', color: '#9a3412' }}>
              <strong>Audited Clinical Action:</strong> Overrides the payment gate to unlock diagnostic test findings for immediate clinical care. Recorded in the audit log.
            </div>

            <div style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>
              <div><strong>Order #:</strong> {overrideOrder?.order_number}</div>
              <div><strong>Patient:</strong> {overrideOrder?.patient?.name || overrideOrder?.patient_name}</div>
              <div><strong>Unpaid Fee:</strong> ${overrideOrder?.total_amount || 0}</div>
            </div>

            <div className="form-group">
              <label className="form-label">Mandatory Emergency Reason *</label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="e.g. Critical ICU patient requiring urgent electrolyte balance..."
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowOverrideModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={overriding}>
              {overriding ? 'Authorizing Override...' : 'Authorize Clinical Release'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Laboratory;
