import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import {
  Pill,
  Calendar,
  Clock,
  Printer,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
  User,
  HeartPulse,
} from 'lucide-react';

const MyPrescriptions = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const { socket } = useSocket();

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/portal/my-prescriptions');
      setPrescriptions(res.data.data || []);
      if (res.data.data?.length > 0 && !expandedId) {
        setExpandedId(res.data.data[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  // Real-time listener for new prescription issued by doctor
  useEffect(() => {
    if (!socket) return;
    const handleNewRx = () => fetchPrescriptions();
    socket.on('prescription:issued', handleNewRx);
    return () => socket.off('prescription:issued', handleNewRx);
  }, [socket]);

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">My Digital Prescriptions</h1>
          <p className="page-subtitle">Medication schedules, dosages, timing guidelines, and clinical doctor instructions</p>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          Loading your prescriptions...
        </div>
      ) : prescriptions.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {prescriptions.map((rx) => {
            const isExpanded = expandedId === rx._id;
            return (
              <div key={rx._id} className="card" style={{ padding: '1.25rem', border: isExpanded ? '2px solid #0284c7' : '1px solid #e2e8f0' }}>
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={() => setExpandedId(isExpanded ? null : rx._id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ backgroundColor: '#e0f2fe', color: '#0284c7', padding: '0.75rem', borderRadius: '10px' }}>
                      <Pill size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span>Prescription by {rx.doctor?.name || rx.doctor_name}</span>
                        {rx.rx_number && (
                          <span className="badge badge-info">{rx.rx_number}</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span>Date: {rx.date}</span>
                        <span>{rx.doctor?.department || 'Outpatient Clinic'} ({rx.doctor?.room_number || 'Room 101'})</span>
                        <span>{rx.items?.length || 0} Medications</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {rx.admission_recommended && (
                      <span style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '3px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                        Admission Advised
                      </span>
                    )}
                    <button
                      className="btn btn-secondary btn-sm no-print"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.print();
                      }}
                    >
                      <Printer size={14} /> Print Rx
                    </button>
                    {isExpanded ? <ChevronUp size={20} color="#64748b" /> : <ChevronDown size={20} color="#64748b" />}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div style={{ marginTop: '1.25rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
                    {rx.diagnosis && (
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                        <span style={{ fontWeight: 700, color: '#475569' }}>Provisional Diagnosis: </span>
                        <span style={{ color: '#0284c7', fontWeight: 600 }}>{rx.diagnosis}</span>
                      </div>
                    )}

                    {/* Medications Table */}
                    <div style={{ marginBottom: '1.25rem' }}>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem' }}>
                        Medication Schedule
                      </h4>
                      <div className="table-responsive">
                        <table className="table" style={{ fontSize: '0.84rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f8fafc' }}>
                              <th>Medicine</th>
                              <th>Strength &amp; Dose</th>
                              <th>Timing (M-A-E-N)</th>
                              <th>Food Relation</th>
                              <th>Duration</th>
                              <th>Instructions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rx.items?.map((item, idx) => (
                              <tr key={idx}>
                                <td style={{ fontWeight: 700 }}>{item.name || item.medicine_name}</td>
                                <td>{[item.strength, item.dose].filter(Boolean).join(' • ') || item.dosage || '-'}</td>
                                <td>
                                  <span style={{
                                    backgroundColor: '#e0f2fe',
                                    color: '#0284c7',
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                    fontWeight: 800,
                                    fontSize: '0.8rem',
                                  }}>
                                    {item.frequency}
                                  </span>
                                  {item.timing && (
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                                      {[
                                        item.timing.morning && 'Morning',
                                        item.timing.afternoon && 'Afternoon',
                                        item.timing.evening && 'Evening',
                                        item.timing.night && 'Night',
                                      ]
                                        .filter(Boolean)
                                        .join(' • ')}
                                    </div>
                                  )}
                                </td>
                                <td style={{ textTransform: 'capitalize' }}>{item.food_relation || '-'}</td>
                                <td>{item.duration_days || item.days} days</td>
                                <td>{item.instructions || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Advice & Follow-up */}
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
                      <div style={{ backgroundColor: '#f1f5f9', padding: '0.85rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.25rem' }}>
                          Doctor's Advice & Lifestyle Guidance
                        </div>
                        <div style={{ fontSize: '0.9rem' }}>{rx.advice || 'Follow medication schedule as prescribed.'}</div>
                      </div>

                      <div style={{ backgroundColor: '#eff6ff', padding: '0.85rem', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#1e40af', marginBottom: '0.25rem' }}>
                          Follow-up Schedule
                        </div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1d4ed8' }}>
                          {rx.follow_up_date ? `Next visit: ${rx.follow_up_date}` : 'As needed / follow-up SOS'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          <Pill size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
          <h3>No Prescriptions on File</h3>
          <p>Any digital prescription issued during your doctor consultations will automatically appear here.</p>
        </div>
      )}
    </div>
  );
};

export default MyPrescriptions;

