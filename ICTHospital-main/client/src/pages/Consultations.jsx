import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { popupApiError, notifyWarning, confirmAction } from '../utils/actionPopup';
import { useSocket } from '../context/SocketContext';
import { openAuthenticatedReportFile } from '../utils/blobFile';
import {
  Stethoscope,
  Save,
  CheckCircle,
  Printer,
  ArrowLeft,
  FlaskConical,
  Scan,
  Bookmark,
  Trash2,
  Clock,
  Pill,
  Plus,
} from 'lucide-react';

const DEFAULT_SYSTEMS = {
  gpe: 'General physical examination',
  heent: 'HEENT',
  cvs: 'Cardiovascular',
  chest: 'Chest and lungs',
  abdomen: 'Abdomen',
  cns: 'Neurological',
  msk: 'Musculoskeletal',
  skin: 'Skin',
};

const DEFAULT_PAST = {
  diabetes: 'Diabetes',
  hypertension: 'Hypertension',
  asthma: 'Asthma',
  ihd: 'Ischaemic heart disease',
  epilepsy: 'Epilepsy',
  bleeding: 'Bleeding disorder',
  tb: 'Tuberculosis',
  hepatitis: 'Hepatitis',
};

const DEFAULT_VACCINES = [
  'BCG', 'OPV/IPV', 'Pentavalent (DTP-HepB-Hib)', 'PCV', 'Rotavirus',
  'Measles/MR', 'Typhoid', 'Td (adult)', 'Hepatitis B', 'Influenza', 'COVID-19',
];

