import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { popupApiError, notifyError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Search, UserPlus, Eye, Edit, Trash2, Camera, Upload } from 'lucide-react';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  alt_phone: '',
  sex: 'Male',
  birthdate: '',
  bloodgroup: 'O+',
  doctor: '',
  address: '',
  city: '',
  cnic: '',
  father_name: '',
  guardian_relation: '',
  guardian_mrn: '',
  old_mrn: '',
  employee_no: '',
  mlc: false,
  patient_type_id: '',
  patient_type: 'General',
  img_url: '',
  allow_same_phone: false,
};

const Patients = () => {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [patientTypes, setPatientTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [formData, setFormData] = useState(EMPTY_FORM);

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

  const fetchDoctorsAndTypes = async () => {
    try {
      const [docRes, ptRes] = await Promise.all([
        api.get('/doctors'),
        api.get('/pricing/types').catch(() => ({ data: { data: [] } })),
      ]);
      setDoctors(docRes.data.data || []);
      setPatientTypes(ptRes.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchDoctorsAndTypes();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch (err) {
      notifyError('Unable to access webcam: ' + err.message);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 240;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setFormData((prev) => ({ ...prev, img_url: dataUrl }));
    stopCamera();
  };

  const handlePhotoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => ({ ...prev, img_url: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchPatients(search);
  };

  const openAddModal = () => {
    stopCamera();
    setEditingPatient(null);
    const defaultPt = patientTypes.find((t) => t.name === 'General') || patientTypes[0];
    setFormData({
      ...EMPTY_FORM,
      patient_type_id: defaultPt?._id || '',
      patient_type: defaultPt?.name || 'General',
    });
    setShowModal(true);
  };

  const openEditModal = (p) => {
    stopCamera();
    setEditingPatient(p);
    setFormData({
      ...EMPTY_FORM,
      name: p.name || '',
      email: p.email || '',
      phone: p.phone || '',
      alt_phone: p.alt_phone || '',
      sex: p.sex || 'Male',
      birthdate: p.birthdate ? p.birthdate.split('T')[0] : '',
      bloodgroup: p.bloodgroup || 'O+',
      doctor: p.doctor?._id || p.doctor || '',
      address: p.address || '',
      city: p.city || '',
      cnic: p.cnic || '',
      father_name: p.father_name || '',
      guardian_relation: p.guardian_relation || '',
      guardian_mrn: p.guardian_mrn || '',
      old_mrn: p.old_mrn || '',
      employee_no: p.employee_no || '',
      mlc: Boolean(p.mlc),
      patient_type_id: p.patient_type_id?._id || p.patient_type_id || '',
      patient_type: p.patient_type || 'General',
      img_url: p.img_url || '',
      allow_same_phone: false,
    });
    setShowModal(true);
  };

  const savePatient = async (payload) => {
    if (editingPatient) {
      await api.put(`/patients/${editingPatient._id}`, payload);
    } else {
      await api.post('/patients', payload);
    }
    stopCamera();
    setShowModal(false);
    fetchPatients(search);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await savePatient(formData);
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.duplicatePhone) {
        const proceed = await confirmAction({
          title: 'Phone Number Already Exists',
          message: `${err.response.data.message}\n\nProceed and share this phone number?`,
          confirmText: 'Proceed & Share',
          variant: 'warning',
        });
        if (proceed) {
          try {
            await savePatient({ ...formData, allow_same_phone: true });
            return;
          } catch (retryErr) {
            popupApiError(retryErr, 'Error saving patient');
            return;
          }
        }
        return;
      }
      popupApiError(err, 'Error saving patient');
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirmAction({
      title: 'Delete Patient Record',
      message: 'Are you sure you want to delete this patient record?',
      confirmText: 'Delete Patient',
      variant: 'danger',
    });
    if (ok) {
      try {
        await api.delete(`/patients/${id}`);
        fetchPatients(search);
      } catch (err) {
        popupApiError(err, 'Error deleting patient');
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        {p.img_url ? (
                          <img
                            src={p.img_url}
                            alt=""
                            style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', border: '1px solid #cbd5e1' }}
                          />
                        ) : null}
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {p.name}{' '}
                            {p.mlc && <span className="badge badge-danger" style={{ fontSize: '0.68rem' }}>MLC</span>}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {p.cnic || p.city || p.address || '-'}
                          </div>
                        </div>
                      </div>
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

      <ModalDialog
        open={showModal}
        onClose={() => {
          stopCamera();
          setShowModal(false);
        }}
        title={editingPatient ? 'Edit Patient Information' : 'Register New Patient'}
        large
      >
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Photo Capture / Upload Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', marginBottom: '1rem', padding: '0.75rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '10px', overflow: 'hidden', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {formData.img_url ? (
                  <img src={formData.img_url} alt="Patient preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Photo</span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                {!cameraActive ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={startCamera}>
                    <Camera size={14} />
                    <span>Use Webcam</span>
                  </button>
                ) : (
                  <>
                    <video ref={videoRef} autoPlay playsInline style={{ width: '120px', borderRadius: '6px', background: '#000' }} />
                    <button type="button" className="btn btn-primary btn-sm" onClick={capturePhoto}>Capture</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={stopCamera}>Stop</button>
                  </>
                )}
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                  <Upload size={14} />
                  <span>Upload Image</span>
                  <input type="file" accept="image/*" onChange={handlePhotoFile} style={{ display: 'none' }} />
                </label>
                {formData.img_url && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setFormData({ ...formData, img_url: '' })}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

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
                <label className="form-label">Primary Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Alternate Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.alt_phone}
                  onChange={(e) => setFormData({ ...formData, alt_phone: e.target.value })}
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
                <label className="form-label">Patient Type / Rate Tier</label>
                {patientTypes.length > 0 ? (
                  <select
                    className="form-control"
                    value={formData.patient_type_id}
                    onChange={(e) => {
                      const pt = patientTypes.find((t) => t._id === e.target.value);
                      setFormData({
                        ...formData,
                        patient_type_id: e.target.value,
                        patient_type: pt?.name || 'General',
                      });
                    }}
                  >
                    <option value="">General</option>
                    {patientTypes.map((pt) => (
                      <option key={pt._id} value={pt._id}>
                        {pt.name} ({pt.kind})
                      </option>
                    ))}
                  </select>
                ) : (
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
                )}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">National ID / CNIC (12345-1234567-1)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Optional 13-digit CNIC"
                  value={formData.cnic}
                  onChange={(e) => setFormData({ ...formData, cnic: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Relation & Guardian Name</label>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <select
                    className="form-control"
                    style={{ maxWidth: '105px' }}
                    value={formData.guardian_relation}
                    onChange={(e) => setFormData({ ...formData, guardian_relation: e.target.value })}
                  >
                    <option value="">Rel.</option>
                    <option value="S/o">S/o</option>
                    <option value="D/o">D/o</option>
                    <option value="W/o">W/o</option>
                    <option value="C/o">C/o</option>
                    <option value="F/o">F/o</option>
                    <option value="M/o">M/o</option>
                  </select>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Father / Guardian name"
                    value={formData.father_name}
                    onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Guardian MRN (Optional)</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.guardian_mrn}
                  onChange={(e) => setFormData({ ...formData, guardian_mrn: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Legacy / Old MRN</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.old_mrn}
                  onChange={(e) => setFormData({ ...formData, old_mrn: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Employee No (Staff/Panel)</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.employee_no}
                  onChange={(e) => setFormData({ ...formData, employee_no: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">City</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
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
              <label className="form-label">Residential Address</label>
              <input
                type="text"
                className="form-control"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={formData.mlc}
                  onChange={(e) => setFormData({ ...formData, mlc: e.target.checked })}
                />
                <span>Medico-Legal Case (MLC)</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={formData.allow_same_phone}
                  onChange={(e) => setFormData({ ...formData, allow_same_phone: e.target.checked })}
                />
                <span>Allow sharing family/guardian phone number</span>
              </label>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                stopCamera();
                setShowModal(false);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editingPatient ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Patients;

