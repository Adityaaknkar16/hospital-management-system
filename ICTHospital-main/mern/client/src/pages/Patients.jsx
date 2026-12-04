import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { Search, UserPlus, Eye, Edit, Trash2, Printer } from 'lucide-react';

const Patients = () => {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    sex: 'Male',
    birthdate: '',
    bloodgroup: 'O+',
    doctor: '',
    address: '',
    city: '',
    cnic: '',
    father_name: '',
    patient_type: 'General',
  });

  const fetchPatients = async (query = '') => {
    try {
      setLoading(true);
      const res = await api.get(`/patients?q=${encodeURIComponent(query)}`);
      setPatients(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await api.get('/doctors');
      setDoctors(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchDoctors();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchPatients(search);
  };

  const openAddModal = () => {
    setEditingPatient(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      sex: 'Male',
      birthdate: '',
      bloodgroup: 'O+',
      doctor: '',
      address: '',
      city: '',
      cnic: '',
      father_name: '',
      patient_type: 'General',
    });
    setShowModal(true);
  };

  const openEditModal = (p) => {
    setEditingPatient(p);
    setFormData({
      name: p.name || '',
      email: p.email || '',
      phone: p.phone || '',
      sex: p.sex || 'Male',
      birthdate: p.birthdate ? p.birthdate.split('T')[0] : '',
      bloodgroup: p.bloodgroup || 'O+',
      doctor: p.doctor?._id || p.doctor || '',
      address: p.address || '',
      city: p.city || '',
      cnic: p.cnic || '',
      father_name: p.father_name || '',
      patient_type: p.patient_type || 'General',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingPatient) {
        await api.put(`/patients/${editingPatient._id}`, formData);
      } else {
        await api.post('/patients', formData);
      }
      setShowModal(false);
      fetchPatients(search);
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving patient');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this patient record?')) {
      try {
        await api.delete(`/patients/${id}`);
        fetchPatients(search);
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting patient');
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patient Management</h1>
          <p className="page-subtitle">Patient registration, medical records and search</p>
        </div>
        <button className="btn btn-primary" onClick={openAddModal}>
          <UserPlus size={18} />
          <span>Register New Patient</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="card" style={{ padding: '0.875rem' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by Patient Name, ID (MRN), Phone, CNIC, or Email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Search size={16} />
            <span>Search</span>
          </button>
          {search && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch('');
                fetchPatients('');
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Patient Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Name</th>
                <th>Gender / Age</th>
                <th>Blood Group</th>
                <th>Phone</th>
                <th>Attending Doctor</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading patient directory...
                  </td>
                </tr>
              ) : patients.length > 0 ? (
                patients.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <span style={{ fontWeight: 700, color: '#0284c7' }}>{p.patient_id}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.city || p.address}</div>
                    </td>
                    <td>{p.sex}, {p.age ? `${p.age} yrs` : 'N/A'}</td>
                    <td>
                      {p.bloodgroup ? (
                        <span className="badge badge-info">{p.bloodgroup}</span>
                      ) : '-'}
                    </td>
                    <td>{p.phone || '-'}</td>
                    <td>{p.doctor?.name || p.doctor_name || 'Unassigned'}</td>
                    <td>
                      <span className="badge badge-secondary">{p.patient_type}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <Link to={`/patients/${p._id}`} className="btn btn-secondary btn-sm" title="View Patient Profile">
                          <Eye size={14} />
                        </Link>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(p)} title="Edit">
                          <Edit size={14} />
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p._id)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No patients found matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Patient Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
                {editingPatient ? 'Edit Patient Information' : 'Register New Patient'}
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
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone Number</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Gender</label>
                    <select
                      className="form-control"
                      value={formData.sex}
                      onChange={(e) => setFormData({ ...formData, sex: e.target.value })}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date of Birth</label>
                    <input
                      type="date"
                      className="form-control"
                      value={formData.birthdate}
                      onChange={(e) => setFormData({ ...formData, birthdate: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Blood Group</label>
                    <select
                      className="form-control"
                      value={formData.bloodgroup}
                      onChange={(e) => setFormData({ ...formData, bloodgroup: e.target.value })}
                    >
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Attending Doctor</label>
                    <select
                      className="form-control"
                      value={formData.doctor}
                      onChange={(e) => setFormData({ ...formData, doctor: e.target.value })}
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
                    <label className="form-label">Patient Category</label>
                    <select
                      className="form-control"
                      value={formData.patient_type}
                      onChange={(e) => setFormData({ ...formData, patient_type: e.target.value })}
                    >
                      <option value="General">General</option>
                      <option value="Panel Company">Panel Company</option>
                      <option value="Charity">Charity</option>
                      <option value="Staff">Staff</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">National ID / CNIC</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.cnic}
                      onChange={(e) => setFormData({ ...formData, cnic: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Father / Guardian Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.father_name}
                      onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Residential Address</label>
                  <input
                    type="text"
                    className="form-control"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingPatient ? 'Save Changes' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Patients;

