import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { popupApiError, notifyWarning } from '../utils/actionPopup';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import ModalDialog from '../components/ModalDialog';
import {
  ShoppingBag,
  Plus,
  AlertTriangle,
  Search,
  RefreshCw,
  BedDouble,
  ClipboardList,
  Bell,
} from 'lucide-react';

const Pharmacy = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [medicines, setMedicines] = useState([]);
  const [alerts, setAlerts] = useState(null);
  const [incomingRx, setIncomingRx] = useState([]);
  const [liveBanner, setLiveBanner] = useState('');
  const [adjustments, setAdjustments] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [inpatientIssues, setInpatientIssues] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('inventory');
  const [loading, setLoading] = useState(true);

  // Add Medicine Dialog
  const [showMedModal, setShowMedModal] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    category: '',
    price: 0,
    s_price: 0,
    quantity: 100,
    reorder_level: 15,
    batch_number: '',
    generic: '',
    company: '',
    e_date: '2028-12-31',
  });

  // Return / Stock Correction Dialog
  const [adjustMed, setAdjustMed] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    type: 'return',
    quantity: 1,
    new_quantity: '',
    reason: '',
    patient_id: '',
  });
  const [adjusting, setAdjusting] = useState(false);

  // Rx Lookup State
  const [rxQuery, setRxQuery] = useState('');
  const [rxResults, setRxResults] = useState([]);
  const [searchingRx, setSearchingRx] = useState(false);
  const [linkedPrescription, setLinkedPrescription] = useState(null);

  // POS Dispensing Terminal State
  const [posPatient, setPosPatient] = useState('');
  const [posItems, setPosItems] = useState([]);
  const [posDiscount, setPosDiscount] = useState(0);
  const [posVat, setPosVat] = useState(0);
  const [posReceived, setPosReceived] = useState(0);
  const [posMode, setPosMode] = useState('Cash');

  // Inpatient Ward Issue State
  const [issueAdmissionId, setIssueAdmissionId] = useState('');
  const [issueNotes, setIssueNotes] = useState('');
  const [issueItems, setIssueItems] = useState([]);
  const [issuingWard, setIssuingWard] = useState(false);

  const fetchPharmacyData = useCallback(async () => {
    try {
      setLoading(true);
      const [medRes, alertRes, pRes, adjRes, admRes, issRes, pendingRxRes] = await Promise.all([
        api.get(`/medicines?q=${encodeURIComponent(search)}`),
        api.get('/medicines/alerts', { skipErrorToast: true }).catch(() => null),
        api.get('/patients?limit=100', { skipErrorToast: true }).catch(() => null),
        api.get('/medicines/adjustments', { skipErrorToast: true }).catch(() => null),
        api.get('/beds/admissions?status=admitted', { skipErrorToast: true }).catch(() => null),
        api.get('/pharmacy/issues', { skipErrorToast: true }).catch(() => null),
        api.get('/pharmacy/prescription-lookup?dispense_status=pending', { skipErrorToast: true }).catch(() => null),
      ]);
      setMedicines(medRes.data.data || []);
      if (alertRes?.data?.success) setAlerts(alertRes.data);
      if (pRes?.data?.data) setPatients(pRes.data.data);
      if (adjRes?.data?.data) setAdjustments(adjRes.data.data);
      if (admRes?.data?.data) setAdmissions(admRes.data.data);
      if (issRes?.data?.data) setInpatientIssues(issRes.data.data);
      if (pendingRxRes?.data?.success) setIncomingRx(pendingRxRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchPharmacyData();
  }, [fetchPharmacyData]);

  useEffect(() => {
    if (!socket) return;
    const onNewRx = (data) => {
      setLiveBanner(
        `New Pharmacy referral ${data?.rx_number || ''} for ${data?.patient_name || 'patient'} from ${data?.doctor_name || 'Doctor'}`
      );
      fetchPharmacyData();
    };
    const onRefresh = () => fetchPharmacyData();
    socket.on('prescription:new', onNewRx);
    socket.on('prescription:dispensed', onRefresh);
    socket.on('pharmacy:low_stock', onRefresh);
    socket.on('pharmacy:inpatient_issued', onRefresh);
    socket.on('referral:received', (d) => {
      if (d?.department === 'pharmacy') onNewRx(d);
    });
    return () => {
      socket.off('prescription:new', onNewRx);
      socket.off('prescription:dispensed', onRefresh);
      socket.off('pharmacy:low_stock', onRefresh);
      socket.off('pharmacy:inpatient_issued', onRefresh);
      socket.off('referral:received');
    };
  }, [socket, fetchPharmacyData]);

  const handleAddMedSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/medicines', medForm);
      setShowMedModal(false);
      setMedForm({
        name: '',
        category: '',
        price: 0,
        s_price: 0,
        quantity: 100,
        reorder_level: 15,
        batch_number: '',
        generic: '',
        company: '',
        e_date: '2028-12-31',
      });
      fetchPharmacyData();
    } catch (err) {
      popupApiError(err, 'Error adding medicine');
    }
  };

  const openAdjustDialog = (med) => {
    setAdjustMed(med);
    setAdjustForm({
      type: 'return',
      quantity: 1,
      new_quantity: String(med.quantity),
      reason: '',
      patient_id: '',
    });
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustMed) return;
    setAdjusting(true);
    try {
      const payload = {
        type: adjustForm.type,
        reason: adjustForm.reason,
        patient_id: adjustForm.patient_id || null,
      };
      if (adjustForm.type === 'correction') {
        payload.new_quantity = Number(adjustForm.new_quantity);
      } else {
        payload.quantity = Number(adjustForm.quantity);
      }
      await api.post(`/medicines/${adjustMed._id}/adjust`, payload);
      setAdjustMed(null);
      fetchPharmacyData();
    } catch (err) {
      popupApiError(err, 'Error applying stock adjustment');
    } finally {
      setAdjusting(false);
    }
  };

  const handleRxLookup = async (e) => {
    if (e) e.preventDefault();
    setSearchingRx(true);
    try {
      const res = await api.get(`/pharmacy/prescription-lookup?q=${encodeURIComponent(rxQuery.trim())}`);
      setRxResults(res.data.data || []);
    } catch (err) {
      popupApiError(err, 'Failed to search prescriptions');
    } finally {
      setSearchingRx(false);
    }
  };

  const loadRxIntoPos = (rx) => {
    const mapped = [];
    for (const item of rx.items || []) {
      const med = medicines.find(
        (m) => m._id === item.medicine || m.name.toLowerCase() === String(item.medicine_name || item.name || '').toLowerCase()
      );
      if (med && med.quantity > 0) {
        mapped.push({
          medicine: med._id,
          medicine_name: med.name,
          unit_price: med.s_price,
          quantity: Math.min(med.quantity, Math.max(1, Number(item.duration_days || item.days) || 1)),
          max_qty: med.quantity,
        });
      }
    }
    setPosPatient(rx.patient?._id || rx.patient || '');
    setLinkedPrescription(rx);
    setPosItems(mapped);
    setActiveTab('pos');
  };

  const loadRxIntoInpatientIssue = (rx) => {
    const mapped = [];
    for (const item of rx.items || []) {
      const med = medicines.find(
        (m) => m._id === item.medicine || m.name.toLowerCase() === String(item.medicine_name || item.name || '').toLowerCase()
      );
      if (med && med.quantity > 0) {
        mapped.push({
          medicine: med._id,
          medicine_name: med.name,
          strength: item.strength || '',
          dose: item.dose || '',
          quantity_issued: 1,
          max_qty: med.quantity,
        });
      }
    }
    setLinkedPrescription(rx);
    setIssueItems(mapped);
    const matchingAdm = admissions.find(
      (a) => String(a.patient?._id || a.patient) === String(rx.patient?._id || rx.patient)
    );
    if (matchingAdm) setIssueAdmissionId(matchingAdm._id);
    setActiveTab('inpatient');
  };

  // POS Cart management
  const addToCart = (med) => {
    const existing = posItems.find((i) => i.medicine === med._id);
    if (existing) {
      if (existing.quantity + 1 > med.quantity) {
        notifyWarning(`Cannot exceed available inventory (${med.quantity})`);
        return;
      }
      setPosItems(posItems.map((i) => (i.medicine === med._id ? { ...i, quantity: i.quantity + 1 } : i)));
    } else {
      if (med.quantity < 1) {
        notifyWarning('Item is completely out of stock');
        return;
      }
      setPosItems([
        ...posItems,
        {
          medicine: med._id,
          medicine_name: med.name,
          unit_price: med.s_price,
          quantity: 1,
          max_qty: med.quantity,
        },
      ]);
    }
  };

  const updateCartQty = (medId, qty) => {
    const item = posItems.find((i) => i.medicine === medId);
    if (!item) return;
    if (qty > item.max_qty) {
      notifyWarning(`Max available stock is ${item.max_qty}`);
      return;
    }
    if (qty <= 0) {
      setPosItems(posItems.filter((i) => i.medicine !== medId));
    } else {
      setPosItems(posItems.map((i) => (i.medicine === medId ? { ...i, quantity: qty } : i)));
    }
  };

  const cartSubtotal = posItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const cartGross = Math.max(0, cartSubtotal - posDiscount + posVat);
  const cartChange = Math.max(0, posReceived - cartGross);

  const handleDispenseSubmit = async (e) => {
    e.preventDefault();
    if (!posItems.length) {
      notifyWarning('Cart is empty. Add drugs to dispense.');
      return;
    }
    try {
      await api.post('/pharmacy', {
        patient: posPatient || null,
        prescription_id: linkedPrescription?._id || null,
        items: posItems,
        discount: posDiscount,
        vat: posVat,
        amount_received: posReceived || cartGross,
        payment_mode: posMode,
      });

      setPosItems([]);
      setLinkedPrescription(null);
      setPosReceived(0);
      setPosDiscount(0);
      fetchPharmacyData();
      setActiveTab('inventory');
    } catch (err) {
      popupApiError(err, 'Error processing sale');
    }
  };

  const addMedToIssue = (med) => {
    const existing = issueItems.find((i) => i.medicine === med._id);
    if (existing) {
      if (existing.quantity_issued + 1 > med.quantity) return;
      setIssueItems(
        issueItems.map((i) => (i.medicine === med._id ? { ...i, quantity_issued: i.quantity_issued + 1 } : i))
      );
    } else if (med.quantity > 0) {
      setIssueItems([
        ...issueItems,
        {
          medicine: med._id,
          medicine_name: med.name,
          strength: '',
          dose: '',
          quantity_issued: 1,
          max_qty: med.quantity,
        },
      ]);
    }
  };

  const handleIssueToWardSubmit = async (e) => {
    e.preventDefault();
    if (!issueAdmissionId) {
      notifyWarning('Select an active admission.');
      return;
    }
    if (!issueItems.length) {
      notifyWarning('Add at least one medicine to issue.');
      return;
    }
    setIssuingWard(true);
    try {
      await api.post('/pharmacy/issues', {
        admission_id: issueAdmissionId,
        prescription_id: linkedPrescription?._id || null,
        items: issueItems,
        notes: issueNotes,
      });
      setIssueItems([]);
      setIssueNotes('');
      setLinkedPrescription(null);
      fetchPharmacyData();
    } catch (err) {
      popupApiError(err, 'Error issuing ward medication');
    } finally {
      setIssuingWard(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const nearExpiryCutoffStr = new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pharmacy Management &amp; Dispensing</h1>
          <p className="page-subtitle">Reorder alerts, audited returns/corrections, Rx lookup &amp; inpatient ward issues</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('rx_lookup')}>
            <Search size={16} />
            <span>Rx Lookup</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('pos')}>
            <ShoppingBag size={16} />
            <span>Open POS Terminal</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setShowMedModal(true)}>
            <Plus size={16} />
            <span>Add Medicine</span>
          </button>
        </div>
      </div>

      {/* Live Referral Banner & Incoming Doctor Referrals Queue */}
      {liveBanner && (
        <div role="status" className="card" style={{ border: '1px solid #38bdf8', backgroundColor: '#f0f9ff', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0369a1', fontWeight: 600 }}>
            <Bell size={16} />
            <span>{liveBanner}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLiveBanner('')}>Dismiss</button>
        </div>
      )}

      {incomingRx.length > 0 && (
        <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ClipboardList size={18} color="#16a34a" />
              <span>Incoming Doctor Pharmacy Referrals ({incomingRx.length} Pending)</span>
            </h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={fetchPharmacyData}>
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.75rem' }}>
            {incomingRx.slice(0, 6).map((rx) => {
              const isMine = String(rx.assigned_to?._id || rx.assigned_to || '') === String(user?._id || '');
              return (
                <div
                  key={rx._id}
                  style={{
                    padding: '0.75rem 0.9rem',
                    borderRadius: '8px',
                    border: `1px solid ${isMine ? '#16a34a' : '#e2e8f0'}`,
                    backgroundColor: isMine ? '#f0fdf4' : '#ffffff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <strong style={{ color: '#0284c7' }}>{rx.rx_number || rx._id.slice(-6)}</strong>
                    {isMine ? (
                      <span className="badge badge-success">Assigned to You</span>
                    ) : rx.assigned_to_name ? (
                      <span className="badge badge-info">To: {rx.assigned_to_name}</span>
                    ) : (
                      <span className="badge badge-warning">Open Queue</span>
                    )}
                  </div>
                  <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                    {rx.patient?.name || rx.patient_name} <span style={{ color: '#64748b', fontSize: '0.78rem' }}>({rx.patient?.patient_id || ''})</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.15rem' }}>
                    Referred by: {rx.doctor?.name || rx.doctor_name}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#334155', margin: '0.35rem 0 0.55rem' }}>
                    {(rx.items || []).slice(0, 3).map((it) => it.medicine_name || it.name).join(', ')}
                    {(rx.items || []).length > 3 ? ` +${rx.items.length - 3} more` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => loadRxIntoPos(rx)}>
                      Dispense in POS
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadRxIntoInpatientIssue(rx)}>
                      Issue to Ward
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Low-stock & Near-Expiry Alert Strip */}
      {alerts && alerts.counts?.totalAlerts > 0 && (
        <div className="card" style={{ border: '1px solid #fed7aa', backgroundColor: '#fffbeb', padding: '0.9rem 1.15rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <AlertTriangle size={18} color="#d97706" />
              <strong style={{ color: '#92400e' }}>Inventory Alerts:</strong>
              <span className="badge badge-danger">Low Stock: {alerts.counts.lowStock}</span>
              <span className="badge badge-danger">Out of Stock: {alerts.counts.outOfStock}</span>
              <span className="badge badge-warning">Near Expiry ({alerts.expiryWindowDays}d): {alerts.counts.nearExpiry}</span>
              <span className="badge badge-secondary">Expired: {alerts.counts.expired}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={fetchPharmacyData}>
              <RefreshCw size={13} />
              <span>Refresh Alerts</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tab-bar" role="tablist">
        {[
          { id: 'inventory', label: 'Drug Inventory & Reorder Levels' },
          { id: 'rx_lookup', label: 'Rx Lookup (Patient / Rx ID)' },
          { id: 'pos', label: 'POS Dispensing' },
          { id: 'inpatient', label: 'Inpatient Issues (vs MAR) & Audit Log' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => {
              setActiveTab(tab.id);
              if (tab.id === 'rx_lookup' && rxResults.length === 0) {
                handleRxLookup();
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Inventory */}
      {activeTab === 'inventory' && (
        <div className="card">
          <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search medicine catalogue by name, generic, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Drug Name</th>
                  <th>Category</th>
                  <th>Generic / Co.</th>
                  <th>Price ($)</th>
                  <th>Stock / Reorder Level</th>
                  <th>Expiry Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      Loading inventory...
                    </td>
                  </tr>
                ) : medicines.length > 0 ? (
                  medicines.map((m) => {
                    const reorderLvl = m.reorder_level ?? 10;
                    const isLowStock = m.quantity <= reorderLvl;
                    const isExpired = Boolean(m.e_date && m.e_date < todayStr);
                    const isNearExpiry = Boolean(m.e_date && !isExpired && m.e_date <= nearExpiryCutoffStr);
                    return (
                      <tr key={m._id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.name}</div>
                          {m.batch_number && <div style={{ fontSize: '0.73rem', color: '#64748b' }}>Batch: {m.batch_number}</div>}
                        </td>
                        <td>{m.category}</td>
                        <td style={{ color: '#64748b', fontSize: '0.84rem' }}>
                          {m.generic || '-'} {m.company ? `(${m.company})` : ''}
                        </td>
                        <td style={{ fontWeight: 600 }}>${m.s_price}</td>
                        <td>
                          <span className={`badge ${m.quantity <= 0 ? 'badge-danger' : isLowStock ? 'badge-warning' : 'badge-success'}`}>
                            {m.quantity} / Reorder {reorderLvl}
                          </span>
                        </td>
                        <td>
                          <div>{m.e_date || '-'}</div>
                          {isExpired && <span className="badge badge-danger">Expired</span>}
                          {isNearExpiry && <span className="badge badge-warning">Near Expiry</span>}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAdjustDialog(m)}>
                              Return / Adjust
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={m.quantity < 1}
                              onClick={() => {
                                addToCart(m);
                                setActiveTab('pos');
                              }}
                            >
                              <ShoppingBag size={14} />
                              <span>Dispense</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No medicines found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Rx Lookup */}
      {activeTab === 'rx_lookup' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Lookup Prescriptions by Patient ID or Prescription ID</h2>
          </div>
          <form onSubmit={handleRxLookup} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-control"
              style={{ flex: 1, minWidth: '240px' }}
              placeholder="Enter Patient ID (e.g. P1001), Prescription ID (e.g. RX-1001), or Patient Name..."
              value={rxQuery}
              onChange={(e) => setRxQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={searchingRx}>
              <Search size={15} />
              <span>{searchingRx ? 'Searching...' : 'Search Rx'}</span>
            </button>
          </form>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Rx ID &amp; Date</th>
                  <th>Patient (MRN)</th>
                  <th>Doctor</th>
                  <th>Structured Medicines</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Dispense / Issue</th>
                </tr>
              </thead>
              <tbody>
                {rxResults.length > 0 ? (
                  rxResults.map((rx) => (
                    <tr key={rx._id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0284c7' }}>{rx.rx_number || rx._id.slice(-6)}</div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{rx.date}</div>
                        {rx.assigned_to_name && (
                          <span className="badge badge-info" style={{ fontSize: '0.68rem', marginTop: '2px' }}>
                            {String(rx.assigned_to?._id || rx.assigned_to) === String(user?._id) ? 'Assigned to You' : rx.assigned_to_name}
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{rx.patient?.name || rx.patient_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{rx.patient?.patient_id}</div>
                      </td>
                      <td>{rx.doctor?.name || rx.doctor_name}</td>
                      <td>
                        {(rx.items || []).map((item, idx) => (
                          <div key={idx} style={{ fontSize: '0.82rem' }}>
                            • <strong>{item.name || item.medicine_name}</strong> ({[item.strength, item.dose].filter(Boolean).join(' ') || item.dosage}, {item.frequency}, {item.food_relation || '-'}, {item.duration_days || item.days}d)
                          </div>
                        ))}
                      </td>
                      <td>
                        <span className={`badge ${rx.dispense_status === 'dispensed' ? 'badge-success' : 'badge-warning'}`}>
                          {rx.dispense_status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => loadRxIntoPos(rx)}>
                            Load to POS
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadRxIntoInpatientIssue(rx)}>
                            Issue to Ward
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '1.75rem' }}>
                      Enter a Patient ID or Prescription ID to look up pending prescriptions.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: POS Dispensing Terminal */}
      {activeTab === 'pos' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1.25rem' }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>Select Medication</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '550px', overflowY: 'auto' }}>
              {medicines.map((m) => (
                <div
                  key={m._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.75rem',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{m.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Price: <strong>${m.s_price}</strong> | In Stock: <strong>{m.quantity}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={m.quantity < 1}
                    onClick={() => addToCart(m)}
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>Dispensing Checkout</h3>
            {linkedPrescription && (
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '0.65rem', borderRadius: '6px', marginBottom: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
                <span>
                  Linked Prescription: <strong>{linkedPrescription.rx_number || linkedPrescription._id}</strong>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLinkedPrescription(null)}>
                  Unlink
                </button>
              </div>
            )}
            <form onSubmit={handleDispenseSubmit}>
              <div className="form-group">
                <label className="form-label">Patient (Optional / Walk-in)</label>
                <select className="form-control" value={posPatient} onChange={(e) => setPosPatient(e.target.value)}>
                  <option value="">Walk-in Retail Customer</option>
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.patient_id})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ margin: '1rem 0' }}>
                <table className="table" style={{ border: '1px solid #e2e8f0' }}>
                  <thead>
                    <tr>
                      <th>Drug</th>
                      <th>Price</th>
                      <th style={{ width: '100px' }}>Qty</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {posItems.length > 0 ? (
                      posItems.map((item) => (
                        <tr key={item.medicine}>
                          <td style={{ fontWeight: 600 }}>{item.medicine_name}</td>
                          <td>${item.unit_price}</td>
                          <td>
                            <input
                              type="number"
                              className="form-control"
                              style={{ padding: '0.2rem 0.4rem', width: '70px' }}
                              min={1}
                              max={item.max_qty}
                              value={item.quantity}
                              onChange={(e) => updateCartQty(item.medicine, Number(e.target.value))}
                            />
                          </td>
                          <td style={{ fontWeight: 600 }}>${item.unit_price * item.quantity}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '1.5rem' }}>
                          Cart is empty. Select medicines from the list.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <span>Subtotal:</span>
                  <strong>${cartSubtotal}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <span>Discount:</span>
                  <input
                    type="number"
                    style={{ width: '80px', padding: '0.2rem 0.4rem', textAlign: 'right' }}
                    value={posDiscount}
                    onChange={(e) => setPosDiscount(Number(e.target.value))}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem', fontSize: '1.1rem' }}>
                  <strong>Gross Payable:</strong>
                  <strong style={{ color: '#0284c7' }}>${cartGross}</strong>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Payment Mode</label>
                  <select className="form-control" value={posMode} onChange={(e) => setPosMode(e.target.value)}>
                    <option value="Cash">Cash</option>
                    <option value="Card">Debit / Credit Card</option>
                    <option value="Online">Online Transfer</option>
                    <option value="Insurance">Insurance / Panel</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Amount Tendered ($)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={posReceived}
                    onChange={(e) => setPosReceived(Number(e.target.value))}
                  />
                </div>
              </div>

              {cartChange > 0 && (
                <div style={{ backgroundColor: '#dcfce7', color: '#16a34a', padding: '0.5rem 0.75rem', borderRadius: '6px', marginBottom: '1rem', fontWeight: 600 }}>
                  Change to return: ${cartChange}
                </div>
              )}

              <button type="submit" className="btn btn-success" style={{ width: '100%', padding: '0.75rem' }} disabled={!posItems.length}>
                Complete Dispense
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 4: Inpatient Ward Issues (Issued vs MAR) + Stock Adjustments Audit Log */}
      {activeTab === 'inpatient' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <BedDouble size={17} color="#0284c7" />
                  <span>Issue Medicine Against Admission</span>
                </h3>
              </div>
              <form onSubmit={handleIssueToWardSubmit}>
                <div className="form-group">
                  <label className="form-label">Active Admission ID *</label>
                  <select
                    className="form-control"
                    value={issueAdmissionId}
                    onChange={(e) => setIssueAdmissionId(e.target.value)}
                    required
                  >
                    <option value="">-- Select Admitted Patient --</option>
                    {admissions.map((adm) => (
                      <option key={adm._id} value={adm._id}>
                        {adm.admission_number || adm._id.slice(-6)} — {adm.patient?.name || adm.patient_name} (Bed {adm.bed_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Add Medicine from Stock</label>
                  <select
                    className="form-control"
                    defaultValue=""
                    onChange={(e) => {
                      const med = medicines.find((m) => m._id === e.target.value);
                      if (med) addMedToIssue(med);
                      e.target.value = '';
                    }}
                  >
                    <option value="">-- Add medicine to ward issue --</option>
                    {medicines
                      .filter((m) => m.quantity > 0)
                      .map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.name} (Avail: {m.quantity})
                        </option>
                      ))}
                  </select>
                </div>

                {issueItems.length > 0 && (
                  <div style={{ marginBottom: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.6rem' }}>
                    {issueItems.map((it, idx) => (
                      <div key={it.medicine} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                        <strong style={{ fontSize: '0.84rem', flex: 1 }}>{it.medicine_name}</strong>
                        <input
                          type="number"
                          min={1}
                          max={it.max_qty}
                          className="form-control"
                          style={{ width: '70px' }}
                          value={it.quantity_issued}
                          onChange={(e) => {
                            const updated = [...issueItems];
                            updated[idx].quantity_issued = Number(e.target.value);
                            setIssueItems(updated);
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setIssueItems(issueItems.filter((_, i) => i !== idx))}
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Ward Issue Notes</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Ward dose supply; nurse to record MAR administration"
                    value={issueNotes}
                    onChange={(e) => setIssueNotes(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={issuingWard || !issueItems.length}>
                  {issuingWard ? 'Issuing to Ward...' : 'Record Pharmacy Issue (Separate from MAR)'}
                </button>
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Issued to Inpatient Ward (Awaiting / Separate from Nurse MAR)</h3>
              </div>
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Issue #</th>
                      <th>Admission / Patient</th>
                      <th>Medicines Issued</th>
                      <th>Issued By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inpatientIssues.length > 0 ? (
                      inpatientIssues.map((iss) => (
                        <tr key={iss._id}>
                          <td style={{ fontWeight: 700, color: '#0284c7' }}>{iss.issue_number || iss._id.slice(-6)}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{iss.admission?.admission_number || iss.admission_number || '-'}</div>
                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                              {iss.patient?.name || iss.patient_name} (Bed {iss.admission?.bed_number || '-'})
                            </div>
                          </td>
                          <td>
                            {(iss.items || []).map((it, idx) => (
                              <div key={idx} style={{ fontSize: '0.82rem' }}>
                                • {it.medicine_name} &times; <strong>{it.quantity_issued}</strong>
                              </div>
                            ))}
                          </td>
                          <td style={{ fontSize: '0.8rem' }}>{iss.issued_by_name}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '1.5rem' }}>
                          No inpatient ward issues recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Returns & Stock Corrections Log */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <ClipboardList size={17} color="#0284c7" />
                <span>Audited Stock Returns &amp; Corrections</span>
              </h3>
            </div>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Type</th>
                    <th>Delta</th>
                    <th>Prev &rarr; New</th>
                    <th>Reason (Audited)</th>
                    <th>Adjusted By</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustments.length > 0 ? (
                    adjustments.map((adj) => (
                      <tr key={adj._id}>
                        <td style={{ fontWeight: 600 }}>{adj.medicine_name}</td>
                        <td>
                          <span className={`badge ${adj.type === 'return' ? 'badge-info' : 'badge-warning'}`}>
                            {adj.type}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: adj.quantity_delta >= 0 ? '#15803d' : '#dc2626' }}>
                          {adj.quantity_delta >= 0 ? `+${adj.quantity_delta}` : adj.quantity_delta}
                        </td>
                        <td>{adj.previous_quantity} &rarr; {adj.new_quantity}</td>
                        <td>{adj.reason}</td>
                        <td style={{ fontSize: '0.8rem', color: '#64748b' }}>{adj.adjusted_by_name}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '1.5rem' }}>
                        No stock returns or corrections logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Medicine Dialog */}
      <ModalDialog open={showMedModal} onClose={() => setShowMedModal(false)} title="Add Medicine to Inventory">
        <form onSubmit={handleAddMedSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Commercial Brand Name *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Augmentin 625mg"
                value={medForm.name}
                onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Antibiotics"
                  value={medForm.category}
                  onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Generic Formula</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Co-amoxiclav"
                  value={medForm.generic}
                  onChange={(e) => setMedForm({ ...medForm, generic: e.target.value })}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Selling Price ($) *</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  value={medForm.s_price}
                  onChange={(e) => setMedForm({ ...medForm, s_price: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Initial Stock Qty *</label>
                <input
                  type="number"
                  className="form-control"
                  value={medForm.quantity}
                  onChange={(e) => setMedForm({ ...medForm, quantity: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Reorder Level *</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={medForm.reorder_level}
                  onChange={(e) => setMedForm({ ...medForm, reorder_level: Number(e.target.value) })}
                  required
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Batch Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={medForm.batch_number}
                  onChange={(e) => setMedForm({ ...medForm, batch_number: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Manufacturer</label>
                <input
                  type="text"
                  className="form-control"
                  value={medForm.company}
                  onChange={(e) => setMedForm({ ...medForm, company: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Expiration Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={medForm.e_date}
                  onChange={(e) => setMedForm({ ...medForm, e_date: e.target.value })}
                />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowMedModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add to Catalogue
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Stock Return / Correction Dialog */}
      <ModalDialog
        open={Boolean(adjustMed)}
        onClose={() => setAdjustMed(null)}
        title={`Stock Return / Correction — ${adjustMed?.name || ''}`}
      >
        {adjustMed && (
          <form onSubmit={handleAdjustSubmit}>
            <div className="modal-body">
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.86rem' }}>
                Current Stock: <strong>{adjustMed.quantity}</strong> | Reorder Level: <strong>{adjustMed.reorder_level ?? 10}</strong>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Adjustment Type *</label>
                  <select
                    className="form-control"
                    value={adjustForm.type}
                    onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
                  >
                    <option value="return">Patient / Ward Return (+ stock)</option>
                    <option value="correction">Physical Stock Count Correction</option>
                    <option value="restock">Supplier Restock (+ stock)</option>
                  </select>
                </div>

                {adjustForm.type === 'correction' ? (
                  <div className="form-group">
                    <label className="form-label">Corrected Physical Quantity *</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      value={adjustForm.new_quantity}
                      onChange={(e) => setAdjustForm({ ...adjustForm, new_quantity: e.target.value })}
                      required
                    />
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">Quantity Returned / Added *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={adjustForm.quantity}
                      onChange={(e) => setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })}
                      required
                    />
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Patient (Optional, for returns)</label>
                <select
                  className="form-control"
                  value={adjustForm.patient_id}
                  onChange={(e) => setAdjustForm({ ...adjustForm, patient_id: e.target.value })}
                >
                  <option value="">-- Not tied to a patient --</option>
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.patient_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Mandatory Reason (Logged to AuditLog) *</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="e.g. Unused blister pack returned on discharge / physical count reconciliation"
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setAdjustMed(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={adjusting}>
                {adjusting ? 'Saving...' : 'Save Adjustment & Log Audit'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};

export default Pharmacy;
