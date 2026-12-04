import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import {
  Calendar,
  Clock,
  UserCheck,
  Search,
  MapPin,
  DollarSign,
  CheckCircle,
  CreditCard,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

const BookDoctor = () => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Selected Doctor & Slot
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [queueEstimate, setQueueEstimate] = useState(null);

  // Checkout modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Credit/Debit Card');
  const [processing, setProcessing] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Load departments
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await api.get('/doctors/departments/all');
        setDepartments(res.data.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchDepartments();
  }, []);

  // Search doctors
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        setLoading(true);
        let url = `/portal/doctors?`;
        if (selectedDept) url += `department=${encodeURIComponent(selectedDept)}&`;
        if (searchQuery) url += `q=${encodeURIComponent(searchQuery)}`;
        const res = await api.get(url);
        setDoctors(res.data.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, [selectedDept, searchQuery]);

  // When doctor or date changes, fetch queue estimate
  useEffect(() => {
    if (!selectedDoctor) return;
    const fetchEstimate = async () => {
      try {
        const res = await api.get(`/portal/wait-estimate/${selectedDoctor._id}?date=${selectedDate}`);
        setQueueEstimate(res.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchEstimate();
  }, [selectedDoctor, selectedDate]);

  const handleSelectDoctor = (doc) => {
    setSelectedDoctor(doc);
    window.scrollTo({ top: 400, behavior: 'smooth' });
  };

  const handleProceedToPayment = (e) => {
    e.preventDefault();
    if (!selectedDoctor) {
      alert('Please select a physician from the list');
      return;
    }
    setShowPaymentModal(true);
  };

  const handleConfirmPaymentAndBook = async () => {
    try {
      setProcessing(true);
      const res = await api.post('/portal/book', {
        doctor_id: selectedDoctor._id,
        date: selectedDate,
        remarks,
        payment_method: paymentMethod,
      });

      setConfirmedBooking(res.data.data);
      setShowPaymentModal(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Error booking appointment');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book Doctor Consultation & Token</h1>
          <p className="page-subtitle">Select specialist, inspect live room wait times, and reserve verified token</p>
        </div>
      </div>

      {confirmedBooking ? (
        /* Booking Confirmation Card */
        <div className="card" style={{ maxWidth: '600px', margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
          <div style={{ display: 'inline-flex', padding: '1rem', backgroundColor: '#dcfce7', borderRadius: '50%', color: '#16a34a', marginBottom: '1rem' }}>
            <CheckCircle size={48} />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>Consultation Confirmed!</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Your clinic slot is verified and entered into the live doctor queue.
          </p>

          <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '1.5rem', marginBottom: '1.5rem', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e0f2fe', paddingBottom: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#0369a1', textTransform: 'uppercase', fontWeight: 600 }}>Doctor & Department</span>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>{selectedDoctor.name}</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{selectedDoctor.department}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: '#0369a1', textTransform: 'uppercase', fontWeight: 600 }}>Your Token #</span>
                <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#0284c7', lineHeight: 1 }}>
                  #{confirmedBooking.token_no}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Clinic Room:</div>
                <strong style={{ color: '#0f172a' }}>{confirmedBooking.room_number || selectedDoctor.room_number}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Patients Ahead:</div>
                <strong style={{ color: '#0f172a' }}>{confirmedBooking.patientsAhead} patients</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Est. Wait Time:</div>
                <strong style={{ color: '#16a34a' }}>~{confirmedBooking.estimated_wait_mins} mins</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => navigate('/portal/bookings')}>
              <span>View in My Bookings</span>
              <ArrowRight size={16} />
            </button>
            <button className="btn btn-secondary" onClick={() => { setConfirmedBooking(null); setSelectedDoctor(null); }}>
              Book Another
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* Step 1: Filter & Search Doctors */}
          <div className="card" style={{ padding: '1rem', marginBottom: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', alignItems: 'center' }}>
              <div>
                <label className="form-label" style={{ marginBottom: '0.25rem' }}>Medical Department</label>
                <select
                  className="form-control"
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

              <div>
                <label className="form-label" style={{ marginBottom: '0.25rem' }}>Search Doctor</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search doctor by name, specialty..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Doctor Selection Grid */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem' }}>
              Available Physicians & Surgeons ({doctors.length})
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {doctors.map((doc) => {
                const isSelected = selectedDoctor?._id === doc._id;
                return (
                  <div
                    key={doc._id}
                    className="card"
                    onClick={() => handleSelectDoctor(doc)}
                    style={{
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#f0f9ff' : '#ffffff',
                      transition: 'all 0.15s ease',
                      marginBottom: 0,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{doc.name}</h4>
                        <span className="badge badge-info" style={{ marginTop: '0.25rem' }}>
                          {doc.department}
                        </span>
                      </div>
                      <span style={{ fontWeight: 700, color: '#16a34a', fontSize: '1.1rem' }}>
                        ${doc.visit_fee}
                      </span>
                    </div>

                    <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.65rem 0' }}>
                      {doc.profile || 'Consultant Physician'}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.6rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <MapPin size={13} color="#0284c7" />
                        <strong>{doc.room_number || 'Room 101'}</strong>
                      </span>
                      <span style={{ color: '#0284c7', fontWeight: 600 }}>
                        {isSelected ? '✓ Selected' : 'Click to Select'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 3: Appointment Date & Live Queue Estimate */}
          {selectedDoctor && (
            <div className="card" style={{ border: '2px solid #bae6fd', backgroundColor: '#f8fafc' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>
                Complete Booking for {selectedDoctor.name} ({selectedDoctor.department})
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>
                <div>
                  <div className="form-group">
                    <label className="form-label">Consultation Date *</label>
                    <input
                      type="date"
                      className="form-control"
                      min={new Date().toISOString().split('T')[0]}
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Symptoms / Reason for Consultation</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      placeholder="e.g. Fever, persistent cough, routine follow-up"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>
                </div>

                {/* Real-time Queue Intelligence Box */}
                {queueEstimate && (
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                      Live Clinic Queue Status
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span>Doctor Cabin:</span>
                      <strong>{queueEstimate.roomNumber}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span>Patients Currently in Queue:</span>
                      <strong>{queueEstimate.patientsAhead} waiting</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span>Estimated Wait Time:</span>
                      <strong style={{ color: '#0284c7' }}>~{queueEstimate.estimatedWaitMins} minutes</strong>
                    </div>

                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.5rem', marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.95rem' }}>
                      <span>Consultation Fee:</span>
                      <strong style={{ color: '#16a34a', fontSize: '1.15rem' }}>${selectedDoctor.visit_fee}</strong>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.85rem', fontSize: '1rem' }}
                onClick={handleProceedToPayment}
              >
                Proceed to Pay & Confirm Token (${selectedDoctor.visit_fee})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mock Payment Gateway Modal */}
      {showPaymentModal && selectedDoctor && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Payment Checkout Gateway</h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Consultant Physician:</span>
                  <strong>{selectedDoctor.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Clinic Room:</span>
                  <strong>{selectedDoctor.room_number || 'Room 101'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Appointment Date:</span>
                  <strong>{selectedDate}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem', marginTop: '0.5rem', fontSize: '1.1rem' }}>
                  <strong>Payable Amount:</strong>
                  <strong style={{ color: '#0284c7' }}>${selectedDoctor.visit_fee}</strong>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Select Payment Method</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {['Credit/Debit Card', 'UPI / NetBanking', 'Mock Gateway'].map((m) => (
                    <label
                      key={m}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.65rem 0.75rem',
                        border: paymentMethod === m ? '2px solid #0284c7' : '1px solid #e2e8f0',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        backgroundColor: paymentMethod === m ? '#f0f9ff' : '#ffffff',
                      }}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={paymentMethod === m}
                        onChange={() => setPaymentMethod(m)}
                      />
                      <CreditCard size={16} color="#0284c7" />
                      <span>{m} (Instant Mock Authorization)</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowPaymentModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={handleConfirmPaymentAndBook}
                disabled={processing}
              >
                {processing ? 'Processing Payment...' : `Authorize $${selectedDoctor.visit_fee} & Issue Token`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookDoctor;

