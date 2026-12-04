import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { UserCheck, Plus, Calendar, Edit, Trash2 } from 'lucide-react';

const Doctors = () => {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    profile: '',
    visit_fee: 50,
  });

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const url = selectedDept ? `/doctors?department=${encodeURIComponent(selectedDept)}` : '/doctors';
      const res = await api.get(url);
      setDoctors(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await api.get('/doctors/departments/all');
      setDepartments(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [selectedDept]);

  const openAddModal = () => {
    setEditingDoctor(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      department: departments[0]?.name || 'General Medicine',
      profile: '',
      visit_fee: 50,
    });
    setShowModal(true);
  };

  const openEditModal = (doc) => {
    setEditingDoctor(doc);
    setFormData({
      name: doc.name,
      email: doc.email || '',
      phone: doc.phone || '',
      department: doc.department,
      profile: doc.profile || '',
      visit_fee: doc.visit_fee || 0,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingDoctor) {
        await api.put(`/doctors/${editingDoctor._id}`, formData);
      } else {
        await api.post('/doctors', formData);
      }
      setShowModal(false);
      fetchDoctors();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving doctor');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to remove this doctor from the registry?')) {
      try {
        await api.delete(`/doctors/${id}`);
        fetchDoctors();
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting doctor');
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Register & Medical Staff</h1>
          <p className="page-subtitle">Hospital consultants, departments and clinic schedules</p>
        </div>
        <button className="btn btn-primary" onClick={openAddModal}>
          <Plus size={16} />
          <span>Add New Doctor</span>
        </button>
      </div>

      {/* Filter by Department */}
      <div className="card" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Filter Department:</span>
          <select
            className="form-control"
            style={{ width: '250px' }}
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Doctors Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
        {doctors.map((doc) => (
          <div key={doc._id} className="card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{doc.name}</h3>
                <span className="badge badge-info" style={{ marginTop: '0.25rem' }}>
                  {doc.department}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(doc)}>
                  <Edit size={14} />
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(doc._id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.75rem' }}>
              {doc.profile || 'Consultant Physician'}
            </p>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <span style={{ color: '#64748b' }}>Consultation Fee:</span>{' '}
                <strong style={{ color: '#16a34a' }}>${doc.visit_fee}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Contact:</span>{' '}
                <strong>{doc.phone || 'N/A'}</strong>
              </div>
            </div>

            {doc.weekly_slots && doc.weekly_slots.length > 0 && (
              <div style={{ marginTop: '0.75rem', backgroundColor: '#f8fafc', padding: '0.5rem', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: '0.25rem' }}>
                  Clinic Days:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {doc.weekly_slots.map((s, i) => (
                    <span key={i} style={{ fontSize: '0.7rem', backgroundColor: '#e2e8f0', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                      {s.day} ({s.start_time}-{s.end_time})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Modal Add / Edit */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                {editingDoctor ? 'Edit Doctor Record' : 'Register New Doctor'}
              </h3>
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
                <div className="form-group">
                  <label className="form-label">Doctor Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Dr. Sarah Smith"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Department *</label>
                    <select
                      className="form-control"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      required
                    >
                      {departments.map((d) => (
                        <option key={d._id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Visit Fee ($)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={formData.visit_fee}
                      onChange={(e) => setFormData({ ...formData, visit_fee: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Contact Phone</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Profile / Qualifications</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="e.g. MBBS, FCPS, 10 years experience"
                    value={formData.profile}
                    onChange={(e) => setFormData({ ...formData, profile: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Doctor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Doctors;

