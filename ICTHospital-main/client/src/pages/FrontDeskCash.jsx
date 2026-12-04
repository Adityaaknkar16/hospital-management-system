import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import ModalDialog from '../components/ModalDialog';
import { Lock, BookOpen, CheckCircle, Download, Printer } from 'lucide-react';

const FrontDeskCash = () => {
  const [activeTab, setActiveTab] = useState('close');

  // Sale Close state
  const [closeData, setCloseData] = useState(null);
  const [targetUserId, setTargetUserId] = useState('');
  const [closeForm, setCloseForm] = useState({ shift: 'Morning', counted_cash: '', notes: '' });
  const [slipData, setSlipData] = useState(null);

  // Day Book state
  const today = new Date().toISOString().split('T')[0];
  const [dayFilters, setDayFilters] = useState({ from: today, to: today, kind: '', user_id: '' });
  const [dayBook, setDayBook] = useState(null);

  // Final Settlement state
  const [settlementData, setSettlementData] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [settleForm, setSettleForm] = useState({
    amount: '',
    payment_mode: 'Cash',
    reference: '',
    write_off: '',
    write_off_reason: '',
  });

  const fetchCashClose = async (uid = targetUserId) => {
    try {
      const q = uid ? `?user_id=${uid}` : '';
      const res = await api.get(`/cash/close${q}`);
      setCloseData(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDayBook = async () => {
    try {
      const q = new URLSearchParams(Object.entries(dayFilters).filter(([, v]) => v));
      const res = await api.get(`/cash/day-book?${q.toString()}`);
      setDayBook(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSettlement = async (pid = selectedPatientId) => {
    try {
      const q = pid ? `?patient=${pid}` : '';
      const res = await api.get(`/cash/settlement${q}`);
      setSettlementData(res.data.data);
      if (res.data.data?.summary) {
        setSettleForm((prev) => ({ ...prev, amount: String(res.data.data.summary.receivable || '') }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (activeTab === 'close') fetchCashClose();
    if (activeTab === 'daybook') fetchDayBook();
    if (activeTab === 'settlement') fetchSettlement();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'close') fetchCashClose(targetUserId);
  }, [targetUserId]);

  useEffect(() => {
    if (activeTab === 'daybook') fetchDayBook();
  }, [dayFilters]);

  useEffect(() => {
    if (activeTab === 'settlement') fetchSettlement(selectedPatientId);
  }, [selectedPatientId]);

  const handleCloseShift = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/cash/close', {
        ...closeForm,
        user_id: targetUserId || undefined,
      });
      alert(res.data.message);
      setCloseForm({ shift: 'Morning', counted_cash: '', notes: '' });
      fetchCashClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Error closing shift');
    }
  };

  const viewSlip = async (id) => {
    try {
      const res = await api.get(`/cash/close/${id}`);
      setSlipData(res.data.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to load shift close slip');
    }
  };

  const exportDayBookCsv = () => {
    if (!dayBook?.lines) return;
    const header = 'Date,Invoice,Patient,Patient Type,Group,Service,Department,Gross,Discount,Net,Doctor Share,Hospital Share\n';
    const rows = dayBook.lines.map((l) =>
      [l.date, l.invoice, l.patient, l.type, l.bucket, l.service, l.department, l.gross, l.discount, l.net, l.doctor, l.hospital]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([header + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `day-book-${dayFilters.from}-to-${dayFilters.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSettle = async (e) => {
    e.preventDefault();
    if (!selectedPatientId) return;
    try {
      const res = await api.post(`/cash/settlement/${selectedPatientId}`, settleForm);
      alert(res.data.message);
      setSettleForm({ amount: '', payment_mode: 'Cash', reference: '', write_off: '', write_off_reason: '' });
      fetchSettlement(selectedPatientId);
    } catch (err) {
      alert(err.response?.data?.message || 'Settlement failed');
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Front Desk Cash &amp; Settlement</h1>
          <p className="page-subtitle">End-of-shift sale close, Private/Panel/Charity day book, and discharge final settlement</p>
        </div>
      </div>

      <div className="tab-bar no-print">
        <button type="button" className={`tab-btn ${activeTab === 'close' ? 'active' : ''}`} onClick={() => setActiveTab('close')}>
          <Lock size={15} /> Sale Close
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'daybook' ? 'active' : ''}`} onClick={() => setActiveTab('daybook')}>
          <BookOpen size={15} /> Day Book
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'settlement' ? 'active' : ''}`} onClick={() => setActiveTab('settlement')}>
          <CheckCircle size={15} /> Final Settlement
        </button>
      </div>

      {/* TAB 1: SALE CLOSE */}
      {activeTab === 'close' && closeData && (
        <div>
          {closeData.canViewAllUsers && (
            <div className="card" style={{ padding: '0.85rem' }}>
              <label className="form-label" htmlFor="cc-user">Cashier Scope</label>
              <select id="cc-user" className="form-control" style={{ maxWidth: '280px' }} value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
                <option value="">My Open Shift</option>
                {closeData.users.map((u) => (
                  <option key={u._id} value={u._id}>{u.firstname} {u.lastname} ({u.login})</option>
                ))}
              </select>
            </div>
          )}

          <div className="stat-grid">
            <div className="stat-card">
              <div>
                <div className="stat-label">Open Cash</div>
                <div className="stat-value">${closeData.totals.cash.toFixed(2)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-label">Card / Bank / Cheque / Other</div>
                <div className="stat-value">${(closeData.totals.card + closeData.totals.bank_transfer + closeData.totals.cheque + closeData.totals.other).toFixed(2)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-label">Total Open Collections ({closeData.totals.count})</div>
                <div className="stat-value" style={{ color: '#0284c7' }}>${closeData.totals.total.toFixed(2)}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '1rem' }}>Close Open Shift</h2>
            <form onSubmit={handleCloseShift}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="cc-shift">Shift</label>
                  <select id="cc-shift" className="form-control" value={closeForm.shift} onChange={(e) => setCloseForm({ ...closeForm, shift: e.target.value })}>
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="cc-counted">Counted Cash in Drawer ($)</label>
                  <input id="cc-counted" type="number" step="0.01" className="form-control" value={closeForm.counted_cash} onChange={(e) => setCloseForm({ ...closeForm, counted_cash: e.target.value })} placeholder={String(closeData.totals.cash)} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="cc-notes">Shift Notes</label>
                  <input id="cc-notes" className="form-control" value={closeForm.notes} onChange={(e) => setCloseForm({ ...closeForm, notes: e.target.value })} placeholder="Handover notes..." />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={closeData.payments.length === 0}>
                <Lock size={15} /> Close Shift ({closeData.payments.length} payment(s))
              </button>
            </form>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Closed Shift History</h2>
            <div className="table-responsive" tabIndex={0} role="region" aria-label="Cash Close History">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Date &amp; Shift</th>
                    <th scope="col">Cashier</th>
                    <th scope="col">Payments</th>
                    <th scope="col">System Cash</th>
                    <th scope="col">Counted</th>
                    <th scope="col">Variance</th>
                    <th scope="col">Total Closed</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Slip</th>
                  </tr>
                </thead>
                <tbody>
                  {closeData.history.map((h) => (
                    <tr key={h._id}>
                      <td>{h.date} • <strong>{h.shift}</strong></td>
                      <td>{h.cashier_name || h.closed_by}</td>
                      <td>{h.payments_count}</td>
                      <td>${Number(h.system_cash).toFixed(2)}</td>
                      <td>{h.counted_cash !== null ? `$${Number(h.counted_cash).toFixed(2)}` : '-'}</td>
                      <td style={{ color: h.difference < 0 ? '#dc2626' : '#16a34a', fontWeight: 600 }}>
                        {h.difference !== null ? `$${Number(h.difference).toFixed(2)}` : '-'}
                      </td>
                      <td><strong>${Number(h.total).toFixed(2)}</strong></td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => viewSlip(h._id)}>Slip</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DAY BOOK */}
      {activeTab === 'daybook' && (
        <div>
          <div className="card" style={{ padding: '0.875rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <label className="form-label" htmlFor="db-from">From</label>
                  <input id="db-from" type="date" className="form-control" value={dayFilters.from} onChange={(e) => setDayFilters({ ...dayFilters, from: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" htmlFor="db-to">To</label>
                  <input id="db-to" type="date" className="form-control" value={dayFilters.to} onChange={(e) => setDayFilters({ ...dayFilters, to: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" htmlFor="db-kind">Patient Bucket</label>
                  <select id="db-kind" className="form-control" value={dayFilters.kind} onChange={(e) => setDayFilters({ ...dayFilters, kind: e.target.value })}>
                    <option value="">All (Private / Panel / Charity)</option>
                    <option value="private">Private</option>
                    <option value="panel">Panel</option>
                    <option value="charity">Charity</option>
                  </select>
                </div>
              </div>
              <button type="button" className="btn btn-secondary" onClick={exportDayBookCsv}>
                <Download size={15} /> Export CSV
              </button>
            </div>
          </div>

          {dayBook && (
            <>
              <div className="stat-grid">
                <div className="stat-card"><div><div className="stat-label">Cash Collected</div><div className="stat-value">${dayBook.collections.cash.toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Card / Bank / Cheque</div><div className="stat-value">${(dayBook.collections.card + dayBook.collections.bank_transfer + dayBook.collections.cheque).toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Total Collections</div><div className="stat-value" style={{ color: '#16a34a' }}>${dayBook.collections.total.toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Write-Offs</div><div className="stat-value" style={{ color: '#d97706' }}>${dayBook.collections.write_off.toFixed(2)}</div></div></div>
              </div>

              <div className="card">
                <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Billed Lines &amp; Doctor vs Hospital Share ({dayBook.lines.length})</h2>
                <div className="table-responsive" tabIndex={0} role="region" aria-label="Day Book Lines">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">Invoice</th>
                        <th scope="col">Patient (Type)</th>
                        <th scope="col">Service</th>
                        <th scope="col">Dept</th>
                        <th scope="col">Net</th>
                        <th scope="col">Doctor Share</th>
                        <th scope="col">Hospital</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayBook.lines.map((l, idx) => (
                        <tr key={idx}>
                          <td><strong>{l.invoice}</strong><div style={{ fontSize: '0.72rem', color: '#64748b' }}>{l.date}</div></td>
                          <td>{l.patient} <span className="badge badge-secondary">{l.bucket}</span></td>
                          <td>{l.service}</td>
                          <td>{l.department}</td>
                          <td><strong>${l.net.toFixed(2)}</strong></td>
                          <td>${l.doctor.toFixed(2)}</td>
                          <td style={{ color: '#16a34a', fontWeight: 600 }}>${l.hospital.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: FINAL SETTLEMENT */}
      {activeTab === 'settlement' && settlementData && (
        <div>
          <div className="card" style={{ padding: '0.875rem' }}>
            <label className="form-label" htmlFor="fs-pat">Select Patient for Final Settlement</label>
            <select id="fs-pat" className="form-control" style={{ maxWidth: '380px' }} value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
              <option value="">-- Choose Patient --</option>
              {settlementData.patients.map((p) => (
                <option key={p._id} value={p._id}>{p.name} ({p.patient_id})</option>
              ))}
            </select>
          </div>

          {settlementData.patient && (
            <>
              <div className="stat-grid">
                <div className="stat-card"><div><div className="stat-label">Total Net Billed</div><div className="stat-value">${settlementData.summary.net.toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Paid to Date</div><div className="stat-value" style={{ color: '#16a34a' }}>${settlementData.summary.paid.toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Written Off</div><div className="stat-value">${settlementData.summary.writtenOff.toFixed(2)}</div></div></div>
                <div className="stat-card"><div><div className="stat-label">Receivable Balance</div><div className="stat-value" style={{ color: '#dc2626' }}>${settlementData.summary.receivable.toFixed(2)}</div></div></div>
              </div>

              <div className="card">
                <h2 className="card-title" style={{ marginBottom: '1rem' }}>Settle Open Invoices (Oldest First)</h2>
                <form onSubmit={handleSettle}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="fs-amt">Amount Received ($)</label>
                      <input id="fs-amt" type="number" step="0.01" min="0" className="form-control" value={settleForm.amount} onChange={(e) => setSettleForm({ ...settleForm, amount: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="fs-mode">Payment Mode</label>
                      <select id="fs-mode" className="form-control" value={settleForm.payment_mode} onChange={(e) => setSettleForm({ ...settleForm, payment_mode: e.target.value })}>
                        {(settlementData.modes || ['Cash', 'Bank transfer', 'Card', 'Cheque', 'Online']).map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="fs-ref">Reference / Receipt #</label>
                      <input id="fs-ref" className="form-control" value={settleForm.reference} onChange={(e) => setSettleForm({ ...settleForm, reference: e.target.value })} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="fs-wo">Optional Write-off Amount ($)</label>
                      <input id="fs-wo" type="number" step="0.01" min="0" className="form-control" value={settleForm.write_off} onChange={(e) => setSettleForm({ ...settleForm, write_off: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="fs-wor">Write-off Reason (required if write-off &gt; 0)</label>
                      <input id="fs-wor" className="form-control" value={settleForm.write_off_reason} onChange={(e) => setSettleForm({ ...settleForm, write_off_reason: e.target.value })} />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-success" disabled={settlementData.summary.receivable <= 0}>
                    <CheckCircle size={15} /> Record Final Settlement
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}

      {/* Shift Slip Dialog */}
      <ModalDialog open={Boolean(slipData)} onClose={() => setSlipData(null)} title={`Shift Close Slip — ${slipData?.close?.date || ''} (${slipData?.close?.shift || ''})`}>
        <div className="modal-body print-area">
          {slipData && (
            <div>
              <p style={{ marginBottom: '0.75rem' }}>
                Cashier: <strong>{slipData.close.cashier_name}</strong> • Closed By: <strong>{slipData.close.closed_by}</strong>
              </p>
              <p style={{ marginBottom: '1rem' }}>
                System Cash: <strong>${slipData.close.system_cash.toFixed(2)}</strong> | Counted Cash: <strong>{slipData.close.counted_cash !== null ? `$${slipData.close.counted_cash.toFixed(2)}` : '-'}</strong> | Total Closed: <strong>${slipData.close.total.toFixed(2)}</strong>
              </p>
              <table className="table">
                <thead><tr><th scope="col">Invoice</th><th scope="col">Patient</th><th scope="col">Mode</th><th scope="col">Amount</th></tr></thead>
                <tbody>
                  {slipData.payments.map((p, idx) => (
                    <tr key={idx}><td>{p.invoice_number}</td><td>{p.patient_name}</td><td>{p.payment_mode}</td><td>${Number(p.amount).toFixed(2)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-footer no-print">
          <button type="button" className="btn btn-secondary" onClick={() => setSlipData(null)}>Close</button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={14} /> Print Slip</button>
        </div>
      </ModalDialog>
    </div>
  );
};

export default FrontDeskCash;

