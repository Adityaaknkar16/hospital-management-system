import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Building2, Plus, Edit, Trash2, Sparkles } from 'lucide-react';

const Departments = () => {
  const [departments, setDepartments] = useState([]);
  const [usage, setUsage] = useState({});
  const [unlisted, setUnlisted] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });

  const fetchAll = async () => {
    try {
      setLoading(true);
      const res = await api.get('/departments');
      setDepartments(res.data.data || []);
      setUsage(res.data.usage || {});
      setUnlisted(res.data.unlisted || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/departments/${editing._id}`, form);
      } else {
        await api.post('/departments', form);
      }
      setShowModal(false);
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error saving department');
    }
  };

  const handleDelete = async (dept) => {
    const ok = await confirmAction({
      title: 'Delete Department',
      message: `Delete department "${dept.name}"?`,
      confirmText: 'Delete Department',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/departments/${dept._id}`);
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Unable to delete department');
    }
  };

  const handleAdopt = async () => {
    try {
      await api.post('/departments/adopt');
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error adopting departments');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Departments</h1>
          <p className="page-subtitle">Clinical departments; renaming cascades atomically across assigned doctors</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {unlisted.length > 0 && (
            <button type="button" className="btn btn-secondary" onClick={handleAdopt}>
              <Sparkles size={15} /> Adopt Unlisted ({unlisted.length})
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', description: '' });
              setShowModal(true);
            }}
          >
            <Plus size={16} /> Add Department
          </button>
        </div>
      </div>

      {unlisted.length > 0 && (
        <div className="card" style={{ background: '#fef3c7', borderColor: '#fde68a', padding: '0.85rem 1rem' }}>
          <strong>Doctors reference unlisted departments:</strong> {unlisted.join(', ')}. Click <em>Adopt Unlisted</em> to register them formally.
        </div>
      )}

      <div className="card">
        <div className="table-responsive" tabIndex={0} role="region" aria-label="Departments">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Department Name</th>
                <th scope="col">Description</th>
                <th scope="col">Doctors Assigned</th>
                <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: '2rem' }}>Loading departments...</td></tr>
              ) : departments.map((d) => (
                <tr key={d._id}>
                  <td style={{ fontWeight: 600 }}><Building2 size={14} style={{ marginRight: '0.35rem' }} />{d.name}</td>
                  <td>{d.description || '-'}</td>
                  <td><span className="badge badge-info">{usage[d.name] || 0} doctor(s)</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditing(d);
                          setForm({ name: d.name, description: d.description || '' });
                          setShowModal(true);
                        }}
                      >
                        <Edit size={14} /> Rename
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(d)} aria-label={`Delete ${d.name}`}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog open={showModal} onClose={() => setShowModal(false)} title={editing ? `Rename ${editing.name}` : 'Add Department'}>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="dept-name">Department Name *</label>
              <input id="dept-name" className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="dept-desc">Description</label>
              <textarea id="dept-desc" className="form-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Department</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Departments;

