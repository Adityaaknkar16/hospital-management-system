import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { openAuthenticatedReportFile } from '../utils/blobFile';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import ModalDialog from '../components/ModalDialog';
import Code128Barcode from '../components/Code128Barcode';
import {
  Activity,
  Plus,
  PhoneCall,
  CheckCircle,
  HeartPulse,
  Tv,
  Volume2,
  VolumeX,
  FastForward,
  UserX,
  AlertTriangle,
  Clock,
  ArrowRight,
  Maximize2,
  Minimize2,
  Stethoscope,
  Receipt,
  Video,
  Printer,
  History,
  DollarSign,
  Trash2,
} from 'lucide-react';

const OpdQueue = () => {
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const [queue, setQueue] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('queue');
  const [notice, setNotice] = useState('');

  // OPD History state
  const todayStr = new Date().toISOString().split('T')[0];
  const [historyFilters, setHistoryFilters] = useState({
    from: todayStr,
    to: todayStr,
    doctor: '',
    status: '',
  });
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Visit Fees state
  const [visitFees, setVisitFees] = useState([]);
  const [feesLoading, setFeesLoading] = useState(false);
  const [feeForm, setFeeForm] = useState({
    doctor: '',
    visit_type: 'first',
    shift: 'all',
    service: '',
    fee: '',
  });

  // Token Slip Modal
  const [tokenModalItem, setTokenModalItem] = useState(null);

  // TV / Lounge Display Mode
  const [boardMode, setBoardMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeCall, setActiveCall] = useState(null); // { token_no, patient_name, doctor_name, room_number }

  // Modals
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    patient: '',
    doctor: '',
    priority: 'normal',
    b_p: '120/80',
    pulse: '72 bpm',
    temprature: '98.4 F',
    weight: '70 kg',
    visit_type: 'Consultation',
  });

  const [showVitalsModal, setShowVitalsModal] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [vitalsForm, setVitalsForm] = useState({
    b_p: '',
    pulse: '',
    temprature: '',
    weight: '',
    priority: 'normal',
  });

  // Synthesize modern hospital chime using Web Audio API
  const playCallingChime = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      const playTone = (freq, delay, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.25, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + duration);
      };

      // Two-tone airport/hospital announcement chime (F5 -> A5)
      playTone(698.46, 0.0, 0.45);
      playTone(880.00, 0.25, 0.65);
    } catch (e) {
      console.warn('Audio chime blocked until user interaction:', e);
    }
  };

  const fetchQueue = async () => {
    try {
      setLoading(true);
      let url = '/opd/queue';
      if (selectedDoctor) url += `?doctor=${selectedDoctor}`;
      const res = await api.get(url);
      setQueue(res.data.data);

      // Check if someone is currently in consultation
      const inConsult = res.data.data.find((item) => item.status === 'in consultation');
      if (inConsult && !activeCall) {
        setActiveCall({
          token_no: inConsult.token_no,
          patient_name: inConsult.patient?.name || inConsult.patient_name,
          doctor_name: inConsult.doctor?.name || inConsult.doctor_name,
          room_number: inConsult.room_number || inConsult.doctor?.room_number || 'Room 101',
          priority: inConsult.priority,
        });
      }
    } catch (err) {
      console.error('Error fetching OPD queue', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInitialData = async () => {
    try {
      const [docsRes, patientsRes, srvRes] = await Promise.all([
        api.get('/doctors'),
        api.get('/patients?limit=100'),
        api.get('/invoices/services/all'),
      ]);
      setDoctors(docsRes.data.data || []);
      setPatients(patientsRes.data.data || []);
      setServices(srvRes.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchHistory = async () => {
    try {
      setHistoryLoading(true);
      const params = new URLSearchParams();
      if (historyFilters.from) params.append('from', historyFilters.from);
      if (historyFilters.to) params.append('to', historyFilters.to);
      if (historyFilters.doctor) params.append('doctor', historyFilters.doctor);
      if (historyFilters.status) params.append('status', historyFilters.status);
      const res = await api.get(`/opd/history?${params.toString()}`);
      setHistoryRows(res.data.data || []);
    } catch (err) {
      console.error('Error fetching OPD history', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchVisitFees = async () => {
    try {
      setFeesLoading(true);
      const res = await api.get('/opd/visit-fees');
      setVisitFees(res.data.data || []);
    } catch (err) {
      console.error('Error fetching visit fees', err);
    } finally {
      setFeesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
    if (activeTab === 'fees') fetchVisitFees();
  }, [activeTab]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [selectedDoctor]);

  // Real-time Socket.IO Listeners
  useEffect(() => {
    if (!socket) return;

    const handleQueueUpdated = () => {
      fetchQueue();
    };

    const handleQueueCalled = (callData) => {
      setActiveCall(callData);
      playCallingChime();
      fetchQueue();
    };

    socket.on('queue:updated', handleQueueUpdated);
    socket.on('queue:called', handleQueueCalled);
    socket.on('lab:new_order', handleQueueUpdated);
    socket.on('lab:status_changed', handleQueueUpdated);
    socket.on('lab:report_ready', handleQueueUpdated);
    socket.on('radiology:new_order', handleQueueUpdated);
    socket.on('radiology:status_changed', handleQueueUpdated);
    socket.on('prescription:new', handleQueueUpdated);
    socket.on('prescription:dispensed', handleQueueUpdated);
    socket.on('referral:received', handleQueueUpdated);

    return () => {
      socket.off('queue:updated', handleQueueUpdated);
      socket.off('queue:called', handleQueueCalled);
      socket.off('lab:new_order', handleQueueUpdated);
      socket.off('lab:status_changed', handleQueueUpdated);
      socket.off('lab:report_ready', handleQueueUpdated);
      socket.off('radiology:new_order', handleQueueUpdated);
      socket.off('radiology:status_changed', handleQueueUpdated);
      socket.off('prescription:new', handleQueueUpdated);
      socket.off('prescription:dispensed', handleQueueUpdated);
      socket.off('referral:received', handleQueueUpdated);
    };
  }, [socket, soundEnabled]);

  const handleWalkIn = async (e) => {
    e.preventDefault();
    try {
      await api.post('/opd/walk-in', walkInForm);
      setShowWalkInModal(false);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error generating token');
    }
  };

  const openCheckIn = (appt) => {
    setSelectedAppt(appt);
    setVitalsForm({
      b_p: appt.b_p || '120/80',
      pulse: appt.pulse || '72 bpm',
      temprature: appt.temprature || '98.4 F',
      weight: appt.weight || '70 kg',
      priority: appt.priority || 'normal',
    });
    setShowVitalsModal(true);
  };

  const handleCheckInSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/opd/${selectedAppt._id}/check-in`, vitalsForm);
      setShowVitalsModal(false);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error during check-in');
    }
  };

  const handleCallIn = async (id) => {
    try {
      await api.post(`/opd/${id}/call-in`);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating status');
    }
  };

  const handleCallNext = async () => {
    const docId = selectedDoctor || (doctors.length > 0 ? doctors[0]._id : null);
    if (!docId) {
      alert('Please select a doctor clinic to call the next patient.');
      return;
    }
    try {
      const res = await api.post('/opd/call-next', { doctorId: docId });
      if (res.data.data) {
        setActiveCall({
          token_no: res.data.data.token_no,
          patient_name: res.data.data.patient_name,
          doctor_name: res.data.data.doctor_name,
          room_number: res.data.data.room_number || 'Room 101',
          priority: res.data.data.priority,
        });
        playCallingChime();
      }
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'No waiting patients found for this clinic');
    }
  };

  const handleSkip = async (id) => {
    try {
      await api.post(`/opd/${id}/skip`);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error skipping patient');
    }
  };

  const handleNoShow = async (id) => {
    if (!window.confirm('Mark this patient as No-Show?')) return;
    try {
      await api.post(`/opd/${id}/no-show`);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error marking no-show');
    }
  };

  const handlePriorityChange = async (id, priority) => {
    try {
      await api.post(`/opd/${id}/priority`, { priority });
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating priority');
    }
  };

  const handleDone = async (id) => {
    try {
      await api.post(`/opd/${id}/done`);
      if (activeCall && activeCall.token_no === queue.find(q => q._id === id)?.token_no) {
        setActiveCall(null);
      }
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error completing consultation');
    }
  };

  const handleAwaitingReports = async (id) => {
    try {
      const res = await api.post(`/opd/${id}/awaiting-reports`);
      setNotice(res.data?.message || 'Patient set to Awaiting Reports; doctor can call next patient.');
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating status');
    }
  };

  const handleBillVisit = async (item) => {
    try {
      const res = await api.post(`/opd/${item._id}/bill`, {});
      setNotice(res.data.message || 'Visit billed to invoice.');
      fetchQueue();
      if (activeTab === 'history') fetchHistory();
    } catch (err) {
      alert(err.response?.data?.message || 'Error billing visit');
    }
  };

  const handleVideoRoom = async (item) => {
    try {
      const res = await api.post(`/opd/${item._id}/video`);
      const url = res.data?.data?.video_url;
      setNotice(`Telemedicine room ready: ${res.data?.data?.video_room || ''}`);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating video room');
    }
  };

  const handleCreateVisitFee = async (e) => {
    e.preventDefault();
    try {
      await api.post('/opd/visit-fees', {
        doctor: feeForm.doctor || null,
        visit_type: feeForm.visit_type,
        shift: feeForm.shift,
        service: feeForm.service,
        fee: feeForm.fee !== '' ? Number(feeForm.fee) : null,
      });
      setFeeForm({ doctor: '', visit_type: 'first', shift: 'all', service: '', fee: '' });
      setNotice('Visit fee rule saved.');
      fetchVisitFees();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save visit fee rule');
    }
  };

  const handleDeleteVisitFee = async (id) => {
    if (!window.confirm('Remove this visit fee rule?')) return;
    try {
      await api.delete(`/opd/visit-fees/${id}`);
      fetchVisitFees();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete visit fee rule');
    }
  };

  // ==========================================
  // 1. FULLSCREEN LOUNGE TV DISPLAY MODE
  // ==========================================
  if (boardMode) {
    const waitingItems = queue.filter((item) => ['confirmed', 'arrived'].includes(item.status));

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: '#090d16',
        color: '#ffffff',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}>
        {/* TV Header Bar */}
        <header style={{
          padding: '1.25rem 2.5rem',
          backgroundColor: '#0f172a',
          borderBottom: '2px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ backgroundColor: '#0284c7', padding: '0.6rem', borderRadius: '10px' }}>
              <Tv size={28} color="#ffffff" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
                ICTHospital OPD Waiting Lounge
              </h1>
              <p style={{ fontSize: '0.9rem', color: '#94a3b8', margin: 0 }}>
                Live Consultation Token Board & Direction Display
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: connected ? '#064e3b' : '#7f1d1d',
              color: connected ? '#34d399' : '#f87171',
              padding: '0.4rem 0.8rem',
              borderRadius: '20px',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: connected ? '#10b981' : '#ef4444' }} />
              {connected ? 'Real-time Live Sync' : 'Reconnecting...'}
            </div>

            <button
              onClick={() => { setSoundEnabled(!soundEnabled); if (!soundEnabled) playCallingChime(); }}
              style={{
                background: '#1e293b',
                border: 'none',
                color: '#ffffff',
                padding: '0.6rem 1rem',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem'
              }}
            >
              {soundEnabled ? <Volume2 size={18} color="#38bdf8" /> : <VolumeX size={18} color="#94a3b8" />}
              <span>{soundEnabled ? 'Chime ON' : 'Muted'}</span>
            </button>

            <button
              onClick={() => setBoardMode(false)}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Minimize2 size={16} />
              <span>Exit TV View</span>
            </button>
          </div>
        </header>

        {/* TV Grid Content */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1.2fr 1fr', padding: '2rem', gap: '2rem', overflow: 'hidden' }}>
          
          {/* Left Column: NOW CALLING (Huge Display) */}
          <div style={{
            backgroundColor: '#0f172a',
            borderRadius: '20px',
            border: activeCall ? '3px solid #0284c7' : '1px solid #1e293b',
            boxShadow: activeCall ? '0 0 30px rgba(2, 132, 199, 0.35)' : 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '3rem 2rem',
            textAlign: 'center',
            position: 'relative',
          }}>
            <div style={{
              position: 'absolute',
              top: '1.5rem',
              padding: '0.4rem 1.25rem',
              backgroundColor: '#e0f2fe',
              color: '#0369a1',
              borderRadius: '20px',
              fontSize: '0.95rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}>
              🔔 Now Calling / In Consultation
            </div>

            {activeCall ? (
              <div style={{ width: '100%' }}>
                {activeCall.priority === 'emergency' && (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    padding: '0.4rem 1rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    marginBottom: '1rem',
                    animation: 'pulse 1.5s infinite',
                  }}>
                    <AlertTriangle size={18} />
                    <span>EMERGENCY PRIORITY</span>
                  </div>
                )}

                <div style={{
                  fontSize: '6.5rem',
                  fontWeight: 900,
                  color: '#38bdf8',
                  letterSpacing: '-0.03em',
                  lineHeight: 1,
                  margin: '1rem 0',
                  textShadow: '0 0 25px rgba(56, 189, 248, 0.4)',
                }}>
                  Token #{activeCall.token_no}
                </div>

                <div style={{ fontSize: '2.4rem', fontWeight: 700, color: '#f8fafc', marginBottom: '1.25rem' }}>
                  {activeCall.patient_name}
                </div>

                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '1.5rem',
                  backgroundColor: '#1e293b',
                  padding: '1.25rem 2.5rem',
                  borderRadius: '16px',
                  border: '1px solid #334155',
                }}>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase' }}>Attending Physician</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#ffffff' }}>{activeCall.doctor_name}</div>
                  </div>
                  <div style={{ height: '40px', width: '2px', backgroundColor: '#334155' }} />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase' }}>Clinic Location</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#4ade80' }}>
                      {activeCall.room_number || 'Room 101'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ color: '#64748b' }}>
                <Clock size={64} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#94a3b8' }}>Clinic Ready</h2>
                <p style={{ fontSize: '0.95rem' }}>Next patient will be called shortly</p>
              </div>
            )}
          </div>

          {/* Right Column: Upcoming Queue */}
          <div style={{
            backgroundColor: '#0f172a',
            borderRadius: '20px',
            border: '1px solid #1e293b',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '1.25rem 1.75rem',
              backgroundColor: '#1e293b',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>Upcoming In Line</h2>
              <span style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: 600 }}>
                {waitingItems.length} Patient(s) Waiting
              </span>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
              {waitingItems.length > 0 ? (
                waitingItems.map((item, idx) => (
                  <div key={item._id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1rem 1.25rem',
                    backgroundColor: idx === 0 ? '#1e293b' : '#141e33',
                    borderRadius: '12px',
                    marginBottom: '0.75rem',
                    border: item.priority === 'emergency' ? '1px solid #ef4444' : '1px solid #23314d',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '10px',
                        backgroundColor: item.priority === 'emergency' ? '#7f1d1d' : '#0369a1',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.2rem',
                        fontWeight: 800,
                      }}>
                        #{item.token_no}
                      </div>
                      <div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc' }}>
                          {item.patient?.name || item.patient_name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                          {item.doctor?.name || item.doctor_name}
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#38bdf8' }}>
                        {item.room_number || item.doctor?.room_number || 'Room 101'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {item.priority === 'emergency' ? (
                          <span style={{ color: '#ef4444', fontWeight: 700 }}>EMERGENCY</span>
                        ) : (
                          `Est. wait: ~${(idx + 1) * 15}m`
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  No more patients waiting in the queue.
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    );
  }

  // ==========================================
  // 2. STANDARD STAFF & CLINIC WORKSPACE VIEW
  // ==========================================
  return (
    <div>
      {/* Top Header */}
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">OPD Patient Queue & Token Display</h1>
          <p className="page-subtitle">Front desk triage, vital signs intake, live calling, history and visit fees</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setBoardMode(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Tv size={16} />
            <span>TV Lounge Board</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setShowWalkInModal(true)}>
            <Plus size={16} />
            <span>Walk-in Token</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="no-print"
          role="status"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{notice}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}

      <div className="tab-bar no-print" role="tablist" aria-label="OPD workspace views">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'queue'}
          className={`tab-btn ${activeTab === 'queue' ? 'active' : ''}`}
          onClick={() => setActiveTab('queue')}
        >
          <Activity size={16} />
          <span>Live Queue ({queue.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={16} />
          <span>OPD History</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'fees'}
          className={`tab-btn ${activeTab === 'fees' ? 'active' : ''}`}
          onClick={() => setActiveTab('fees')}
        >
          <DollarSign size={16} />
          <span>Visit Fees</span>
        </button>
      </div>

      {activeTab === 'queue' && (
        <>
      {/* Doctor Clinic Bar + Quick "Call Next Patient" */}
      <div className="card" style={{ padding: '1rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Doctor Clinic Queue:</span>
            <select
              className="form-control"
              style={{ width: '280px' }}
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
            >
              <option value="">All Active Clinics</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.department} - {d.room_number || 'Room 101'})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              className="btn btn-success"
              style={{ fontWeight: 700, padding: '0.55rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={handleCallNext}
            >
              <PhoneCall size={16} />
              <span>Call Next Patient</span>
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={fetchQueue}
              title="Refresh queue"
            >
              ↻ Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Active Call Alert Banner (if someone was called recently) */}
      {activeCall && (
        <div style={{
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '10px',
          padding: '0.875rem 1.25rem',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{
              backgroundColor: '#0284c7',
              color: '#ffffff',
              padding: '0.35rem 0.75rem',
              borderRadius: '6px',
              fontWeight: 800,
              fontSize: '0.9rem',
            }}>
              Token #{activeCall.token_no}
            </span>
            <div>
              <span style={{ fontWeight: 700, color: '#1e3a8a' }}>{activeCall.patient_name}</span>
              <span style={{ color: '#64748b', fontSize: '0.85rem', marginLeft: '0.5rem' }}>
                is called to <strong>{activeCall.room_number}</strong> with Dr. {activeCall.doctor_name}
              </span>
            </div>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => playCallingChime()}
            title="Re-play chime"
          >
            <Volume2 size={14} /> Chime
          </button>
        </div>
      )}

      {/* Queue Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Token #</th>
                <th>Patient Details</th>
                <th>Doctor & Room</th>
                <th>Priority</th>
                <th>Triage Vitals</th>
                <th>Diagnostic Tests</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading OPD queue...
                  </td>
                </tr>
              ) : queue.length > 0 ? (
                queue.map((item) => (
                  <tr key={item._id} style={{
                    backgroundColor: item.priority === 'emergency' ? '#fef2f2' : 'transparent'
                  }}>
                    <td>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '38px',
                        height: '38px',
                        backgroundColor: item.priority === 'emergency' ? '#fee2e2' : '#e0f2fe',
                        color: item.priority === 'emergency' ? '#dc2626' : '#0284c7',
                        borderRadius: '8px',
                        fontWeight: 800,
                        fontSize: '1rem',
                        border: item.priority === 'emergency' ? '1px solid #ef4444' : 'none',
                      }}>
                        #{item.token_no || '-'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.patient?.name || item.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {item.patient?.sex}, {item.patient?.age || 'N/A'} yrs • {item.patient?.phone}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.doctor?.name || item.doctor_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#0284c7', fontWeight: 600 }}>
                        {item.room_number || item.doctor?.room_number || 'Room 101'}
                      </div>
                    </td>
                    <td>
                      <select
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.4rem',
                          borderRadius: '6px',
                          border: item.priority === 'emergency' ? '1px solid #ef4444' : '1px solid #cbd5e1',
                          backgroundColor:
                            item.priority === 'emergency' ? '#fee2e2' :
                            item.priority === 'urgent' ? '#fef3c7' : '#f8fafc',
                          color:
                            item.priority === 'emergency' ? '#dc2626' :
                            item.priority === 'urgent' ? '#b45309' : '#475569',
                          cursor: 'pointer',
                        }}
                        value={item.priority || 'normal'}
                        onChange={(e) => handlePriorityChange(item._id, e.target.value)}
                      >
                        <option value="normal">Normal</option>
                        <option value="urgent">Urgent</option>
                        <option value="emergency">🚨 Emergency</option>
                      </select>
                    </td>
                    <td>
                      {item.b_p ? (
                        <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                          BP: <strong>{item.b_p}</strong> | Pulse: <strong>{item.pulse}</strong>
                          <br />
                          Temp: <strong>{item.temprature}</strong> | Wt: <strong>{item.weight}</strong>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Vitals not recorded</span>
                      )}
                    </td>
                    <td>
                      {(item.lab_summary?.orderCount || 0) === 0 && (item.radiology_summary?.orderCount || 0) === 0 && (item.prescription_summary?.orderCount || 0) === 0 ? (
                        <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>None</span>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '230px' }}>
                          {(item.lab_summary?.orderCount || 0) > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <Link
                                to="/laboratory"
                                className={`badge ${item.lab_summary.hasReadyReport ? 'badge-success' : 'badge-warning'}`}
                                style={{ textDecoration: 'none', width: 'fit-content' }}
                              >
                                {item.lab_summary.hasReadyReport
                                  ? `Lab Ready (${item.lab_summary.readyCount}/${item.lab_summary.orderCount})`
                                  : `Lab Ordered (${item.lab_summary.testCount})`}
                              </Link>
                              <span style={{ fontSize: '0.74rem', color: '#475569' }}>
                                {item.lab_summary.orderNumbers.join(', ')}: {item.lab_summary.testNames.slice(0, 3).join(', ')}
                                {item.lab_summary.testNames.length > 3 ? ` +${item.lab_summary.testNames.length - 3}` : ''}
                              </span>
                              {(item.lab_orders || []).filter((lo) => lo.has_report_file).slice(0, 1).map((lo) => (
                                <button
                                  key={lo._id}
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  style={{ fontSize: '0.72rem', padding: '1px 6px', width: 'fit-content' }}
                                  onClick={() => openAuthenticatedReportFile(`/lab/${lo._id}/report-file`, `${lo.order_number}.pdf`)}
                                >
                                  Open Report
                                </button>
                              ))}
                            </div>
                          )}
                          {(item.radiology_summary?.orderCount || 0) > 0 && (
                            <Link
                              to="/radiology"
                              className="badge badge-info"
                              style={{ textDecoration: 'none', width: 'fit-content' }}
                            >
                              Rad ({item.radiology_summary.orderCount}): {item.radiology_summary.examNames.slice(0, 2).join(', ')}
                            </Link>
                          )}
                          {(item.prescription_summary?.orderCount || 0) > 0 && (
                            <Link
                              to="/pharmacy"
                              className={`badge ${item.prescription_summary.pendingCount > 0 ? 'badge-primary' : 'badge-success'}`}
                              style={{ textDecoration: 'none', width: 'fit-content' }}
                            >
                              Rx ({item.prescription_summary.rxNumbers.join(', ') || item.prescription_summary.orderCount}): {item.prescription_summary.pendingCount > 0 ? 'Pharmacy Pending' : 'Dispensed'}
                            </Link>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        item.status === 'in consultation' ? 'badge-info' :
                        item.status === 'awaiting_reports' ? 'badge-primary' :
                        item.status === 'arrived' ? 'badge-warning' :
                        item.status === 'skipped' ? 'badge-secondary' : 'badge-secondary'
                      }`}>
                        {item.status === 'awaiting_reports' ? 'Awaiting Reports' : item.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {['confirmed', 'pending'].includes(item.status) && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCheckIn(item)}>
                            <HeartPulse size={14} />
                            <span>Check-in</span>
                          </button>
                        )}
                        {['confirmed', 'arrived', 'skipped', 'awaiting_reports'].includes(item.status) && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCallIn(item._id)} title="Call In">
                            <PhoneCall size={14} color="#0284c7" />
                            <span>Call</span>
                          </button>
                        )}
                        {['confirmed', 'arrived'].includes(item.status) && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleSkip(item._id)} title="Skip to next patient">
                            <FastForward size={14} />
                            <span>Skip</span>
                          </button>
                        )}
                        {['confirmed', 'arrived', 'skipped', 'awaiting_reports'].includes(item.status) && (
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleNoShow(item._id)} title="Mark as No Show" aria-label="Mark as No Show">
                            <UserX size={14} />
                          </button>
                        )}
                        {item.status === 'in consultation' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleAwaitingReports(item._id)}
                              title="Send patient for lab/imaging tests while calling next"
                            >
                              <Clock size={14} color="#d97706" />
                              <span>Awaiting Reports</span>
                            </button>
                            <button type="button" className="btn btn-success btn-sm" onClick={() => handleDone(item._id)}>
                              <CheckCircle size={14} />
                              <span>Mark Done</span>
                            </button>
                          </>
                        )}
                        <Link
                          to={`/consultations/visit/${item._id}`}
                          className="btn btn-secondary btn-sm"
                          title="Open Clinical Consultation Sheet"
                        >
                          <Stethoscope size={14} color="#0f766e" />
                          <span>Consult</span>
                        </Link>
                        {item.payment_id ? (
                          <Link to="/invoices" className="badge badge-success" style={{ alignSelf: 'center', textDecoration: 'none' }}>
                            Billed
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleBillVisit(item)}
                            title="Generate Visit Invoice"
                          >
                            <Receipt size={14} color="#4338ca" />
                            <span>Bill</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleVideoRoom(item)}
                          title="Open Telemedicine Video Room"
                        >
                          <Video size={14} color="#0369a1" />
                          <span>{item.video_room ? 'Join' : 'Video'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setTokenModalItem(item)}
                          title="Print OPD Token Slip"
                          aria-label="Print OPD Token Slip"
                        >
                          <Printer size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No patients currently waiting in the OPD queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {activeTab === 'history' && (
        <div className="card">
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">From Date</label>
              <input
                type="date"
                className="form-control"
                value={historyFilters.from}
                onChange={(e) => setHistoryFilters({ ...historyFilters, from: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">To Date</label>
              <input
                type="date"
                className="form-control"
                value={historyFilters.to}
                onChange={(e) => setHistoryFilters({ ...historyFilters, to: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: '200px' }}>
              <label className="form-label">Doctor</label>
              <select
                className="form-control"
                value={historyFilters.doctor}
                onChange={(e) => setHistoryFilters({ ...historyFilters, doctor: e.target.value })}
              >
                <option value="">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Status</label>
              <select
                className="form-control"
                value={historyFilters.status}
                onChange={(e) => setHistoryFilters({ ...historyFilters, status: e.target.value })}
              >
                <option value="">All Statuses</option>
                <option value="active">Active (Excl. Cancelled)</option>
                <option value="completed">Completed</option>
                <option value="in consultation">In Consultation</option>
                <option value="arrived">Arrived</option>
                <option value="confirmed">Confirmed</option>
                <option value="no_show">No Show</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button type="button" className="btn btn-primary" onClick={fetchHistory}>
              Apply Filter
            </button>
          </div>

          <div className="table-responsive">
            <table className="table">
              <caption>OPD visit log with waiting and consultation durations</caption>
              <thead>
                <tr>
                  <th>Date & Token</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Visit / Mode</th>
                  <th>Status</th>
                  <th>Wait / Consult</th>
                  <th>Billing</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyLoading ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      Loading OPD history...
                    </td>
                  </tr>
                ) : historyRows.length > 0 ? (
                  historyRows.map((v) => (
                    <tr key={v._id}>
                      <td>
                        <strong>{v.date}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {v.token_no ? `Token #${v.token_no}` : v.s_time || '-'}
                        </div>
                      </td>
                      <td>
                        {v.patient?._id ? (
                          <Link to={`/patients/${v.patient._id}`} style={{ fontWeight: 600, color: '#0369a1', textDecoration: 'none' }}>
                            {v.patient?.name || v.patient_name}
                          </Link>
                        ) : (
                          <strong>{v.patient_name}</strong>
                        )}
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{v.patient?.patient_id || ''}</div>
                      </td>
                      <td>{v.doctor?.name || v.doctor_name}</td>
                      <td>
                        <span className="badge badge-secondary">{v.visit_type || 'first'}</span>
                        {v.mode === 'video' && (
                          <span className="badge badge-info" style={{ marginLeft: '0.3rem' }}>Video</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${
                          v.status === 'completed' ? 'badge-success' :
                          v.status === 'cancelled' || v.status === 'no_show' ? 'badge-danger' : 'badge-warning'
                        }`}>
                          {v.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: '#475569' }}>
                        Wait: {v.wait_mins !== null && v.wait_mins !== undefined ? `${v.wait_mins}m` : '-'}
                        <br />
                        Consult: {v.treatment_mins !== null && v.treatment_mins !== undefined ? `${v.treatment_mins}m` : '-'}
                      </td>
                      <td>
                        {v.payment_id ? (
                          <div>
                            <strong>{v.payment_id.invoice_number}</strong>
                            <div style={{ fontSize: '0.78rem', color: '#15803d' }}>${v.payment_id.gross_total}</div>
                          </div>
                        ) : (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleBillVisit(v)}>
                            <Receipt size={13} />
                            <span>Bill</span>
                          </button>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/consultations/visit/${v._id}`} className="btn btn-secondary btn-sm">
                          <Stethoscope size={13} />
                          <span>Consult</span>
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No visits matched the selected date range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'fees' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 360px) 1fr', gap: '1.25rem', alignItems: 'start' }}>
          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem' }}>Configure OPD Visit Fee Rule</h2>
            <form onSubmit={handleCreateVisitFee}>
              <div className="form-group">
                <label className="form-label">Doctor Scope</label>
                <select
                  className="form-control"
                  value={feeForm.doctor}
                  onChange={(e) => setFeeForm({ ...feeForm, doctor: e.target.value })}
                >
                  <option value="">All Doctors (Default Rule)</option>
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.department})</option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Visit Type</label>
                  <select
                    className="form-control"
                    value={feeForm.visit_type}
                    onChange={(e) => setFeeForm({ ...feeForm, visit_type: e.target.value })}
                  >
                    <option value="first">First Consultation</option>
                    <option value="follow_up">Follow-up</option>
                    <option value="routine">Routine</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Shift</label>
                  <select
                    className="form-control"
                    value={feeForm.shift}
                    onChange={(e) => setFeeForm({ ...feeForm, shift: e.target.value })}
                  >
                    <option value="all">All Shifts</option>
                    <option value="morning">Morning (07-14)</option>
                    <option value="evening">Evening (14-21)</option>
                    <option value="night">Night (21-07)</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Billable Service *</label>
                <select
                  className="form-control"
                  value={feeForm.service}
                  onChange={(e) => setFeeForm({ ...feeForm, service: e.target.value })}
                  required
                >
                  <option value="">-- Choose Service --</option>
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>{s.category} (${s.c_price})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Override Amount ($ optional)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  placeholder="Leave blank to use Patient-Type Price List"
                  value={feeForm.fee}
                  onChange={(e) => setFeeForm({ ...feeForm, fee: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Save Visit Fee Rule
              </button>
            </form>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem' }}>Active OPD Visit Fee Matrix</h2>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Doctor Scope</th>
                    <th>Visit Type</th>
                    <th>Shift</th>
                    <th>Linked Service</th>
                    <th>Override Fee</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {feesLoading ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem' }}>Loading rules...</td></tr>
                  ) : visitFees.length > 0 ? (
                    visitFees.map((f) => (
                      <tr key={f._id}>
                        <td>{f.doctor?.name || 'All Doctors'}</td>
                        <td><span className="badge badge-secondary">{f.visit_type}</span></td>
                        <td>{f.shift}</td>
                        <td>{f.service?.category || '-'}</td>
                        <td>{f.fee !== null && f.fee !== undefined ? `$${f.fee}` : `Matrix ($${f.service?.c_price ?? '-'})`}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => handleDeleteVisitFee(f._id)}
                            aria-label="Delete visit fee rule"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>
                        No custom visit fee rules configured. Doctor default consultation fee applies.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Walk-in Modal */}
      {showWalkInModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Issue Walk-in OPD Token</h3>
              <button
                type="button"
                onClick={() => setShowWalkInModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleWalkIn}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Patient *</label>
                  <select
                    className="form-control"
                    value={walkInForm.patient}
                    onChange={(e) => setWalkInForm({ ...walkInForm, patient: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.patient_id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Doctor Clinic *</label>
                  <select
                    className="form-control"
                    value={walkInForm.doctor}
                    onChange={(e) => setWalkInForm({ ...walkInForm, doctor: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Doctor --</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.department} - {d.room_number || 'Room 101'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Triage Priority</label>
                  <select
                    className="form-control"
                    value={walkInForm.priority}
                    onChange={(e) => setWalkInForm({ ...walkInForm, priority: e.target.value })}
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="emergency">🚨 Emergency Priority</option>
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Blood Pressure (BP)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.b_p}
                      onChange={(e) => setWalkInForm({ ...walkInForm, b_p: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pulse Rate</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.pulse}
                      onChange={(e) => setWalkInForm({ ...walkInForm, pulse: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Temperature</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.temprature}
                      onChange={(e) => setWalkInForm({ ...walkInForm, temprature: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Weight</label>
                    <input
                      type="text"
                      className="form-control"
                      value={walkInForm.weight}
                      onChange={(e) => setWalkInForm({ ...walkInForm, weight: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowWalkInModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Generate Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Check-in Vitals Modal */}
      {showVitalsModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Record Vitals for Token Check-in</h3>
              <button
                type="button"
                onClick={() => setShowVitalsModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCheckInSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                  Patient: <strong>{selectedAppt?.patient?.name || selectedAppt?.patient_name}</strong>
                </p>

                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select
                    className="form-control"
                    value={vitalsForm.priority}
                    onChange={(e) => setVitalsForm({ ...vitalsForm, priority: e.target.value })}
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="emergency">🚨 Emergency</option>
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Blood Pressure (BP)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 120/80"
                      value={vitalsForm.b_p}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, b_p: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pulse</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 72 bpm"
                      value={vitalsForm.pulse}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, pulse: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Temperature</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 98.6 F"
                      value={vitalsForm.temprature}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, temprature: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Weight</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 70 kg"
                      value={vitalsForm.weight}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, weight: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowVitalsModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Arrival & Assign Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ModalDialog
        open={!!tokenModalItem}
        onClose={() => setTokenModalItem(null)}
        title={`OPD Token Slip #${tokenModalItem?.token_no || '-'}`}
      >
        {tokenModalItem && (
          <div className="modal-body" style={{ textAlign: 'center' }}>
            <div style={{ border: '2px dashed #94a3b8', borderRadius: '10px', padding: '1.25rem', background: '#ffffff' }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Outpatient Department Token
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#0f172a', margin: '0.25rem 0' }}>
                #{tokenModalItem.token_no}
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {tokenModalItem.patient?.name || tokenModalItem.patient_name}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '0.75rem' }}>
                MRN: {tokenModalItem.patient?.patient_id || 'Walk-in'} | Priority: {String(tokenModalItem.priority || 'normal').toUpperCase()}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#0369a1', marginBottom: '0.75rem' }}>
                Dr. {tokenModalItem.doctor?.name || tokenModalItem.doctor_name} ({tokenModalItem.room_number || tokenModalItem.doctor?.room_number || 'OPD'})
              </div>
              <Code128Barcode value={tokenModalItem.patient?.patient_id || `TOK-${tokenModalItem.token_no || '0'}`} />
            </div>
            <div className="modal-footer no-print" style={{ paddingBottom: 0 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setTokenModalItem(null)}>Close</button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} />
                <span>Print Slip</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};

export default OpdQueue;
