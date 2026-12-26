import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Contact, Plus, Edit, Trash2, Search, AlertCircle } from 'lucide-react';

const STAFF_TABS = [
  { key: 'nurse', label: 'Nurses' },
  { key: 'pharmacist', label: 'Pharmacists' },
  { key: 'laboratorist', label: 'Laboratory Staff' },
  { key: 'receptionist', label: 'Receptionists' },
  { key: 'accountant', label: 'Accountants' },
];

const Staff = () => {
  const [activeType, setActiveType] = useState('nurse');
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    create_login: false,
    login: '',
    password: '',
  });

  const fetchStaff = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const q = search ? `?q=${encodeURIComponent(search)}` : '';
      const res = await api.get(`/staff/${activeType}${q}`);
      setStaff(res.data.data || []);
    } catch (err) {
      setStaff([]);
      setErrorMsg(err.response?.data?.message || 'Unable to load staff list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, [activeType]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', email: '', phone: '', address: '', create_login: false, login: '', password: '' });
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name, email: p.email || '', phone: p.phone || '', address: p.address || '', create_login: false, login: '', password: '' });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/staff/${activeType}/${editing._id}`, form);
      } else {
        await api.post(`/staff/${activeType}`, form);
      }
      setShowModal(false);
      fetchStaff();
    } catch (err) {
      popupApiError(err, 'Error saving staff member');
    }
  };

  const handleDelete = async (id, name) => {
    const ok = await confirmAction({
      title: 'Remove Staff Member',
      message: `Remove ${name} from the directory?`,
      confirmText: 'Remove Staff',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/staff/${activeType}/${id}`);
      fetchStaff();
    } catch (err) {
      popupApiError(err, 'Error deleting staff member');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Staff Directory</h1>
          <p className="page-subtitle">Nurses, pharmacists, laboratory technicians, receptionists and accountants</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add {STAFF_TABS.find((t) => t.key === activeType)?.label.slice(0, -1) || 'Staff'}
        </button>
      </div>

      <div className="tab-bar">
        {STAFF_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab-btn ${activeType === t.key ? 'active' : ''}`}
            onClick={() => setActiveType(t.key)}
          >
            <Contact size={15} /> {t.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: '0.875rem' }}>
        <form onSubmit={(e) => { e.preventDefault(); fetchStaff(); }} style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="search"
            className="form-control"
            aria-label="Search staff by name, email or phone"
            placeholder="Search by name, phone or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-primary"><Search size={15} /> Search</button>
        </form>
      </div>

      {errorMsg && (
        <div role="alert" className="ui-alert ui-alert--danger">
          <div className="ui-alert-content">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      <div className="card">
        <div className="table-responsive" tabIndex={0} role="region" aria-label="Staff List">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Phone</th>
                <th scope="col">Email</th>
                <th scope="col">Address</th>
                <th scope="col">System Login</th>
                <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem' }}>Loading staff directory...</td></tr>
              ) : staff.length > 0 ? (
                staff.map((p) => (
                  <tr key={p._id}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>{p.phone || '-'}</td>
                    <td>{p.email || '-'}</td>
                    <td>{p.address || '-'}</td>
                    <td>{p.user_id ? <span className="badge badge-success">{p.user_id.login}</span> : <span className="badge badge-secondary">No Login</span>}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`}>
                          <Edit size={14} />
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(p._id, p.name)} aria-label={`Delete ${p.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No staff records found in this category.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Staff Member' : 'Register Staff Member'}>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="st-name">Full Name *</label>
              <input id="st-name" className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="st-phone">Phone</label>
                <input id="st-phone" className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="st-email">Email</label>
                <input id="st-email" type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="st-addr">Address</label>
              <input id="st-addr" className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>

            {!editing && (
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.75rem', fontWeight: 600 }}>
                  <input type="checkbox" checked={form.create_login} onChange={(e) => setForm({ ...form, create_login: e.target.checked })} />
                  <span>Also create system login account</span>
                </label>
                {form.create_login && (
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-login">Username *</label>
                      <input id="st-login" className="form-control" required value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-pwd">Password *</label>
                      <input id="st-pwd" type="password" className="form-control" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editing ? 'Save Changes' : 'Add Staff'}</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Staff;

