import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError, notifyWarning } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Receipt, Plus, DollarSign, Printer, Eye, Trash2 } from 'lucide-react';

const Invoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [services, setServices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [priceMatrix, setPriceMatrix] = useState({});
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Create Invoice Modal
  const [showModal, setShowModal] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({
    patient: '',
    doctor: '',
    referring_doctor: '',
    care_setting: 'opd',
    items: [{ service: '', service_name: '', quantity: 1, unit_price: 0 }],
    discount: 0,
    vat: 0,
    initial_payment: 0,
    payment_mode: 'Cash',
    payment_reference: '',
    remarks: '',
  });

  // Pay Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMode, setPayMode] = useState('Cash');
  const [payReference, setPayReference] = useState('');

  // Print Modal
  const [printInvoice, setPrintInvoice] = useState(null);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const url = statusFilter ? `/invoices?status=${encodeURIComponent(statusFilter)}` : '/invoices';
      const res = await api.get(url);
      setInvoices(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [sRes, pRes, dRes, prRes] = await Promise.all([
        api.get('/invoices/services/all'),
        api.get('/patients?limit=100'),
        api.get('/doctors'),
        api.get('/pricing').catch(() => ({ data: { data: { matrix: {} } } })),
      ]);
      setServices(sRes.data.data || []);
      setPatients(pRes.data.data || []);
      setDoctors(dRes.data.data || []);
      setPriceMatrix(prRes.data?.data?.matrix || {});
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter]);

  const handleAddLineItem = () => {
    setInvoiceForm({
      ...invoiceForm,
      items: [
        ...invoiceForm.items,
        { service: '', service_name: '', quantity: 1, unit_price: 0 },
      ],
    });
  };

  const handleRemoveLineItem = (index) => {
    const updated = invoiceForm.items.filter((_, i) => i !== index);
    setInvoiceForm({ ...invoiceForm, items: updated });
  };

  const resolveServicePrice = (serviceId, patientId, careSetting) => {
    const srv = services.find((s) => s._id === serviceId);
    const pat = patients.find((p) => p._id === patientId);
    const ptId = pat?.patient_type_id?._id || pat?.patient_type_id || '';
    const customPrice = ptId ? priceMatrix?.[ptId]?.[careSetting || 'opd']?.[serviceId] : undefined;
    if (customPrice !== undefined && customPrice !== null && customPrice !== '') {
      return Number(customPrice);
    }
    return srv ? Number(srv.c_price) : 0;
  };

  const repriceItems = (items, patientId, careSetting) =>
    items.map((it) =>
      it.service ? { ...it, unit_price: resolveServicePrice(it.service, patientId, careSetting) } : it
    );

  const handleServiceSelect = (index, serviceId) => {
    const srv = services.find((s) => s._id === serviceId);
    const updated = [...invoiceForm.items];
    updated[index].service = serviceId;
    updated[index].service_name = srv ? srv.category : '';
    updated[index].unit_price = resolveServicePrice(serviceId, invoiceForm.patient, invoiceForm.care_setting);
    setInvoiceForm({ ...invoiceForm, items: updated });
  };

  const handleItemFieldChange = (index, field, value) => {
    const updated = [...invoiceForm.items];
    updated[index][field] = value;
    setInvoiceForm({ ...invoiceForm, items: updated });
  };

  const formSubtotal = invoiceForm.items.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0);
  const formGross = Math.max(0, formSubtotal - invoiceForm.discount + invoiceForm.vat);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...invoiceForm,
        doctor: invoiceForm.doctor || null,
        referring_doctor: invoiceForm.referring_doctor || null,
      };
      await api.post('/invoices', payload);
      setShowModal(false);
      setInvoiceForm({
        patient: '',
        doctor: '',
        referring_doctor: '',
        care_setting: 'opd',
        items: [{ service: '', service_name: '', quantity: 1, unit_price: 0 }],
        discount: 0,
        vat: 0,
        initial_payment: 0,
        payment_mode: 'Cash',
        payment_reference: '',
        remarks: '',
      });
      fetchInvoices();
    } catch (err) {
      popupApiError(err, 'Error creating invoice');
    }
  };

  const openPayModal = (inv) => {
    setActiveInvoice(inv);
    setPayAmount(inv.balance);
    setPayMode('Cash');
    setPayReference('');
    setShowPayModal(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (payMode === 'Write-off' && !payReference.trim()) {
      notifyWarning('Please enter an authorization / reason reference for a Write-off settlement.');
      return;
    }
    try {
      await api.post(`/invoices/${activeInvoice._id}/pay`, {
        amount: Number(payAmount),
        payment_mode: payMode,
        reference: payReference,
      });
      setShowPayModal(false);
      fetchInvoices();
    } catch (err) {
      popupApiError(err, 'Error recording payment');
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Billing & Patient Invoices</h1>
          <p className="page-subtitle">Itemized hospital charges, partial payment deposits and settlement records</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          <span>Generate New Invoice</span>
        </button>
      </div>

      {/* Filter by Settlement Status */}
      <div className="card no-print" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Filter Settlement:</span>
          <select
            className="form-control"
            style={{ width: '200px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Invoices</option>
            <option value="unpaid">Unpaid</option>
            <option value="part paid">Part Paid</option>
            <option value="paid">Fully Settled</option>
          </select>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card no-print">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Patient</th>
                <th>Date</th>
                <th>Gross Total</th>
                <th>Amount Paid</th>
                <th>Balance Due</th>
                <th>Settlement</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length > 0 ? (
                invoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <span style={{ fontWeight: 700, color: '#0284c7' }}>{inv.invoice_number}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inv.patient?.name || inv.patient_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{inv.patient?.patient_id}</div>
                    </td>
                    <td>{inv.date}</td>
                    <td style={{ fontWeight: 600 }}>${inv.gross_total}</td>
                    <td>${inv.amount_paid}</td>
                    <td>
                      <strong style={{ color: inv.balance > 0 ? '#dc2626' : '#16a34a' }}>
                        ${inv.balance}
                      </strong>
                    </td>
                    <td>
                      <span className={`badge ${
                        inv.settlement === 'paid' ? 'badge-success' :
                        inv.settlement === 'part paid' ? 'badge-warning' : 'badge-danger'
                      }`}>
                        {inv.settlement}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setPrintInvoice(inv)} title="Print Bill">
                          <Printer size={14} />
                        </button>
                        {inv.balance > 0 && (
                          <button className="btn btn-primary btn-sm" onClick={() => openPayModal(inv)}>
                            <DollarSign size={14} />
                            <span>Collect</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Invoice Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Raise Hospital Patient Invoice</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCreateInvoice}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Patient *</label>
                    <select
                      className="form-control"
                      value={invoiceForm.patient}
                      onChange={(e) => {
                        const nextPatient = e.target.value;
                        setInvoiceForm({
                          ...invoiceForm,
                          patient: nextPatient,
                          items: repriceItems(invoiceForm.items, nextPatient, invoiceForm.care_setting),
                        });
                      }}
                      required
                    >
                      <option value="">-- Choose Patient --</option>
                      {patients.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.patient_id}) {p.patient_type ? `[${p.patient_type}]` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Care Setting (Tariff)</label>
                    <select
                      className="form-control"
                      value={invoiceForm.care_setting}
                      onChange={(e) => {
                        const nextSetting = e.target.value;
                        setInvoiceForm({
                          ...invoiceForm,
                          care_setting: nextSetting,
                          items: repriceItems(invoiceForm.items, invoiceForm.patient, nextSetting),
                        });
                      }}
                    >
                      <option value="opd">OPD Outpatient Rates</option>
                      <option value="ipd">IPD Inpatient Rates</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Performing / Consulting Doctor</label>
                    <select
                      className="form-control"
                      value={invoiceForm.doctor}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, doctor: e.target.value })}
                    >
                      <option value="">-- None / Facility Charge --</option>
                      {doctors.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name} ({d.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Referring Doctor (Share Split)</label>
                    <select
                      className="form-control"
                      value={invoiceForm.referring_doctor}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, referring_doctor: e.target.value })}
                    >
                      <option value="">-- None / Walk-in --</option>
                      {doctors.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name} ({d.department})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Line Items */}
                <div style={{ margin: '1.25rem 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Billable Service Charges</h4>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddLineItem}>
                      <Plus size={14} />
                      <span>Add Charge Line</span>
                    </button>
                  </div>

                  {invoiceForm.items.map((item, index) => (
                    <div key={index} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 1fr 1fr auto', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                      <select
                        className="form-control"
                        value={item.service}
                        onChange={(e) => handleServiceSelect(index, e.target.value)}
                        required
                      >
                        <option value="">-- Select Service / Procedure --</option>
                        {services.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.category} (${s.c_price})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Qty"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => handleItemFieldChange(index, 'quantity', Number(e.target.value))}
                      />
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Price"
                        value={item.unit_price}
                        onChange={(e) => handleItemFieldChange(index, 'unit_price', Number(e.target.value))}
                      />
                      <div style={{ fontWeight: 600, textAlign: 'right' }}>
                        ${item.unit_price * item.quantity}
                      </div>
                      {invoiceForm.items.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveLineItem(index)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Calculations */}
                <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Subtotal Charges:</span>
                    <strong>${formSubtotal}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Discount ($):</span>
                    <input
                      type="number"
                      style={{ width: '80px', padding: '0.2rem 0.4rem', textAlign: 'right' }}
                      value={invoiceForm.discount}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, discount: Number(e.target.value) })}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem', fontSize: '1.1rem' }}>
                    <strong>Gross Total:</strong>
                    <strong style={{ color: '#0284c7' }}>${formGross}</strong>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Initial Deposit Paid Now ($)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={invoiceForm.initial_payment}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, initial_payment: Number(e.target.value) })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Payment Mode</label>
                    <select
                      className="form-control"
                      value={invoiceForm.payment_mode}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, payment_mode: e.target.value })}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Card">Debit / Credit Card</option>
                      <option value="Bank transfer">Bank transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Online">Online Payment</option>
                      <option value="Insurance">Insurance / Panel</option>
                      <option value="Write-off">Write-off</option>
                    </select>
                  </div>
                </div>
                {invoiceForm.initial_payment > 0 && (
                  <div className="form-group">
                    <label className="form-label">
                      Reference / Note {invoiceForm.payment_mode === 'Write-off' ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Cheque #, bank ref, or write-off approval..."
                      value={invoiceForm.payment_reference}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, payment_reference: e.target.value })}
                      required={invoiceForm.payment_mode === 'Write-off'}
                    />
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save & Issue Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ModalDialog
        open={showPayModal}
        onClose={() => setShowPayModal(false)}
        title={`Collect Payment for ${activeInvoice?.invoice_number || ''}`}
      >
        <form onSubmit={handlePaySubmit}>
          <div className="modal-body">
            <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem' }}>
              <div>Total Invoiced: <strong>${activeInvoice?.gross_total}</strong></div>
              <div>Already Paid: <strong>${activeInvoice?.amount_paid}</strong></div>
              <div style={{ color: '#dc2626', fontWeight: 700, marginTop: '0.2rem' }}>
                Outstanding Balance: ${activeInvoice?.balance}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Payment Amount ($) *</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                max={activeInvoice?.balance}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Payment Mode</label>
              <select
                className="form-control"
                value={payMode}
                onChange={(e) => setPayMode(e.target.value)}
              >
                <option value="Cash">Cash</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Bank transfer">Bank transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Online">Online Payment</option>
                <option value="Insurance">Insurance / Panel</option>
                <option value="Write-off">Write-off</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Reference / Write-off Reason {payMode === 'Write-off' ? '*' : '(Optional)'}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={payMode === 'Write-off' ? 'Required reason / charity approval' : 'Transaction ID, cheque #, or slip ref'}
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                required={payMode === 'Write-off'}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowPayModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Record Payment & Update Settlement
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Printable Receipt Modal */}
      {printInvoice && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxWidth: '650px' }}>
            <div className="modal-header no-print">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Hospital Patient Receipt</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintInvoice(null)}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
                >
                  &times;
                </button>
              </div>
            </div>
            <div className="modal-body print-area" style={{ padding: '2rem' }}>
              <div style={{ textAlign: 'center', borderBottom: '2px solid #0284c7', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0284c7' }}>ICTHospital</h2>
                <p style={{ fontSize: '0.85rem', color: '#64748b' }}>123 Medical Center Boulevard, Tech City</p>
                <h4 style={{ marginTop: '0.5rem', fontSize: '1rem' }}>PATIENT INVOICE & RECEIPT</h4>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div>
                  <div><strong>Invoice No:</strong> {printInvoice.invoice_number}</div>
                  <div><strong>Date:</strong> {printInvoice.date}</div>
                  <div><strong>Status:</strong> {printInvoice.settlement.toUpperCase()}</div>
                </div>
                <div>
                  <div><strong>Patient:</strong> {printInvoice.patient?.name || printInvoice.patient_name}</div>
                  <div><strong>Patient ID:</strong> {printInvoice.patient?.patient_id}</div>
                  <div><strong>Doctor:</strong> {printInvoice.doctor?.name || printInvoice.doctor_name || 'Hospital Service'}</div>
                </div>
              </div>

              <table className="table" style={{ border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                <thead>
                  <tr>
                    <th>Item Description</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {printInvoice.items?.map((item, i) => (
                    <tr key={i}>
                      <td>{item.service_name}</td>
                      <td>{item.quantity}</td>
                      <td>${item.unit_price}</td>
                      <td style={{ textAlign: 'right' }}>${item.total_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ textAlign: 'right', fontSize: '0.9rem', lineHeight: 1.8 }}>
                <div>Subtotal: <strong>${printInvoice.amount}</strong></div>
                {printInvoice.discount > 0 && <div>Discount: <strong>-${printInvoice.discount}</strong></div>}
                <div>Gross Total: <strong style={{ fontSize: '1.1rem' }}>${printInvoice.gross_total}</strong></div>
                <div>Total Paid: <strong style={{ color: '#16a34a' }}>${printInvoice.amount_paid}</strong></div>
                <div>Balance Due: <strong style={{ color: printInvoice.balance > 0 ? '#dc2626' : '#16a34a' }}>${printInvoice.balance}</strong></div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '2rem', paddingTop: '1rem', textAlign: 'center', fontSize: '0.75rem', color: '#64748b' }}>
                Thank you for choosing ICTHospital. For clinical or billing inquiries, call +1 (555) 019-2834.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Invoices;

