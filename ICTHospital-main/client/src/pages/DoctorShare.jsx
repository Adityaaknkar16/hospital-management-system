import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { useAuth } from '../context/AuthContext';
import { Handshake, Plus, CheckCircle, DollarSign, Trash2, Users } from 'lucide-react';

const DoctorShare = () => {
  const { hasPermission } = useAuth();
  const canApprove = hasPermission('doctor_share_approve');

  const [activeTab, setActiveTab] = useState('report');
  const [loading, setLoading] = useState(true);

  // Report state
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const today = now.toISOString().split('T')[0];

  const [filters, setFilters] = useState({ from: monthStart, to: today, doctor: '', role: '', status: '', paid: '' });
  const [shares, setShares] = useState([]);
  const [byDoctor, setByDoctor] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [payoutRef, setPayoutRef] = useState('');

  // Policies state
  const [policiesData, setPoliciesData] = useState({ policies: [], doctors: [], services: [], departments: [], patientTypes: [] });
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [policyForm, setPolicyForm] = useState({ name: '', notes: '', doctor_percent: 50 });
  const [showRuleModal, setShowRuleModal] = useState(null); // policy object
  const [ruleForm, setRuleForm] = useState({ service: '', department: '', patient_type: '', doctor_percent: 50, referral_percent: 0 });
  const [assignPolicy, setAssignPolicy] = useState(null);
  const [assignDoctors, setAssignDoctors] = useState([]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
      const res = await api.get(`/doctor-share/report?${q.toString()}`);
      setShares(res.data.data.shares || []);
      setByDoctor(res.data.data.byDoctor || []);
      setSelectedIds([]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPolicies = async () => {
    try {
      const res = await api.get('/doctor-share/policies');
      setPoliciesData(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPolicies();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [filters]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleApprove = async () => {
    if (selectedIds.length === 0) return;
    try {
      await api.post('/doctor-share/approve', { ids: selectedIds });
      fetchReport();
    } catch (err) {
      popupApiError(err, 'Error approving shares');
    }
  };

  const handlePay = async () => {
    if (selectedIds.length === 0) return;
    try {
      await api.post('/doctor-share/pay', { ids: selectedIds, reference: payoutRef });
      setPayoutRef('');
      fetchReport();
    } catch (err) {
      popupApiError(err, 'Error paying out shares');
    }
  };

  const handleCreatePolicy = async (e) => {
    e.preventDefault();
    try {
      await api.post('/doctor-share/policies', policyForm);
      setShowPolicyModal(false);
      setPolicyForm({ name: '', notes: '', doctor_percent: 50 });
      fetchPolicies();
    } catch (err) {
      popupApiError(err, 'Error creating policy');
    }
  };

  const handleDeletePolicy = async (id) => {
    const ok = await confirmAction({
      title: 'Delete Share Policy',
      message: 'Delete this share policy?',
      confirmText: 'Delete Policy',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/doctor-share/policies/${id}`);
      fetchPolicies();
    } catch (err) {
      popupApiError(err, 'Unable to delete policy');
    }
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/doctor-share/policies/${showRuleModal._id}/rules`, ruleForm);
      setShowRuleModal(null);
      setRuleForm({ service: '', department: '', patient_type: '', doctor_percent: 50, referral_percent: 0 });
      fetchPolicies();
    } catch (err) {
      popupApiError(err, 'Error adding rule');
    }
  };

  const handleDeleteRule = async (ruleId) => {
    try {
      await api.delete(`/doctor-share/rules/${ruleId}`);
      fetchPolicies();
    } catch (err) {
      popupApiError(err, 'Error deleting rule');
    }
  };

  const openAssignModal = (policy) => {
    setAssignPolicy(policy);
    setAssignDoctors(policy.doctors.map((d) => d._id));
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/doctor-share/policies/${assignPolicy._id}/assign`, { doctors: assignDoctors });
      setAssignPolicy(null);
      fetchPolicies();
    } catch (err) {
      popupApiError(err, 'Error assigning doctors');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Share Policies &amp; Payouts</h1>
          <p className="page-subtitle">Commission calculation rules, paid-invoice share approval and accounting expense payouts</p>
        </div>
        {canApprove && activeTab === 'policies' && (
          <button type="button" className="btn btn-primary" onClick={() => setShowPolicyModal(true)}>
            <Plus size={16} /> New Share Policy
          </button>
        )}
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${activeTab === 'report' ? 'active' : ''}`} onClick={() => setActiveTab('report')}>
          Share Report &amp; Payout
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'policies' ? 'active' : ''}`} onClick={() => setActiveTab('policies')}>
          Share Policies ({policiesData.policies.length})
        </button>
      </div>

      {activeTab === 'report' && (
        <>
          <div className="card" style={{ padding: '0.875rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <div>
                <label className="form-label" htmlFor="ds-from">From</label>
                <input id="ds-from" type="date" className="form-control" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
              </div>
              <div>
                <label className="form-label" htmlFor="ds-to">To</label>
                <input id="ds-to" type="date" className="form-control" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
              </div>
              <div>
                <label className="form-label" htmlFor="ds-doc">Doctor</label>
                <select id="ds-doc" className="form-control" value={filters.doctor} onChange={(e) => setFilters({ ...filters, doctor: e.target.value })}>
                  <option value="">All Doctors</option>
                  {policiesData.doctors.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="ds-status">Share Status</label>
                <select id="ds-status" className="form-control" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                  <option value="">All</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="ds-paid">Invoice Settlement</label>
                <select id="ds-paid" className="form-control" value={filters.paid} onChange={(e) => setFilters({ ...filters, paid: e.target.value })}>
                  <option value="">Any</option>
                  <option value="paid">Paid in Full</option>
                  <option value="unpaid">Unpaid / Balance Due</option>
                </select>
              </div>
            </div>
          </div>

          {byDoctor.length > 0 && (
            <div className="card">
              <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Summary by Doctor</h2>
              <div className="table-responsive" tabIndex={0} role="region" aria-label="Doctor Share Totals">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Doctor</th>
                      <th scope="col">Pending</th>
                      <th scope="col">Approved</th>
                      <th scope="col">Paid</th>
                      <th scope="col">Hospital Kept</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byDoctor.map((d) => (
                      <tr key={d.doctor_id}>
                        <td style={{ fontWeight: 600 }}>{d.doctor_name}</td>
                        <td>${d.pending.toFixed(2)}</td>
                        <td style={{ color: '#0284c7', fontWeight: 600 }}>${d.approved.toFixed(2)}</td>
                        <td style={{ color: '#16a34a', fontWeight: 600 }}>${d.paid.toFixed(2)}</td>
                        <td>${d.hospital.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Share Lines ({shares.length})</h2>
              {canApprove && selectedIds.length > 0 && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleApprove}>
                    <CheckCircle size={14} /> Approve Selected ({selectedIds.length})
                  </button>
                  <input
                    type="text"
                    className="form-control"
                    style={{ width: '160px', padding: '0.3rem 0.5rem' }}
                    placeholder="Payout ref..."
                    value={payoutRef}
                    onChange={(e) => setPayoutRef(e.target.value)}
                  />
                  <button type="button" className="btn btn-success btn-sm" onClick={handlePay}>
                    <DollarSign size={14} /> Pay Approved
                  </button>
                </div>
              )}
            </div>

            <div className="table-responsive" tabIndex={0} role="region" aria-label="Doctor Share Line Items">
              <table className="table">
                <thead>
                  <tr>
                    {canApprove && <th scope="col">Select</th>}
                    <th scope="col">Invoice #</th>
                    <th scope="col">Date</th>
                    <th scope="col">Doctor (Role)</th>
                    <th scope="col">Service</th>
                    <th scope="col">Base / %</th>
                    <th scope="col">Share</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>Loading shares...</td></tr>
                  ) : shares.length > 0 ? (
                    shares.map((s) => (
                      <tr key={s._id}>
                        {canApprove && (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select share ${s.invoice?.invoice_number} ${s.service_name}`}
                              checked={selectedIds.includes(s._id)}
                              disabled={s.status === 'paid'}
                              onChange={() => toggleSelect(s._id)}
                            />
                          </td>
                        )}
                        <td>
                          <strong>{s.invoice?.invoice_number}</strong>
                          <div style={{ fontSize: '0.72rem', color: s.invoice?.balance <= 0.01 ? '#16a34a' : '#d97706' }}>
                            {s.invoice?.balance <= 0.01 ? 'Invoice Paid' : `Due $${s.invoice?.balance}`}
                          </div>
                        </td>
                        <td>{s.invoice?.date}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{s.doctor?.name || s.doctor_name}</div>
                          <span className="badge badge-secondary">{s.role}</span>
                        </td>
                        <td>{s.service_name}</td>
                        <td>${s.base_amount} × {s.percent}%</td>
                        <td style={{ fontWeight: 700 }}>${s.amount.toFixed(2)}</td>
                        <td>
                          <span className={`badge ${s.status === 'paid' ? 'badge-success' : s.status === 'approved' ? 'badge-info' : 'badge-warning'}`}>
                            {s.status}
                          </span>
                          {s.payout_ref && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{s.payout_ref}</div>}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No doctor share lines match this filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'policies' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {policiesData.policies.map((pol) => (
            <div key={pol._id} className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <div>
                  <h2 className="card-title"><Handshake size={16} /> {pol.name}</h2>
                  {pol.notes && <p style={{ fontSize: '0.82rem', color: '#64748b' }}>{pol.notes}</p>}
                  <div style={{ fontSize: '0.8rem', marginTop: '0.35rem', color: '#0369a1' }}>
                    Assigned Doctors ({pol.doctors.length}): {pol.doctors.map((d) => d.name).join(', ') || 'None'}
                  </div>
                </div>
                {canApprove && (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAssignModal(pol)}>
                      <Users size={14} /> Assign Doctors
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowRuleModal(pol)}>
                      <Plus size={14} /> Add Rule
                    </button>
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeletePolicy(pol._id)} aria-label={`Delete ${pol.name}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div className="table-responsive" tabIndex={0} role="region" aria-label={`Rules for ${pol.name}`}>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Service</th>
                      <th scope="col">Department</th>
                      <th scope="col">Patient Type</th>
                      <th scope="col">Performing %</th>
                      <th scope="col">Referring %</th>
                      {canApprove && <th scope="col" style={{ textAlign: 'right' }}>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {pol.rules.map((r) => (
                      <tr key={r._id}>
                        <td>{r.service?.category || 'Any service'}</td>
                        <td>{r.department || 'Any department'}</td>
                        <td>{r.patient_type?.name || 'Any patient type'}</td>
                        <td><strong>{r.doctor_percent}%</strong></td>
                        <td>{r.referral_percent}%</td>
                        {canApprove && (
                          <td style={{ textAlign: 'right' }}>
                            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteRule(r._id)} aria-label="Delete rule">
                              <Trash2 size={13} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Policy Modal */}
      <ModalDialog open={showPolicyModal} onClose={() => setShowPolicyModal(false)} title="Create Doctor Share Policy">
        <form onSubmit={handleCreatePolicy}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="sp-name">Policy Name *</label>
              <input id="sp-name" className="form-control" required value={policyForm.name} onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })} placeholder="e.g. Standard Consultant 60/40" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sp-pct">Default Catch-all Doctor Share % *</label>
              <input id="sp-pct" type="number" min="0" max="100" className="form-control" required value={policyForm.doctor_percent} onChange={(e) => setPolicyForm({ ...policyForm, doctor_percent: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sp-notes">Notes</label>
              <input id="sp-notes" className="form-control" value={policyForm.notes} onChange={(e) => setPolicyForm({ ...policyForm, notes: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowPolicyModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Policy</button>
          </div>
        </form>
      </ModalDialog>

      {/* Add Rule Modal */}
      <ModalDialog open={Boolean(showRuleModal)} onClose={() => setShowRuleModal(null)} title={`Add Rule to ${showRuleModal?.name || ''}`}>
        <form onSubmit={handleAddRule}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="sr-srv">Service (optional — blank matches any)</label>
              <select id="sr-srv" className="form-control" value={ruleForm.service} onChange={(e) => setRuleForm({ ...ruleForm, service: e.target.value })}>
                <option value="">Any Service</option>
                {policiesData.services.map((s) => <option key={s._id} value={s._id}>{s.category}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="sr-dept">Department (optional)</label>
                <select id="sr-dept" className="form-control" value={ruleForm.department} onChange={(e) => setRuleForm({ ...ruleForm, department: e.target.value })}>
                  <option value="">Any Department</option>
                  {policiesData.departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sr-pt">Patient Type (optional)</label>
                <select id="sr-pt" className="form-control" value={ruleForm.patient_type} onChange={(e) => setRuleForm({ ...ruleForm, patient_type: e.target.value })}>
                  <option value="">Any Patient Type</option>
                  {policiesData.patientTypes.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="sr-dp">Performing Doctor % *</label>
                <input id="sr-dp" type="number" min="0" max="100" step="0.1" className="form-control" required value={ruleForm.doctor_percent} onChange={(e) => setRuleForm({ ...ruleForm, doctor_percent: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sr-rp">Referring Doctor %</label>
                <input id="sr-rp" type="number" min="0" max="100" step="0.1" className="form-control" value={ruleForm.referral_percent} onChange={(e) => setRuleForm({ ...ruleForm, referral_percent: Number(e.target.value) })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowRuleModal(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Rule</button>
          </div>
        </form>
      </ModalDialog>

      {/* Assign Doctors Modal */}
      <ModalDialog open={Boolean(assignPolicy)} onClose={() => setAssignPolicy(null)} title={`Assign Doctors to ${assignPolicy?.name || ''}`}>
        <form onSubmit={handleAssignSubmit}>
          <div className="modal-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
              {policiesData.doctors.map((d) => (
                <label key={d._id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={assignDoctors.includes(d._id)}
                    onChange={(e) => {
                      setAssignDoctors((prev) =>
                        e.target.checked ? [...prev, d._id] : prev.filter((id) => id !== d._id)
                      );
                    }}
                  />
                  <span><strong>{d.name}</strong> ({d.department})</span>
                </label>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setAssignPolicy(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Doctor Assignment</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default DoctorShare;

