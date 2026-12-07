import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import ModalDialog from '../../components/ModalDialog';
import { openAuthenticatedReportFile } from '../../utils/blobFile';
import {
  FlaskConical,
  Lock,
  Unlock,
  CreditCard,
  Printer,
  ShieldCheck,
  CheckCircle,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const MyLabReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [payingOrder, setPayingOrder] = useState(null);
  const [paying, setPaying] = useState(false);
  const { socket } = useSocket();

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.get('/portal/my-lab-reports');
      setReports(res.data.data || []);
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
    fetchReports();
  }, []);

  // Real-time listeners
  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchReports();
    socket.on('lab:order_placed', refresh);
    socket.on('lab:status_changed', refresh);
    socket.on('lab:report_ready', refresh);
    return () => {
      socket.off('lab:order_placed', refresh);
      socket.off('lab:status_changed', refresh);
      socket.off('lab:report_ready', refresh);
    };
  }, [socket]);

  const handlePayOrder = async (order) => {
    setPayingOrder(order);
  };

  const executePayment = async () => {
    if (!payingOrder) return;
    setPaying(true);
    try {
      const res = await api.post(`/portal/my-lab-reports/${payingOrder._id}/pay`, {
        payment_method: 'mock_card',
      });
      alert(res.data.message || 'Payment authorized! Results are now unlocked.');
      setPayingOrder(null);
      fetchReports();
    } catch (err) {
      alert(err.response?.data?.message || 'Payment authorization failed');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Diagnostic Pathology & Lab Reports</h1>
          <p className="page-subtitle">Investigation orders, sample tracking, payment verification, and test findings</p>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          Loading lab investigation reports...
        </div>
      ) : reports.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {reports.map((order) => {
            const isExpanded = expandedId === order._id;
            return (
              <div key={order._id} className="card" style={{ padding: '1.25rem', border: isExpanded ? '2px solid #0284c7' : '1px solid #e2e8f0' }}>
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={() => setExpandedId(isExpanded ? null : order._id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{
                      backgroundColor: order.isUnlocked ? '#dcfce7' : '#fee2e2',
                      color: order.isUnlocked ? '#15803d' : '#b91c1c',
                      padding: '0.75rem',
                      borderRadius: '10px'
                    }}>
                      <FlaskConical size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span>Order #{order.order_number}</span>
                        {order.isUnlocked ? (
                          <span style={{ fontSize: '0.75rem', backgroundColor: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Unlock size={12} /> Results Unlocked
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', backgroundColor: '#fee2e2', color: '#dc2626', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Lock size={12} /> Payment Required
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '2px' }}>
                        <span>Date: {order.date}</span>
                        <span>Dr. {order.doctor_name || order.doctor?.name}</span>
                        <span>Room: {order.room_number || 'Lab Diagnostics - Room 108'}</span>
                        <span>Slot: {order.slot_time || '9:00 AM - 5:00 PM'}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {!order.isUnlocked && (
                      <button
                        className="btn btn-primary btn-sm no-print"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePayOrder(order);
                        }}
                      >
                        <CreditCard size={14} /> Pay ${order.total_amount || 0}
                      </button>
                    )}
                    {order.isUnlocked && (
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        {order.has_report_file && order.report_file_url && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm no-print"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAuthenticatedReportFile(
                                order.report_file_url,
                                order.report_file_name || `${order.order_number}-report`
                              ).catch((err) => alert(err.response?.data?.message || 'Unable to open report file'));
                            }}
                          >
                            Open Uploaded File
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm no-print"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.print();
                          }}
                        >
                          <Printer size={14} /> Print Report
                        </button>
                      </div>
                    )}
                    {isExpanded ? <ChevronUp size={20} color="#64748b" /> : <ChevronDown size={20} color="#64748b" />}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div style={{ marginTop: '1.25rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
                    
                    {/* Status & Sample Tracking Banner */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Sample Tracking</div>
                        <div style={{ fontWeight: 700, textTransform: 'capitalize', color: '#0284c7' }}>
                          {order.sample_status?.replace('_', ' ') || 'Ordered'}
                        </div>
                      </div>
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Lab Location & Hours</div>
                        <div style={{ fontWeight: 600 }}>{order.room_number} ({order.slot_time})</div>
                      </div>
                      <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Payment Status</div>
                        <div style={{ fontWeight: 700, color: order.payment_status === 'paid' ? '#16a34a' : '#dc2626' }}>
                          {order.payment_status?.toUpperCase() || 'UNPAID'} (${order.total_amount || 0})
                        </div>
                      </div>
                    </div>

                    {/* Emergency override note if applicable */}
                    {order.isOverridden && (
                      <div style={{ backgroundColor: '#fff7ed', border: '1px solid #ffedd5', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', color: '#9a3412', fontSize: '0.85rem' }}>
                        <strong>Emergency Clinical Override Active:</strong> Diagnostic findings unlocked by attending physician ({order.override_reason}).
                      </div>
                    )}

                    {/* Tests findings */}
                    <div style={{ marginBottom: '1.25rem' }}>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem' }}>
                        Pathology Investigation Findings
                      </h4>
                      <div className="table-responsive">
                        <table className="table" style={{ fontSize: '0.85rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f8fafc' }}>
                              <th>Investigation Test</th>
                              <th>Category</th>
                              <th>Result Value</th>
                              <th>Standard Reference Range</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.tests?.map((test, idx) => (
                              <tr key={idx}>
                                <td style={{ fontWeight: 700 }}>{test.test_name}</td>
                                <td>{test.category || 'General'}</td>
                                <td>
                                  {order.isUnlocked ? (
                                    <span style={{ fontWeight: 700, color: test.result ? '#16a34a' : '#d97706' }}>
                                      {test.result ? `${test.result} ${test.unit || ''}` : 'Pending processing'}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#dc2626', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                      <Lock size={12} /> Locked (Pay to View)
                                    </span>
                                  )}
                                </td>
                                <td>{order.isUnlocked ? (test.reference_range || 'Normal') : '***'}</td>
                                <td>
                                  <span className={`badge ${test.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                                    {test.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Summary Impression */}
                    <div style={{ backgroundColor: '#f1f5f9', padding: '0.85rem', borderRadius: '8px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.25rem' }}>
                        Pathologist Summary & Conclusion
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#1e293b' }}>
                        {order.report_summary || 'Analysis in progress. Complete results will be released upon lab sign-off.'}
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
          <FlaskConical size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
          <h3>No Laboratory Tests Ordered</h3>
          <p>When a doctor orders laboratory investigations or pathology tests, they will appear here with real-time tracking.</p>
        </div>
      )}

      {/* Lab Payment Dialog */}
      <ModalDialog
        open={Boolean(payingOrder)}
        onClose={() => setPayingOrder(null)}
        title="Unlock Laboratory Report"
      >
        {payingOrder && (
          <>
            <div className="modal-body">
              <div style={{ backgroundColor: '#eff6ff', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.85rem', color: '#1e40af' }}>Laboratory Order Ref:</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e3a8a' }}>{payingOrder.order_number}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0284c7', marginTop: '0.5rem' }}>
                  Total Fee: ${payingOrder.total_amount || 0}.00
                </div>
              </div>

              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                Complete payment to immediately unlock diagnostic pathology findings and uploaded lab reports.
              </p>

              <div style={{ border: '1px solid #cbd5e1', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Payment Method</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>
                  <CreditCard size={18} color="#0284c7" />
                  <span>Instant Online Payment</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setPayingOrder(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={executePayment} disabled={paying}>
                {paying ? 'Authorizing Payment...' : `Confirm & Pay $${payingOrder.total_amount || 0}`}
              </button>
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
};

export default MyLabReports;

