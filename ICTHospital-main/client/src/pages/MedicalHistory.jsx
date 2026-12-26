import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { ShieldAlert, Plus, Edit, Trash2, Search } from 'lucide-react';

const MedicalHistory = () => {
  const [entries, setEntries] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [term, setTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    patient: '',
    category: 'Allergy',
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
  });

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (selectedPatient) q.set('patient', selectedPatient);
      if (term) q.set('q', term);
      const res = await api.get(`/history?${q.toString()}`);
      setEntries(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/patients?limit=200', { skipErrorToast: true }).then((r) => setPatients(r.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [selectedPatient]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/history/${editing._id}`, form);
      } else {
        await api.post('/history', form);
      }
      setShowModal(false);
      fetchHistory();
    } catch (err) {
      popupApiError(err, 'Error saving medical history');
    }
  };

  const handleDelete = async (id, title) => {
    const ok = await confirmAction({
      title: 'Delete Medical History Entry',
      message: `Delete history entry "${title}"?`,
      confirmText: 'Delete Entry',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/history/${id}`);
      fetchHistory();
    } catch (err) {
      popupApiError(err, 'Error deleting entry');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patient Medical History</h1>
          <p className="page-subtitle">Allergies, surgical history, chronic illnesses and clinical risk notes</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setForm({
              patient: selectedPatient || '',
              category: 'Allergy',
              title: '',
              description: '',
              date: new Date().toISOString().split('T')[0],
            });
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Add History Note
        </button>
      </div>

      <div className="card" style={{ padding: '0.875rem' }}>
        <form onSubmit={(e) => { e.preventDefault(); fetchHistory(); }} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <label className="form-label" htmlFor="mh-pat-filter">Patient</label>
            <select id="mh-pat-filter" className="form-control" style={{ width: '240px' }} value={selectedPatient} onChange={(e) => setSelectedPatient(e.target.value)}>
              <option value="">All Patients</option>
              {patients.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.patient_id})</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: '220px' }}>
            <label className="form-label" htmlFor="mh-search">Search Condition / Notes</label>
            <input id="mh-search" type="search" className="form-control" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search allergies, chronic conditions..." />
          </div>
          <button type="submit" className="btn btn-primary"><Search size={15} /> Filter</button>
        </form>
      </div>

      <div className="card">
        <div className="table-responsive" tabIndex={0} role="region" aria-label="Medical History Records">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Patient</th>
                <th scope="col">Category</th>
                <th scope="col">Title / Condition</th>
                <th scope="col">Notes</th>
                <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem' }}>Loading history...</td></tr>
              ) : entries.length > 0 ? (
                entries.map((h) => (
                  <tr key={h._id}>
                    <td>{h.date}</td>
                    <td>
                      {h.patient?._id ? (
                        <Link to={`/patients/${h.patient._id}`} style={{ fontWeight: 600, color: '#0284c7' }}>
                          {h.patient.name} ({h.patient.patient_id})
                        </Link>
                      ) : h.patient_name}
                    </td>
                    <td><span className="badge badge-warning"><ShieldAlert size={11} /> {h.category}</span></td>
                    <td style={{ fontWeight: 600 }}>{h.title}</td>
                    <td>{h.description || '-'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditing(h);
                            setForm({
                              patient: h.patient?._id || h.patient,
                              category: h.category,
                              title: h.title,
                              description: h.description || '',
                              date: h.date,
                            });
                            setShowModal(true);
                          }}
                          aria-label={`Edit ${h.title}`}
                        >
                          <Edit size={14} />
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(h._id, h.title)} aria-label={`Delete ${h.title}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No medical history entries recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Medical History' : 'Add Medical History Note'}>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="mh-p">Patient *</label>
                <select id="mh-p" className="form-control" required value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })}>
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.patient_id})</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="mh-cat">Classification *</label>
                <select id="mh-cat" className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="Allergy">Allergy</option>
                  <option value="Chronic Condition">Chronic Condition</option>
                  <option value="Surgery">Surgery</option>
                  <option value="Family History">Family History</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="mh-title">Condition / Allergen *</label>
                <input id="mh-title" className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="mh-date">Date</label>
                <input id="mh-date" type="date" className="form-control" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="mh-desc">Clinical Notes *</label>
              <textarea id="mh-desc" className="form-control" rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Entry</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default MedicalHistory;

