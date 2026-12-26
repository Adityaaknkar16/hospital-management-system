import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Plus, Calendar, Edit, Trash2, Clock } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const Doctors = () => {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    room_number: 'Room 101',
    profile: '',
    visit_fee: 50,
  });

  // Schedule & Blocked Dates Modal
  const [scheduleDoc, setScheduleDoc] = useState(null);
  const [slotForm, setSlotForm] = useState({ day: 'Monday', start_time: '09:00', end_time: '13:00', slot_duration: 15 });
  const [blockForm, setBlockForm] = useState({ date: '', start_time: '', end_time: '', reason: '' });

  const fetchDoctors = async () => {
    try {
      const url = selectedDept ? `/doctors?department=${encodeURIComponent(selectedDept)}` : '/doctors';
      const res = await api.get(url);
      setDoctors(res.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await api.get('/doctors/departments/all');
      setDepartments(res.data.data || []);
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
      room_number: 'Room 101',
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
      room_number: doc.room_number || 'Room 101',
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
      popupApiError(err, 'Error saving doctor');
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirmAction({
      title: 'Remove Doctor',
      message: 'Are you sure you want to remove this doctor from the registry?',
      confirmText: 'Remove Doctor',
      variant: 'danger',
    });
    if (ok) {
      try {
        await api.delete(`/doctors/${id}`);
        fetchDoctors();
      } catch (err) {
        popupApiError(err, 'Error deleting doctor');
      }
    }
  };

  const handleAddSlot = async (e) => {
    e.preventDefault();
    try {
      const updatedSlots = [...(scheduleDoc.weekly_slots || []), { ...slotForm, active: true }];
      const res = await api.put(`/doctors/${scheduleDoc._id}/schedule`, { weekly_slots: updatedSlots });
      setScheduleDoc(res.data.data);
      fetchDoctors();
    } catch (err) {
      popupApiError(err, 'Error adding weekly slot');
    }
  };

  const handleRemoveSlot = async (idx) => {
    try {
      const updatedSlots = (scheduleDoc.weekly_slots || []).filter((_, i) => i !== idx);
      const res = await api.put(`/doctors/${scheduleDoc._id}/schedule`, { weekly_slots: updatedSlots });
      setScheduleDoc(res.data.data);
      fetchDoctors();
    } catch (err) {
      popupApiError(err, 'Error removing slot');
    }
  };

  const handleAddBlock = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/doctors/${scheduleDoc._id}/blocks`, blockForm);
      setScheduleDoc(res.data.data);
      setBlockForm({ date: '', start_time: '', end_time: '', reason: '' });
      fetchDoctors();
    } catch (err) {
      popupApiError(err, 'Error blocking date');
    }
  };

  const handleRemoveBlock = async (blockId) => {
    try {
      const res = await api.delete(`/doctors/${scheduleDoc._id}/blocks/${blockId}`);
      setScheduleDoc(res.data.data);
      fetchDoctors();
    } catch (err) {
      popupApiError(err, 'Error removing block');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Register &amp; Medical Staff</h1>
          <p className="page-subtitle">Hospital consultants, departments, clinic schedules and blocked dates</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          <Plus size={16} /> Add New Doctor
        </button>
      </div>

      <div className="card" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <label htmlFor="doc-dept-filter" style={{ fontSize: '0.875rem', fontWeight: 600 }}>Filter Department:</label>
          <select id="doc-dept-filter" className="form-control" style={{ width: '250px' }} value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '1.25rem' }}>
        {doctors.map((doc) => (
          <div key={doc._id} className="card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{doc.name}</h2>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                  <span className="badge badge-info">{doc.department}</span>
                  <span className="badge badge-secondary">{doc.room_number || 'Room 101'}</span>
                  {doc.share_policy?.name && <span className="badge badge-success">{doc.share_policy.name}</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setScheduleDoc(doc)} title="Clinic Slots & Blocked Dates" aria-label={`Manage schedule for ${doc.name}`}>
                  <Clock size={14} />
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(doc)} aria-label={`Edit ${doc.name}`}>
                  <Edit size={14} />
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(doc._id)} aria-label={`Delete ${doc.name}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.75rem' }}>{doc.profile || 'Consultant Physician'}</p>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between' }}>
              <div><span style={{ color: '#64748b' }}>Fee:</span> <strong style={{ color: '#16a34a' }}>${doc.visit_fee}</strong></div>
              <div><span style={{ color: '#64748b' }}>Phone:</span> <strong>{doc.phone || 'N/A'}</strong></div>
            </div>

            {doc.weekly_slots && doc.weekly_slots.length > 0 && (
              <div style={{ marginTop: '0.75rem', backgroundColor: '#f8fafc', padding: '0.5rem', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: '0.25rem' }}>Clinic Hours:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {doc.weekly_slots.map((s, i) => (
                    <span key={i} style={{ fontSize: '0.72rem', backgroundColor: '#e2e8f0', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                      {s.day} ({s.start_time}-{s.end_time})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Doctor Add / Edit Modal */}
      <ModalDialog open={showModal} onClose={() => setShowModal(false)} title={editingDoctor ? 'Edit Doctor Record' : 'Register New Doctor'}>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="doc-name">Doctor Name *</label>
              <input id="doc-name" type="text" className="form-control" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="doc-dept">Department *</label>
                <select id="doc-dept" className="form-control" value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} required>
                  {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="doc-room">Clinic Room</label>
                <input id="doc-room" className="form-control" value={formData.room_number} onChange={(e) => setFormData({ ...formData, room_number: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="doc-fee">Visit Fee ($)</label>
                <input id="doc-fee" type="number" className="form-control" value={formData.visit_fee} onChange={(e) => setFormData({ ...formData, visit_fee: Number(e.target.value) })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="doc-phone">Contact Phone</label>
                <input id="doc-phone" type="text" className="form-control" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="doc-email">Email</label>
                <input id="doc-email" type="email" className="form-control" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="doc-prof">Profile / Qualifications</label>
              <textarea id="doc-prof" className="form-control" rows={3} value={formData.profile} onChange={(e) => setFormData({ ...formData, profile: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Doctor</button>
          </div>
        </form>
      </ModalDialog>

      {/* Weekly Slots & Blocked Dates Modal */}
      <ModalDialog open={Boolean(scheduleDoc)} onClose={() => setScheduleDoc(null)} title={`Schedule & Leave: ${scheduleDoc?.name || ''}`} large>
        <div className="modal-body">
          <h2 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '0.6rem' }}><Calendar size={15} /> Weekly Booking Windows</h2>
          <form onSubmit={handleAddSlot} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <select className="form-control" style={{ width: '140px' }} value={slotForm.day} onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })} aria-label="Weekday">
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="time" className="form-control" style={{ width: '120px' }} value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} aria-label="Start time" required />
            <input type="time" className="form-control" style={{ width: '120px' }} value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} aria-label="End time" required />
            <input type="number" min="5" max="120" className="form-control" style={{ width: '90px' }} value={slotForm.slot_duration} onChange={(e) => setSlotForm({ ...slotForm, slot_duration: Number(e.target.value) })} aria-label="Slot minutes" />
            <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Add Slot</button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.25rem' }}>
            {(scheduleDoc?.weekly_slots || []).map((s, idx) => (
              <span key={idx} className="badge badge-info" style={{ gap: '0.35rem' }}>
                {s.day} {s.start_time}-{s.end_time} ({s.slot_duration || 15}m)
                <button type="button" onClick={() => handleRemoveSlot(idx)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontWeight: 700 }} aria-label="Remove slot">&times;</button>
              </span>
            ))}
          </div>

          <h2 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '0.6rem' }}>Blocked Dates / Leave</h2>
          <form onSubmit={handleAddBlock} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <input type="date" className="form-control" style={{ width: '160px' }} value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} aria-label="Block date" required />
            <input type="time" className="form-control" style={{ width: '115px' }} value={blockForm.start_time} onChange={(e) => setBlockForm({ ...blockForm, start_time: e.target.value })} aria-label="Optional start time" />
            <input type="time" className="form-control" style={{ width: '115px' }} value={blockForm.end_time} onChange={(e) => setBlockForm({ ...blockForm, end_time: e.target.value })} aria-label="Optional end time" />
            <input type="text" className="form-control" style={{ flex: 1, minWidth: '140px' }} placeholder="Reason (e.g. Conference)" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
            <button type="submit" className="btn btn-secondary btn-sm"><Plus size={14} /> Block</button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {(scheduleDoc?.blocked_dates || []).map((b) => (
              <span key={b._id} className="badge badge-danger" style={{ gap: '0.35rem' }}>
                {b.date} {b.start_time ? `${b.start_time}-${b.end_time}` : 'Full Day'} {b.reason ? `(${b.reason})` : ''}
                <button type="button" onClick={() => handleRemoveBlock(b._id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7f1d1d', fontWeight: 700 }} aria-label="Remove block">&times;</button>
              </span>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={() => setScheduleDoc(null)}>Close</button>
        </div>
      </ModalDialog>
    </div>
  );
};

export default Doctors;
