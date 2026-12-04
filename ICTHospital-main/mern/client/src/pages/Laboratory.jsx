import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { FlaskConical, Plus, CheckCircle, Clock, Eye, Edit } from 'lucide-react';

const Laboratory = () => {
  const [orders, setOrders] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Order Modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    patient: '',
    doctor: '',
    selectedTests: [],
  });

  // Result Entry Modal
  const [showResultModal, setShowResultModal] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [testResults, setTestResults] = useState([]);
  const [reportSummary, setReportSummary] = useState('');

  const fetchLabData = async () => {
    try {
      setLoading(true);
      const [ordersRes, catRes, pRes, dRes] = await Promise.all([
        api.get('/lab'),
        api.get('/lab/catalogue'),
        api.get('/patients?limit=100'),
        api.get('/doctors'),
      ]);
      setOrders(ordersRes.data.data);
      setCatalogue(catRes.data.data);
      setPatients(pRes.data.data);
      setDoctors(dRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabData();
  }, []);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.selectedTests.length) {
      alert('Please select at least one laboratory investigation.');
      return;
    }

    const testsToSubmit = orderForm.selectedTests.map((catId) => {
      const cat = catalogue.find(c => c._id === catId);
      return {
        test_name: cat.category,
        category: cat.category,
        price: cat.price || 0,
        reference_range: cat.reference_range || '',
        status: 'pending',
      };
    });

    try {
      await api.post('/lab', {
        patient: orderForm.patient,
        doctor: orderForm.doctor,
        tests: testsToSubmit,
      });

      setShowOrderModal(false);
      setOrderForm({ patient: '', doctor: '', selectedTests: [] });
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error ordering test');
    }
  };

  const openResultModal = (order) => {
    setActiveOrder(order);
    setTestResults(order.tests.map(t => ({
      _id: t._id,
      test_name: t.test_name,
      result: t.result || '',
      reference_range: t.reference_range || '',
      status: t.status || 'completed',
    })));
    setReportSummary(order.report_summary || '');
    setShowResultModal(true);
  };

  const handleResultChange = (index, field, value) => {
    const updated = [...testResults];
    updated[index][field] = value;
    if (field === 'result' && value.trim()) {
      updated[index].status = 'completed';
    }
    setTestResults(updated);
  };

  const handleSaveResults = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/lab/${activeOrder._id}/results`, {
        tests: testResults,
        report_summary: reportSummary,
      });
      setShowResultModal(false);
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving lab results');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Diagnostic Laboratory & Pathology</h1>
          <p className="page-subtitle">Investigation orders, partial reporting, cultures and hematology worklists</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowOrderModal(true)}>
          <Plus size={16} />
          <span>New Lab Order</span>
        </button>
      </div>

      {/* Orders List */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Patient</th>
                <th>Prescribing Doctor</th>
                <th>Requested Tests</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading laboratory worklist...
                  </td>
                </tr>
              ) : orders.length > 0 ? (
                orders.map((o) => (
                  <tr key={o._id}>
                    <td>{o.date}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.patient?.name || o.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{o.patient?.patient_id}</div>
                    </td>
                    <td>{o.doctor?.name || o.doctor_name}</td>
                    <td>
                      {o.tests?.map((t, idx) => (
                        <div key={idx} style={{ fontSize: '0.85rem' }}>
                          • <strong>{t.test_name}:</strong>{' '}
                          {t.result ? (
                            <span style={{ color: '#16a34a', fontWeight: 600 }}>{t.result}</span>
                          ) : (
                            <span style={{ color: '#d97706' }}>Pending analysis</span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td>
                      <span className={`badge ${
                        o.status === 'completed' ? 'badge-success' :
                        o.status === 'part-reported' ? 'badge-warning' : 'badge-secondary'
                      }`}>
                        {o.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-primary btn-sm" onClick={() => openResultModal(o)}>
                        <Edit size={14} />
                        <span>Enter Results</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No laboratory requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Lab Order Modal */}
      {showOrderModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Create Diagnostic Lab Request</h3>
              <button
                type="button"
                onClick={() => setShowOrderModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCreateOrder}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Patient *</label>
                  <select
                    className="form-control"
                    value={orderForm.patient}
                    onChange={(e) => setOrderForm({ ...orderForm, patient: e.target.value })}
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
                  <label className="form-label">Requesting Doctor *</label>
                  <select
                    className="form-control"
                    value={orderForm.doctor}
                    onChange={(e) => setOrderForm({ ...orderForm, doctor: e.target.value })}
                    required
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
                  <label className="form-label">Select Tests to Order *</label>
                  <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #e2e8f0', padding: '0.75rem', borderRadius: '6px' }}>
                    {catalogue.map((cat) => {
                      const isSelected = orderForm.selectedTests.includes(cat._id);
                      return (
                        <label
                          key={cat._id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '0.35rem 0',
                            cursor: 'pointer',
                            fontSize: '0.875rem',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setOrderForm({ ...orderForm, selectedTests: [...orderForm.selectedTests, cat._id] });
                              } else {
                                setOrderForm({ ...orderForm, selectedTests: orderForm.selectedTests.filter(id => id !== cat._id) });
                              }
                            }}
                          />
                          <span><strong>{cat.category}</strong> - Ref: {cat.reference_range || 'N/A'} (${cat.price})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowOrderModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit Lab Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enter Lab Results Modal */}
      {showResultModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '700px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                Enter Pathology Results - {activeOrder?.patient?.name || activeOrder?.patient_name}
              </h3>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSaveResults}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                  Partial results can be saved if a culture or biopsy is still pending analysis.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
                  {testResults.map((t, index) => (
                    <div key={index} style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                        <strong>{t.test_name}</strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Reference: {t.reference_range || 'Normal'}</span>
                      </div>
                      <div className="form-row">
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Observed Measurement / Value</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. 14.2 g/dL or Negative"
                            value={t.result}
                            onChange={(e) => handleResultChange(index, 'result', e.target.value)}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Test Status</label>
                          <select
                            className="form-control"
                            value={t.status}
                            onChange={(e) => handleResultChange(index, 'status', e.target.value)}
                          >
                            <option value="pending">Pending</option>
                            <option value="in-progress">In-Progress / Incubating</option>
                            <option value="completed">Completed & Verified</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="form-group">
                  <label className="form-label">Pathologist Overall Summary / Impression</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    value={reportSummary}
                    onChange={(e) => setReportSummary(e.target.value)}
                    placeholder="General diagnostic summary..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowResultModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Results & Update Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Laboratory;

