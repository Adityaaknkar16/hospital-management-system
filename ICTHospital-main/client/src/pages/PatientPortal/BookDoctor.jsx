import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { popupApiError, notifyWarning } from '../../utils/actionPopup';
import ModalDialog from '../../components/ModalDialog';
import {
  MapPin,
  CheckCircle,
  CreditCard,
  ArrowRight,
  Clock,
  Store,
} from 'lucide-react';

const WEEKDAYS = ['All', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const BookDoctor = () => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedDay, setSelectedDay] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Selected Doctor & Slot
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [freeSlots, setFreeSlots] = useState([]);
  const [freeSlotsMsg, setFreeSlotsMsg] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [consultMode, setConsultMode] = useState('in-person');
  const [remarks, setRemarks] = useState('');
  const [queueEstimate, setQueueEstimate] = useState(null);

  // Payment options & checkout modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentOptions, setPaymentOptions] = useState({
    gateways: [],
    methods: ['Credit/Debit Card', 'UPI / NetBanking', 'Mock Gateway'],
    allowCounterFallback: true,
  });
  const [paymentMode, setPaymentMode] = useState('online'); // 'online' | 'counter'
  const [paymentMethod, setPaymentMethod] = useState('Credit/Debit Card');
  const [selectedGatewayId, setSelectedGatewayId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Load departments (via patient-accessible portal route) & enabled payment gateways
  useEffect(() => {
    api.get('/portal/departments', { skipErrorToast: true })
      .then((res) => setDepartments(res.data.data || []))
      .catch(() => {});

    api.get('/portal/payment-options', { skipErrorToast: true })
      .then((res) => {
        if (res.data?.data) {
          setPaymentOptions(res.data.data);
          if (res.data.data.gateways?.length > 0) {
            setSelectedGatewayId(res.data.data.gateways[0]._id);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Search doctors by department, weekday availability & name/specialty
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (selectedDept) params.append('department', selectedDept);
        if (searchQuery) params.append('q', searchQuery);
        if (selectedDay && selectedDay !== 'All') params.append('day', selectedDay);
        params.append('date', selectedDate);
        const res = await api.get(`/portal/doctors?${params.toString()}`);
        setDoctors(res.data.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, [selectedDept, searchQuery, selectedDay, selectedDate]);

  // Fetch queue estimate & free time slots whenever selectedDoctor or date changes
  useEffect(() => {
    if (!selectedDoctor) return;
    setSelectedSlot(null);

    api.get(`/portal/wait-estimate/${selectedDoctor._id}?date=${selectedDate}`, { skipErrorToast: true })
      .then((res) => setQueueEstimate(res.data.data))
      .catch(() => {});

    api.get(`/portal/free-slots/${selectedDoctor._id}?date=${selectedDate}`, { skipErrorToast: true })
      .then((res) => {
        setFreeSlots(res.data.data || []);
        setFreeSlotsMsg(res.data.message || '');
      })
      .catch(() => setFreeSlots([]));
  }, [selectedDoctor, selectedDate]);

  const handleSelectDoctor = (doc) => {
    setSelectedDoctor(doc);
    window.scrollTo({ top: 400, behavior: 'smooth' });
  };

  const handleProceedToPayment = (e) => {
    e.preventDefault();
    if (!selectedDoctor) {
      notifyWarning('Please select a physician from the list');
      return;
    }
    setPaymentMode('online');
    setShowPaymentModal(true);
  };

  const handleConfirmPaymentAndBook = async () => {
    try {
      setProcessing(true);
      const payload = {
        doctor_id: selectedDoctor._id,
        date: selectedDate,
        s_time: selectedSlot?.s_time || '',
        e_time: selectedSlot?.e_time || '',
        time_slot: selectedSlot?.label || '',
        mode: consultMode,
        remarks,
        payment_mode: paymentMode,
        payment_method: paymentMode === 'counter' ? 'Cash' : paymentMethod,
        gateway_id: paymentMode === 'online' && selectedGatewayId ? selectedGatewayId : null,
      };
      const res = await api.post('/portal/book', payload);
      setConfirmedBooking(res.data.data);
      setShowPaymentModal(false);
    } catch (err) {
      popupApiError(err, 'Error booking appointment');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book Doctor Consultation &amp; Token</h1>
          <p className="page-subtitle">Filter by department, search specialist availability, view room wait times, and reserve verified token</p>
        </div>
      </div>

      {confirmedBooking ? (
        <div className="card" style={{ maxWidth: '640px', margin: '1.5rem auto', textAlign: 'center', padding: '2.25rem' }}>
          <div style={{ display: 'inline-flex', padding: '1rem', backgroundColor: confirmedBooking.payment_status === 'unpaid' ? '#fef3c7' : '#dcfce7', borderRadius: '50%', color: confirmedBooking.payment_status === 'unpaid' ? '#d97706' : '#16a34a', marginBottom: '1rem' }}>
            {confirmedBooking.payment_status === 'unpaid' ? <Clock size={44} /> : <CheckCircle size={44} />}
          </div>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>
            {confirmedBooking.payment_status === 'unpaid'
              ? 'Booking Reserved - Pay at Reception Counter'
              : 'Consultation Confirmed & Token Issued!'}
          </h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.35rem' }}>
            {confirmedBooking.payment_status === 'unpaid'
              ? `Please pay $${selectedDoctor.visit_fee} at the reception counter before check-in to activate your queue token.`
              : 'Payment succeeded and your slot is entered into the live doctor queue.'}
          </p>

          <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '1.35rem', marginBottom: '1.5rem', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e0f2fe', paddingBottom: '0.75rem', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                  Patient ID (MRN): {confirmedBooking.patient_id || '-'}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>
                  {confirmedBooking.doctor_name || selectedDoctor.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {confirmedBooking.department || selectedDoctor.department}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: '#0369a1', textTransform: 'uppercase', fontWeight: 600 }}>Token #</span>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#0284c7', lineHeight: 1.05 }}>
                  {confirmedBooking.token_no ? `#${confirmedBooking.token_no}` : 'Pending'}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Clinic Room</div>
                <strong style={{ color: '#0f172a' }}>{confirmedBooking.room_number || selectedDoctor.room_number || 'Room 101'}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Patients Ahead</div>
                <strong style={{ color: '#0f172a' }}>{confirmedBooking.patientsAhead} waiting</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Est. Wait Time</div>
                <strong style={{ color: '#16a34a' }}>~{confirmedBooking.estimated_wait_mins} mins</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Invoice / Payment</div>
                <strong>
                  {confirmedBooking.invoice?.invoice_number || confirmedBooking.payment?.receipt_number || 'Recorded'}{' '}
                  ({String(confirmedBooking.payment_status || 'paid').toUpperCase()})
                </strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/portal/bookings')}>
              <span>View in My Bookings</span>
              <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => { setConfirmedBooking(null); setSelectedDoctor(null); }}>
              Book Another
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* Step 1: Filter by Department, Day Availability & Search */}
          <div className="card" style={{ padding: '1rem', marginBottom: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
              <div>
                <label className="form-label" htmlFor="portal-dept-filter" style={{ marginBottom: '0.25rem' }}>Medical Department</label>
                <select
                  id="portal-dept-filter"
                  className="form-control"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d._id || d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="portal-day-filter" style={{ marginBottom: '0.25rem' }}>Clinic Availability</label>
                <select
                  id="portal-day-filter"
                  className="form-control"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                >
                  {WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      {day === 'All' ? 'Any Weekday' : day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="portal-doc-search" style={{ marginBottom: '0.25rem' }}>Search Doctor Name / Specialty</label>
                <input
                  id="portal-doc-search"
                  type="search"
                  className="form-control"
                  placeholder="Search doctor by name, specialty..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Step 2: Doctor Selection Grid */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem' }}>
              Available Physicians &amp; Surgeons ({loading ? '...' : doctors.length})
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {doctors.map((doc) => {
                const isSelected = selectedDoctor?._id === doc._id;
                const activeSlots = (doc.weekly_slots || []).filter((s) => s.active !== false);
                return (
                  <div
                    key={doc._id}
                    className="card"
                    style={{
                      border: isSelected ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#f0f9ff' : '#ffffff',
                      marginBottom: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>{doc.name}</h3>
                          <span className="badge badge-info" style={{ marginTop: '0.25rem' }}>
                            {doc.department}
                          </span>
                        </div>
                        <span style={{ fontWeight: 700, color: '#16a34a', fontSize: '1.1rem' }}>
                          ${doc.visit_fee}
                        </span>
                      </div>

                      <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.6rem 0' }}>
                        {doc.profile || 'Consultant Physician'}
                      </p>

                      {activeSlots.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.6rem' }}>
                          {activeSlots.map((s, idx) => (
                            <span key={idx} style={{ fontSize: '0.7rem', background: '#f1f5f9', padding: '0.15rem 0.4rem', borderRadius: '4px', color: '#334155' }}>
                              {s.day.slice(0, 3)} {s.start_time}-{s.end_time}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.6rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <MapPin size={13} color="#0284c7" />
                        <strong>{doc.room_number || 'Room 101'}</strong>
                        <span style={{ color: '#64748b' }}>• {doc.patientsAhead ?? 0} in queue</span>
                      </span>
                      <button
                        type="button"
                        className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => handleSelectDoctor(doc)}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 3: Appointment Date, Free Slots & Live Queue Estimate */}
          {selectedDoctor && (
            <div className="card" style={{ border: '2px solid #bae6fd', backgroundColor: '#f8fafc' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>
                Complete Booking for {selectedDoctor.name} ({selectedDoctor.department} - {selectedDoctor.room_number || 'Room 101'})
              </h2>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
                <div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="portal-book-date">Consultation Date *</label>
                      <input
                        id="portal-book-date"
                        type="date"
                        className="form-control"
                        min={new Date().toISOString().split('T')[0]}
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="portal-consult-mode">Visit Mode</label>
                      <select
                        id="portal-consult-mode"
                        className="form-control"
                        value={consultMode}
                        onChange={(e) => setConsultMode(e.target.value)}
                      >
                        <option value="in-person">In-Person ({selectedDoctor.room_number || 'Room 101'})</option>
                        <option value="video">Video Telemedicine</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <div className="form-label">Available Time Slots ({selectedDate})</div>
                    {freeSlots.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', maxHeight: '110px', overflowY: 'auto' }}>
                        {freeSlots.map((slot) => {
                          const active = selectedSlot?.label === slot.label;
                          return (
                            <button
                              key={slot.label}
                              type="button"
                              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                              onClick={() => setSelectedSlot(active ? null : slot)}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        {freeSlotsMsg || 'Queue walk-in / next available token will be issued.'}
                      </div>
                    )}
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="portal-remarks">Symptoms / Reason</label>
                    <textarea
                      id="portal-remarks"
                      className="form-control"
                      rows={2}
                      placeholder="e.g. Fever, persistent cough, routine follow-up"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>
                </div>

                {queueEstimate && (
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                      Live Clinic Queue Status
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span>Doctor Room:</span>
                      <strong>{queueEstimate.roomNumber}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span>Patients Ahead in Queue:</span>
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
                Continue to Payment / Counter Reservation (${selectedDoctor.visit_fee})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Checkout / Pay-at-Counter Modal */}
      <ModalDialog
        open={showPaymentModal && Boolean(selectedDoctor)}
        onClose={() => setShowPaymentModal(false)}
        title="Consultation Payment & Booking Confirmation"
      >
        {selectedDoctor && (
          <>
            <div className="modal-body">
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Physician:</span>
                  <strong>{selectedDoctor.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Clinic Room:</span>
                  <strong>{selectedDoctor.room_number || 'Room 101'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Date / Slot:</span>
                  <strong>{selectedDate} {selectedSlot ? `(${selectedSlot.label})` : ''}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem', marginTop: '0.5rem', fontSize: '1.08rem' }}>
                  <strong>Consultation Fee:</strong>
                  <strong style={{ color: '#0284c7' }}>${selectedDoctor.visit_fee}</strong>
                </div>
              </div>

              <div className="form-group">
                <div className="form-label">Payment Mode</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${paymentMode === 'online' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPaymentMode('online')}
                  >
                    <CreditCard size={14} />
                    <span>Pay Now Online</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${paymentMode === 'counter' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPaymentMode('counter')}
                  >
                    <Store size={14} />
                    <span>Pay at Counter</span>
                  </button>
                </div>
              </div>

              {paymentMode === 'online' ? (
                <div className="form-group">
                  {paymentOptions.gateways?.length > 0 && (
                    <div style={{ marginBottom: '0.75rem' }}>
                      <label className="form-label" htmlFor="portal-gateway-select">Enabled Payment Gateway</label>
                      <select
                        id="portal-gateway-select"
                        className="form-control"
                        value={selectedGatewayId}
                        onChange={(e) => setSelectedGatewayId(e.target.value)}
                      >
                        {paymentOptions.gateways.map((gw) => (
                          <option key={gw._id} value={gw._id}>{gw.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="form-label">Select Method</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {(paymentOptions.methods || ['Credit/Debit Card', 'UPI / NetBanking', 'Mock Gateway']).map((m) => (
                      <label
                        key={m}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.6rem 0.75rem',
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
                        <span>{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '0.75rem', borderRadius: '8px', fontSize: '0.84rem', color: '#92400e' }}>
                  <strong>Pay at Reception Counter:</strong> Your reservation will be held with status <em>pending</em> and an invoice generated. Pay at reception to confirm your booking and receive your live queue token.
                </div>
              )}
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
                {processing
                  ? 'Submitting...'
                  : paymentMode === 'counter'
                  ? `Reserve Slot & Pay $${selectedDoctor.visit_fee} at Counter`
                  : `Pay $${selectedDoctor.visit_fee} & Confirm Token`}
              </button>
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
};

export default BookDoctor;