const Consultations = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();

  // List View state
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [doctorFilter, setDoctorFilter] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [todayVisits, setTodayVisits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Visit Workbench state
  const { socket } = useSocket();
  const [visitData, setVisitData] = useState(null);
  const [assignableStaff, setAssignableStaff] = useState({ laboratory: [], radiology: [], pharmacy: [] });
  const [catalogueMedicines, setCatalogueMedicines] = useState([]);
  const [activeTab, setActiveTab] = useState('clinical');
  const [statusMessage, setStatusMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const refreshVisitOrders = useCallback(async () => {
    if (!appointmentId) return;
    try {
      const res = await api.get(`/consultations/visit/${appointmentId}`);
      if (res.data?.success) {
        setVisitData(res.data.data);
      }
    } catch (err) {
      console.error('Error refreshing consultation visit data', err);
    }
  }, [appointmentId]);

  useEffect(() => {
    if (!socket || !appointmentId) return;
    const onDiagnosticUpdate = () => refreshVisitOrders();
    socket.on('lab:new_order', onDiagnosticUpdate);
    socket.on('lab:status_changed', onDiagnosticUpdate);
    socket.on('lab:report_ready', onDiagnosticUpdate);
    socket.on('radiology:new_order', onDiagnosticUpdate);
    socket.on('radiology:status_changed', onDiagnosticUpdate);
    socket.on('prescription:new', onDiagnosticUpdate);
    socket.on('prescription:dispensed', onDiagnosticUpdate);
    return () => {
      socket.off('lab:new_order', onDiagnosticUpdate);
      socket.off('lab:status_changed', onDiagnosticUpdate);
      socket.off('lab:report_ready', onDiagnosticUpdate);
      socket.off('radiology:new_order', onDiagnosticUpdate);
      socket.off('radiology:status_changed', onDiagnosticUpdate);
      socket.off('prescription:new', onDiagnosticUpdate);
      socket.off('prescription:dispensed', onDiagnosticUpdate);
    };
  }, [socket, appointmentId, refreshVisitOrders]);

  const handleOrderSelectedDiagnostics = async (targetAction = 'awaiting_reports') => {
    if (!appointmentId) return;
    const validPharmCount = (form.pharmacy_items || []).filter((it) => String(it.medicine_name || '').trim()).length;
    if (form.lab_test_ids.length === 0 && form.radiology_exam_ids.length === 0 && validPharmCount === 0) {
      setStatusMessage('Please select at least one Lab test, Radiology exam, or Pharmacy medication first.');
      notifyWarning('Please select at least one Lab test, Radiology exam, or Pharmacy medication first.');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`/consultations/visit/${appointmentId}`, {
        ...form,
        pharmacy_items: (form.pharmacy_items || []).filter((it) => String(it.medicine_name || '').trim()),
        action: targetAction,
      });
      setForm((prev) => ({
        ...prev,
        lab_test_ids: [],
        lab_assigned_to: '',
        radiology_exam_ids: [],
        radiology_assigned_to: '',
        radiology_urgent: false,
        pharmacy_assigned_to: '',
        pharmacy_items: [],
        pharmacy_advice: '',
      }));
      await refreshVisitOrders();
      setStatusMessage(
        res.data?.message ||
          'Referrals sent live to appointed Department Staff, OPD Queue, and Dashboard.'
      );
    } catch (err) {
      popupApiError(err, 'Error ordering referrals');
    } finally {
      setSaving(false);
    }
  };

  const [form, setForm] = useState({
    presenting_complaint: '',
    history: '',
    provisional_diagnosis: '',
    diagnosis: '',
    plan: '',
    treatment: '',
    follow_up_date: '',
    follow_up_notes: '',
    allergies: '',
    examination: {},
    past_history: {},
    social_history: {},
    specialty: { gynae: {}, dental: {}, eye: {} },
    immunizations: {},
    vitals: { b_p: '', pulse: '', temprature: '', weight: '' },
    lab_test_ids: [],
    lab_assigned_to: '',
    radiology_exam_ids: [],
    radiology_assigned_to: '',
    radiology_urgent: false,
    pharmacy_assigned_to: '',
    pharmacy_items: [],
    pharmacy_advice: '',
    template_name: '',
  });

  const fetchList = async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams({ date });
      if (doctorFilter) q.set('doctor', doctorFilter);
      const [cRes, dRes, qRes] = await Promise.all([
        api.get(`/consultations?${q.toString()}`),
        api.get('/doctors'),
        api.get(`/opd/queue?date=${date}&includeAll=true`),
      ]);
      setConsultations(cRes.data.data || []);
      setDoctors(dRes.data.data || []);
      setTodayVisits(qRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchVisit = async (id) => {
    try {
      setLoading(true);
      const [res, staffRes, medRes] = await Promise.all([
        api.get(`/consultations/visit/${id}`),
        api.get('/staff/department-assignable', { skipErrorToast: true }).catch(() => null),
        api.get('/medicines', { skipErrorToast: true }).catch(() => null),
      ]);
      const d = res.data.data;
      setVisitData(d);
      if (staffRes?.data?.data) setAssignableStaff(staffRes.data.data);
      if (medRes?.data?.data) setCatalogueMedicines(medRes.data.data);
      const c = d.consultation || {};
      setForm({
        presenting_complaint: c.presenting_complaint || c.chief_complaint || '',
        history: c.history || '',
        provisional_diagnosis: c.provisional_diagnosis || '',
        diagnosis: c.diagnosis || '',
        plan: c.plan || c.treatment_plan || '',
        treatment: c.treatment || '',
        follow_up_date: c.follow_up_date || '',
        follow_up_notes: c.follow_up_notes || '',
        allergies: c.allergies || '',
        examination: c.examination || {},
        past_history: c.past_history || {},
        social_history: c.social_history || {},
        specialty: {
          gynae: c.specialty?.gynae || {},
          dental: c.specialty?.dental || {},
          eye: c.specialty?.eye || {},
        },
        immunizations: c.immunizations || {},
        vitals: c.vitals || {
          b_p: d.visit?.b_p || '',
          pulse: d.visit?.pulse || '',
          temprature: d.visit?.temprature || '',
          weight: d.visit?.weight || '',
        },
        lab_test_ids: [],
        lab_assigned_to: '',
        radiology_exam_ids: [],
        radiology_assigned_to: '',
        radiology_urgent: false,
        pharmacy_assigned_to: '',
        pharmacy_items: [],
        pharmacy_advice: '',
        template_name: '',
      });
    } catch (err) {
      popupApiError(err, 'Unable to load consultation visit');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (appointmentId) {
      fetchVisit(appointmentId);
    } else {
      fetchList();
    }
  }, [appointmentId, date, doctorFilter]);

  const applyTemplate = (tplId) => {
    const tpl = visitData?.templates?.find((t) => t._id === tplId);
    if (!tpl || !tpl.fields) return;
    setForm((prev) => ({
      ...prev,
      presenting_complaint: tpl.fields.presenting_complaint || prev.presenting_complaint,
      history: tpl.fields.history || prev.history,
      provisional_diagnosis: tpl.fields.provisional_diagnosis || prev.provisional_diagnosis,
      diagnosis: tpl.fields.diagnosis || prev.diagnosis,
      plan: tpl.fields.plan || prev.plan,
      treatment: tpl.fields.treatment || prev.treatment,
      follow_up_notes: tpl.fields.follow_up_notes || prev.follow_up_notes,
    }));
  };

  const handleDeleteTemplate = async (tplId) => {
    const ok = await confirmAction({
      title: 'Delete Consultation Template',
      message: 'Delete this consultation template?',
      confirmText: 'Delete Template',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/consultations/templates/${tplId}`);
      fetchVisit(appointmentId);
    } catch (err) {
      popupApiError(err, 'Error deleting template');
    }
  };

  const handleSave = async (action = 'save') => {
    try {
      setSaving(true);
      const res = await api.post(`/consultations/visit/${appointmentId}`, { ...form, action });
      setStatusMessage(res.data.message);
      await fetchVisit(appointmentId);
    } catch (err) {
      popupApiError(err, 'Error saving consultation');
    } finally {
      setSaving(false);
    }
  };

  const toggleId = (listKey, id) => {
    setForm((prev) => {
      const curr = prev[listKey] || [];
      return {
        ...prev,
        [listKey]: curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id],
      };
    });
  };

  if (!appointmentId) {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">OPD Consultations</h1>
            <p className="page-subtitle">Clinical visit notes, system exams, specialty assessments, and order entry</p>
          </div>
        </div>

        <div className="card" style={{ padding: '0.875rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' }}>
            <div>
              <label className="form-label" htmlFor="consult-date">Date</label>
              <input
                id="consult-date"
                type="date"
                className="form-control"
                style={{ width: '170px' }}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="consult-doc">Doctor</label>
              <select
                id="consult-doc"
                className="form-control"
                style={{ width: '240px' }}
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
              >
                <option value="">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Today's OPD Visits ({todayVisits.length})</h2>
            <Link to="/opd-queue" className="btn btn-secondary btn-sm">Open OPD Queue</Link>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="OPD Visits for Consultation">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Patient</th>
                  <th scope="col">Doctor</th>
                  <th scope="col">Vitals</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Consultation</th>
                </tr>
              </thead>
              <tbody>
                {todayVisits.length > 0 ? (
                  todayVisits.map((v) => (
                    <tr key={v._id}>
                      <td><strong>#{v.token_no || '-'}</strong></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{v.patient?.name || v.patient_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{v.patient?.patient_id}</div>
                      </td>
                      <td>{v.doctor?.name || v.doctor_name}</td>
                      <td style={{ fontSize: '0.8rem' }}>
                        {v.b_p ? `BP ${v.b_p} • Pulse ${v.pulse}` : 'Not recorded'}
                      </td>
                      <td><span className="badge badge-info">{v.status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/consultations/visit/${v._id}`} className="btn btn-primary btn-sm">
                          <Stethoscope size={14} />
                          <span>Open Note</span>
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '1.75rem' }}>
                      No OPD visits found for {date}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recorded Consultation Notes ({consultations.length})</h2>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Saved Consultation Notes">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Patient</th>
                  <th scope="col">Doctor</th>
                  <th scope="col">Complaint</th>
                  <th scope="col">Diagnosis</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem' }}>Loading consultations...</td></tr>
                ) : consultations.length > 0 ? (
                  consultations.map((c) => (
                    <tr key={c._id}>
                      <td>{c.date}</td>
                      <td style={{ fontWeight: 600 }}>{c.patient?.name || c.patient_name}</td>
                      <td>{c.doctor?.name || c.doctor_name}</td>
                      <td>{c.presenting_complaint || c.chief_complaint || '-'}</td>
                      <td>{c.diagnosis || c.provisional_diagnosis || '-'}</td>
                      <td>
                        <span className={`badge ${c.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                          {c.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {c.appointment?._id && (
                          <Link to={`/consultations/visit/${c.appointment._id}`} className="btn btn-secondary btn-sm">
                            View / Edit
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: '1.75rem' }}>
                      No consultation notes recorded for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !visitData) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading consultation workbench...</div>;
  }

  const systems = visitData?.systems || DEFAULT_SYSTEMS;
  const pastMap = visitData?.pastConditions || DEFAULT_PAST;
  const vaccines = visitData?.vaccines || DEFAULT_VACCINES;
  const patient = visitData?.patient;
  const doctor = visitData?.doctor;
  const visit = visitData?.visit;

  // Live Naegele preview
  const computeEddPreview = (lmp) => {
    if (!lmp) return null;
    const d = new Date(lmp);
    if (Number.isNaN(d.getTime())) return null;
    const edd = new Date(d.getTime() + 280 * 86400000).toISOString().split('T')[0];
    const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
    return { edd, ga: diff >= 0 ? `${Math.floor(diff / 7)}w ${diff % 7}d` : 'N/A' };
  };
  const eddPreview = computeEddPreview(form.specialty?.gynae?.lmp);

  return (
    <div>
      <div className="page-header no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/consultations')}>
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
          <div>
            <h1 className="page-title">
              Consultation: {patient?.name} ({patient?.patient_id})
            </h1>
            <p className="page-subtitle">
              Dr. {doctor?.name} ({visit?.room_number || doctor?.room_number || 'Room 101'}) • Token #{visit?.token_no || '-'} • {visit?.date} • Status: {visit?.status || visitData?.consultation?.status || 'draft'}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print Note</span>
          </button>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => handleSave('save')}>
            <Save size={16} />
            <span>Save Draft</span>
          </button>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => handleSave('awaiting_reports')}>
            <Clock size={16} color="#d97706" />
            <span>Save &amp; Awaiting Reports</span>
          </button>
          <button type="button" className="btn btn-success" disabled={saving} onClick={() => handleSave('complete')}>
            <CheckCircle size={16} />
            <span>Complete &amp; Checkout</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" aria-live="polite" className="ui-alert ui-alert--success no-print">
          <div className="ui-alert-content">
            <CheckCircle size={17} aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStatusMessage('')}>Dismiss</button>
        </div>
      )}

      {/* Template Loader */}
      {visitData?.templates?.length > 0 && (
        <div className="card no-print" style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Bookmark size={16} color="#0284c7" />
          <label htmlFor="tpl-picker" style={{ fontSize: '0.85rem', fontWeight: 600 }}>Apply Saved Template:</label>
          <select
            id="tpl-picker"
            className="form-control"
            style={{ width: '240px' }}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) applyTemplate(e.target.value);
            }}
          >
            <option value="">-- Choose consultation template --</option>
            {visitData.templates.map((t) => (
              <option key={t._id} value={t._id}>{t.name}</option>
            ))}
          </select>
          {visitData.templates.map((t) => (
            <button
              key={t._id}
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => handleDeleteTemplate(t._id)}
              title={`Delete template ${t.name}`}
            >
              <Trash2 size={12} /> {t.name}
            </button>
          ))}
        </div>
      )}

      {/* Workbench Tabs */}
      <div className="tab-bar no-print" role="tablist" aria-label="Consultation Sections">
        {[
          { id: 'clinical', label: 'Vitals, History & Plan' },
          { id: 'exam', label: 'Examination by System' },
          { id: 'specialty', label: 'Gynae, Dental, Eye & Vaccines' },
          { id: 'orders', label: 'Referrals (Lab / Radiology / Pharmacy)' },
          { id: 'previous', label: `Prior Visits (${visitData?.previous?.length || 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Vitals, History & Plan */}
      {activeTab === 'clinical' && (
        <div className="card">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="v-bp">Blood Pressure</label>
              <input id="v-bp" className="form-control" value={form.vitals.b_p} onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, b_p: e.target.value } })} placeholder="120/80" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="v-pulse">Pulse</label>
              <input id="v-pulse" className="form-control" value={form.vitals.pulse} onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, pulse: e.target.value } })} placeholder="72 bpm" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="v-temp">Temperature</label>
              <input id="v-temp" className="form-control" value={form.vitals.temprature} onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, temprature: e.target.value } })} placeholder="98.6 F" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="v-wt">Weight</label>
              <input id="v-wt" className="form-control" value={form.vitals.weight} onChange={(e) => setForm({ ...form, vitals: { ...form.vitals, weight: e.target.value } })} placeholder="70 kg" />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="c-allergies">Allergies (carried forward across visits)</label>
            <input id="c-allergies" className="form-control" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} placeholder="Drug or food allergies..." />
          </div>

          <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.85rem', marginBottom: '1rem' }}>
            <legend style={{ fontSize: '0.82rem', fontWeight: 600, padding: '0 0.4rem' }}>Past Medical History</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem' }}>
              {Object.entries(pastMap).map(([key, label]) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.past_history?.[key])}
                    onChange={(e) => setForm({
                      ...form,
                      past_history: { ...form.past_history, [key]: e.target.checked ? label : '' },
                    })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="c-complaint">Presenting Complaint</label>
              <textarea id="c-complaint" className="form-control" rows={3} value={form.presenting_complaint} onChange={(e) => setForm({ ...form, presenting_complaint: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-history">History of Present Illness</label>
              <textarea id="c-history" className="form-control" rows={3} value={form.history} onChange={(e) => setForm({ ...form, history: e.target.value })} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="c-prov">Provisional Diagnosis</label>
              <input id="c-prov" className="form-control" value={form.provisional_diagnosis} onChange={(e) => setForm({ ...form, provisional_diagnosis: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-diag">Final Diagnosis</label>
              <input id="c-diag" className="form-control" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="c-plan">Management Plan</label>
              <textarea id="c-plan" className="form-control" rows={3} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-tx">Treatment / Clinical Advice</label>
              <textarea id="c-tx" className="form-control" rows={3} value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="c-fu-date">Follow-up Date</label>
              <input id="c-fu-date" type="date" className="form-control" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-fu-notes">Follow-up Instructions</label>
              <input id="c-fu-notes" className="form-control" value={form.follow_up_notes} onChange={(e) => setForm({ ...form, follow_up_notes: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-tpl-name">Save as Reusable Template (optional)</label>
              <input id="c-tpl-name" className="form-control" placeholder="e.g. Viral URI Protocol" value={form.template_name} onChange={(e) => setForm({ ...form, template_name: e.target.value })} />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: System Examination Grid */}
      {activeTab === 'exam' && (
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Physical Examination by System</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {Object.entries(systems).map(([sysKey, sysLabel]) => {
              const cur = form.examination?.[sysKey] || { status: 'not_examined', note: '' };
              return (
                <div key={sysKey} style={{ display: 'grid', gridTemplateColumns: '220px 180px 1fr', gap: '0.75rem', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
                  <label htmlFor={`exam-${sysKey}`} style={{ fontWeight: 600, fontSize: '0.88rem' }}>{sysLabel}</label>
                  <select
                    id={`exam-${sysKey}`}
                    className="form-control"
                    value={cur.status || 'not_examined'}
                    onChange={(e) => setForm({
                      ...form,
                      examination: {
                        ...form.examination,
                        [sysKey]: { ...cur, status: e.target.value },
                      },
                    })}
                  >
                    <option value="not_examined">Not Examined</option>
                    <option value="normal">Normal</option>
                    <option value="abnormal">Abnormal</option>
                  </select>
                  <input
                    type="text"
                    className="form-control"
                    aria-label={`${sysLabel} findings`}
                    placeholder="Findings / remarks..."
                    value={cur.note || ''}
                    onChange={(e) => setForm({
                      ...form,
                      examination: {
                        ...form.examination,
                        [sysKey]: { ...cur, note: e.target.value },
                      },
                    })}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Specialty Sections */}
      {activeTab === 'specialty' && (
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Gynaecology / Obstetrics</h2>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="g-lmp">Last Menstrual Period (LMP)</label>
              <input
                id="g-lmp"
                type="date"
                className="form-control"
                value={form.specialty?.gynae?.lmp || ''}
                onChange={(e) => setForm({
                  ...form,
                  specialty: { ...form.specialty, gynae: { ...form.specialty.gynae, lmp: e.target.value } },
                })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="g-gravida">Gravida / Para</label>
              <input
                id="g-gravida"
                className="form-control"
                placeholder="e.g. G2P1"
                value={form.specialty?.gynae?.parity || ''}
                onChange={(e) => setForm({
                  ...form,
                  specialty: { ...form.specialty, gynae: { ...form.specialty.gynae, parity: e.target.value } },
                })}
              />
            </div>
            {eddPreview && (
              <div className="form-group">
                <span className="form-label">Calculated EDD / Gestational Age</span>
                <div style={{ padding: '0.55rem', background: '#e0f2fe', color: '#0369a1', borderRadius: '6px', fontWeight: 600, fontSize: '0.85rem' }}>
                  EDD: {eddPreview.edd} • GA: {eddPreview.ga}
                </div>
              </div>
            )}
          </div>

          <h2 className="card-title" style={{ margin: '1rem 0' }}>Dental &amp; Ophthalmology (Eye)</h2>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="d-notes">Dental Chart / Tooth Notes</label>
              <textarea
                id="d-notes"
                className="form-control"
                rows={2}
                value={form.specialty?.dental?.notes || ''}
                onChange={(e) => setForm({
                  ...form,
                  specialty: { ...form.specialty, dental: { ...form.specialty.dental, notes: e.target.value } },
                })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="e-va">Eye Visual Acuity (R / L)</label>
              <input
                id="e-va"
                className="form-control"
                placeholder="e.g. 6/6, 6/9"
                value={form.specialty?.eye?.visual_acuity || ''}
                onChange={(e) => setForm({
                  ...form,
                  specialty: { ...form.specialty, eye: { ...form.specialty.eye, visual_acuity: e.target.value } },
                })}
              />
            </div>
          </div>

          <h2 className="card-title" style={{ margin: '1rem 0' }}>Immunizations Record</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
            {vaccines.map((vac) => (
              <div key={vac}>
                <label className="form-label" htmlFor={`vac-${vac}`}>{vac}</label>
                <input
                  id={`vac-${vac}`}
                  type="date"
                  className="form-control"
                  value={form.immunizations?.[vac] || ''}
                  onChange={(e) => setForm({
                    ...form,
                    immunizations: { ...form.immunizations, [vac]: e.target.value },
                  })}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: One-click Lab, Radiology & Pharmacy Referrals */}
      {activeTab === 'orders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', padding: '0.9rem 1.15rem', backgroundColor: '#f8fafc' }}>
            <div style={{ fontSize: '0.88rem', color: '#334155' }}>
              <strong>Selected Referrals:</strong>{' '}
              <span className="badge badge-info">{form.lab_test_ids.length} Lab</span>{' '}
              <span className="badge badge-primary">{form.radiology_exam_ids.length} Radiology</span>{' '}
              <span className="badge badge-success">{(form.pharmacy_items || []).filter((it) => String(it.medicine_name || '').trim()).length} Pharmacy Rx</span>
              <span style={{ marginLeft: '0.5rem', color: '#64748b' }}>
                Alerts the appointed person, updates notifications on Dashboard, &amp; syncs Queue live.
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving || (form.lab_test_ids.length === 0 && form.radiology_exam_ids.length === 0 && (form.pharmacy_items || []).filter((it) => String(it.medicine_name || '').trim()).length === 0)}
                onClick={() => handleOrderSelectedDiagnostics('awaiting_reports')}
              >
                <FlaskConical size={15} />
                <span>Send Referrals &amp; Mark Awaiting Reports</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={saving || (form.lab_test_ids.length === 0 && form.radiology_exam_ids.length === 0 && (form.pharmacy_items || []).filter((it) => String(it.medicine_name || '').trim()).length === 0)}
                onClick={() => handleOrderSelectedDiagnostics('save')}
              >
                <Save size={15} />
                <span>Send Referrals &amp; Keep In Consultation</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title"><FlaskConical size={16} /> Refer to Laboratory</h2>
              </div>
              <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                <label className="form-label" htmlFor="c-lab-assignee" style={{ fontSize: '0.78rem' }}>Appointed Lab Technician (Optional)</label>
                <select
                  id="c-lab-assignee"
                  className="form-control"
                  value={form.lab_assigned_to}
                  onChange={(e) => setForm({ ...form, lab_assigned_to: e.target.value })}
                >
                  <option value="">-- Notify All Active Lab Technicians --</option>
                  {(assignableStaff.laboratory || []).map((s) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {(visitData?.labCatalogue || []).map((test) => (
                  <label key={test._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0.5rem', border: '1px solid #f1f5f9', borderRadius: '6px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="checkbox"
                        checked={form.lab_test_ids.includes(test._id)}
                        onChange={() => toggleId('lab_test_ids', test._id)}
                      />
                      <span>{test.category}</span>
                    </span>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>${test.price}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title"><Scan size={16} /> Refer to Radiology</h2>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', color: '#dc2626', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={form.radiology_urgent}
                    onChange={(e) => setForm({ ...form, radiology_urgent: e.target.checked })}
                  />
                  Urgent
                </label>
              </div>
              <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                <label className="form-label" htmlFor="c-rad-assignee" style={{ fontSize: '0.78rem' }}>Appointed Radiology Staff (Optional)</label>
                <select
                  id="c-rad-assignee"
                  className="form-control"
                  value={form.radiology_assigned_to}
                  onChange={(e) => setForm({ ...form, radiology_assigned_to: e.target.value })}
                >
                  <option value="">-- Notify All Active Radiology Staff --</option>
                  {(assignableStaff.radiology || []).map((s) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {(visitData?.radiologyCatalogue || []).map((exam) => (
                  <label key={exam._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0.5rem', border: '1px solid #f1f5f9', borderRadius: '6px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="checkbox"
                        checked={form.radiology_exam_ids.includes(exam._id)}
                        onChange={() => toggleId('radiology_exam_ids', exam._id)}
                      />
                      <span>{exam.name}</span>
                    </span>
                    <span className="badge badge-info">{exam.modality}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Pharmacy Referral Section */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title"><Pill size={16} /> Refer to Pharmacy (Medications &amp; Rx)</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    pharmacy_items: [
                      ...(prev.pharmacy_items || []),
                      { medicine: '', medicine_name: '', strength: '500mg', dose: '1 tablet', frequency: '1-0-1', food_relation: 'after', duration_days: 5, instructions: '' },
                    ],
                  }))
                }
              >
                <Plus size={14} /> Add Medicine
              </button>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="c-pharm-assignee">Appointed Pharmacist (Optional)</label>
                <select
                  id="c-pharm-assignee"
                  className="form-control"
                  value={form.pharmacy_assigned_to}
                  onChange={(e) => setForm({ ...form, pharmacy_assigned_to: e.target.value })}
                >
                  <option value="">-- Notify All Active Pharmacists --</option>
                  {(assignableStaff.pharmacy || []).map((s) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="c-pharm-advice">Dispensing Notes / Advice to Pharmacist</label>
                <input
                  id="c-pharm-advice"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Counsel patient on after-meal dosing..."
                  value={form.pharmacy_advice}
                  onChange={(e) => setForm({ ...form, pharmacy_advice: e.target.value })}
                />
              </div>
            </div>
            {(form.pharmacy_items || []).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {form.pharmacy_items.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 70px auto', gap: '0.45rem', alignItems: 'center' }}>
                    <select
                      className="form-control"
                      aria-label={`Medicine row ${idx + 1}`}
                      value={item.medicine}
                      onChange={(e) => {
                        const med = catalogueMedicines.find((m) => m._id === e.target.value);
                        const next = [...form.pharmacy_items];
                        next[idx] = { ...next[idx], medicine: e.target.value, medicine_name: med ? med.name : next[idx].medicine_name };
                        setForm({ ...form, pharmacy_items: next });
                      }}
                    >
                      <option value="">-- Select Stock Medicine --</option>
                      {catalogueMedicines.map((m) => (
                        <option key={m._id} value={m._id}>{m.name} (Stock: {m.quantity})</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Dose (1 tab)"
                      value={item.dose}
                      onChange={(e) => {
                        const next = [...form.pharmacy_items];
                        next[idx] = { ...next[idx], dose: e.target.value };
                        setForm({ ...form, pharmacy_items: next });
                      }}
                    />
                    <select
                      className="form-control"
                      value={item.frequency}
                      onChange={(e) => {
                        const next = [...form.pharmacy_items];
                        next[idx] = { ...next[idx], frequency: e.target.value };
                        setForm({ ...form, pharmacy_items: next });
                      }}
                    >
                      <option value="1-0-1">1-0-1</option>
                      <option value="1-1-1">1-1-1</option>
                      <option value="1-0-0">1-0-0</option>
                      <option value="0-0-1">0-0-1</option>
                      <option value="SOS">SOS</option>
                    </select>
                    <select
                      className="form-control"
                      value={item.food_relation}
                      onChange={(e) => {
                        const next = [...form.pharmacy_items];
                        next[idx] = { ...next[idx], food_relation: e.target.value };
                        setForm({ ...form, pharmacy_items: next });
                      }}
                    >
                      <option value="after">After meals</option>
                      <option value="before">Before meals</option>
                      <option value="with">With meals</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={item.duration_days}
                      onChange={(e) => {
                        const next = [...form.pharmacy_items];
                        next[idx] = { ...next[idx], duration_days: Number(e.target.value) || 1 };
                        setForm({ ...form, pharmacy_items: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      aria-label="Remove medication row"
                      onClick={() => setForm({ ...form, pharmacy_items: form.pharmacy_items.filter((_, i) => i !== idx) })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                Click &ldquo;Add Medicine&rdquo; to refer the patient directly to Pharmacy with a digital prescription.
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                Department Referrals Placed on This Visit ({(visitData?.labOrders?.length || 0) + (visitData?.radiologyOrders?.length || 0) + (visitData?.prescriptions?.length || 0)})
              </h2>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Link to="/laboratory" className="btn btn-secondary btn-sm">Laboratory</Link>
                <Link to="/radiology" className="btn btn-secondary btn-sm">Radiology</Link>
                <Link to="/pharmacy" className="btn btn-secondary btn-sm">Pharmacy</Link>
                <Link to="/opd-queue" className="btn btn-secondary btn-sm">OPD Queue</Link>
                <Link to="/" className="btn btn-secondary btn-sm">Dashboard</Link>
              </div>
            </div>
            {(visitData?.labOrders?.length || 0) === 0 && (visitData?.radiologyOrders?.length || 0) === 0 && (visitData?.prescriptions?.length || 0) === 0 ? (
              <p style={{ color: '#64748b', margin: 0, fontSize: '0.88rem' }}>
                No lab, radiology, or pharmacy referrals placed yet for this visit.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {(visitData?.labOrders || []).map((lo) => (
                  <div key={lo._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', padding: '0.65rem 0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#0284c7' }}>
                        Lab {lo.order_number} <span className={`badge ${lo.status === 'completed' ? 'badge-success' : 'badge-warning'}`} style={{ marginLeft: '0.4rem' }}>{lo.status}</span>
                        {lo.assigned_to_name && <span className="badge badge-info" style={{ marginLeft: '0.35rem' }}>Assigned: {lo.assigned_to_name}</span>}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#334155', marginTop: '0.15rem' }}>
                        {(lo.tests || []).map((t) => `${t.test_name}${t.result ? `: ${t.result} ${t.unit || ''}` : ''}`).join(' • ')}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {lo.room_number} | Sample: {lo.sample_status}
                      </div>
                    </div>
                    {lo.report_file?.storage_key || lo.report_file_url ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openAuthenticatedReportFile(`/lab/${lo._id}/report-file`, lo.report_file?.original_name || `${lo.order_number}.pdf`).catch(() => {})}
                      >
                        Open Report
                      </button>
                    ) : null}
                  </div>
                ))}
                {(visitData?.radiologyOrders || []).map((ro) => (
                  <div key={ro._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', padding: '0.65rem 0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#7c3aed' }}>
                        Radiology {ro.order_number} — {ro.exam_name} <span className="badge badge-info" style={{ marginLeft: '0.4rem' }}>{ro.modality}</span>
                        {ro.assigned_to_name && <span className="badge badge-primary" style={{ marginLeft: '0.35rem' }}>Assigned: {ro.assigned_to_name}</span>}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Status: {ro.status}{ro.urgent ? ' • URGENT' : ''}</div>
                    </div>
                  </div>
                ))}
                {(visitData?.prescriptions || []).map((rx) => (
                  <div key={rx._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', padding: '0.65rem 0.85rem', border: '1px solid #dcfce7', backgroundColor: '#f0fdf4', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#15803d' }}>
                        Pharmacy {rx.rx_number || rx._id.slice(-6)} <span className={`badge ${rx.dispense_status === 'dispensed' ? 'badge-success' : 'badge-warning'}`} style={{ marginLeft: '0.4rem' }}>{rx.dispense_status}</span>
                        {rx.assigned_to_name && <span className="badge badge-info" style={{ marginLeft: '0.35rem' }}>Assigned: {rx.assigned_to_name}</span>}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#334155', marginTop: '0.15rem' }}>
                        {(rx.items || []).map((it) => `${it.medicine_name || it.name} (${it.frequency || '1-0-1'}, ${it.duration_days || it.days}d)`).join(' • ')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Prior Visits */}
      {activeTab === 'previous' && (
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Previous Consultations for {patient?.name}</h2>
          {(visitData?.previous || []).length > 0 ? (
            visitData.previous.map((p) => (
              <div key={p._id} style={{ borderBottom: '1px solid #e2e8f0', padding: '0.85rem 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                  <strong><Clock size={14} /> {p.date} — {p.doctor?.name || p.doctor_name}</strong>
                  <span className="badge badge-secondary">{p.status}</span>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#334155' }}>
                  <strong>Complaint:</strong> {p.presenting_complaint || p.chief_complaint || '-'} | <strong>Diagnosis:</strong> {p.diagnosis || '-'}
                </div>
                {p.plan && <div style={{ fontSize: '0.82rem', color: '#64748b' }}><strong>Plan:</strong> {p.plan}</div>}
              </div>
            ))
          ) : (
            <p style={{ color: '#64748b' }}>No prior consultation notes on file.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default Consultations;

