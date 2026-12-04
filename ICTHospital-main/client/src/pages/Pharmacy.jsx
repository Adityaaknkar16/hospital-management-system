import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { ShoppingBag, Plus, AlertTriangle, Search, CheckCircle } from 'lucide-react';

const Pharmacy = () => {
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('inventory');
  const [loading, setLoading] = useState(true);

  // Add Medicine Modal
  const [showMedModal, setShowMedModal] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    category: '',
    price: 0,
    s_price: 0,
    quantity: 100,
    generic: '',
    company: '',
    e_date: '2028-12-31',
  });

  // POS Dispensing Terminal State
  const [posPatient, setPosPatient] = useState('');
  const [posItems, setPosItems] = useState([]);
  const [posDiscount, setPosDiscount] = useState(0);
  const [posVat, setPosVat] = useState(0);
  const [posReceived, setPosReceived] = useState(0);
  const [posMode, setPosMode] = useState('Cash');

  const fetchMedicines = async () => {
    try {
      setLoading(true);
      const [medRes, catRes, pRes] = await Promise.all([
        api.get(`/medicines?q=${encodeURIComponent(search)}`),
        api.get('/medicines/categories/all'),
        api.get('/patients?limit=100'),
      ]);
      setMedicines(medRes.data.data);
      setCategories(catRes.data.data);
      setPatients(pRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, [search]);

  const handleAddMedSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/medicines', medForm);
      setShowMedModal(false);
      fetchMedicines();
    } catch (err) {
      alert(err.response?.data?.message || 'Error adding medicine');
    }
  };

  // POS Cart management
  const addToCart = (med) => {
    const existing = posItems.find(i => i.medicine === med._id);
    if (existing) {
      if (existing.quantity + 1 > med.quantity) {
        alert(`Cannot exceed available inventory (${med.quantity})`);
        return;
      }
      setPosItems(posItems.map(i => i.medicine === med._id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      if (med.quantity < 1) {
        alert('Item is completely out of stock');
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
    const item = posItems.find(i => i.medicine === medId);
    if (!item) return;
    if (qty > item.max_qty) {
      alert(`Max available stock is ${item.max_qty}`);
      return;
    }
    if (qty <= 0) {
      setPosItems(posItems.filter(i => i.medicine !== medId));
    } else {
      setPosItems(posItems.map(i => i.medicine === medId ? { ...i, quantity: qty } : i));
    }
  };

  const cartSubtotal = posItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const cartGross = Math.max(0, cartSubtotal - posDiscount + posVat);
  const cartChange = Math.max(0, posReceived - cartGross);

  const handleDispenseSubmit = async (e) => {
    e.preventDefault();
    if (!posItems.length) {
      alert('Cart is empty. Add drugs to dispense.');
      return;
    }
    try {
      await api.post('/pharmacy', {
        patient: posPatient || null,
        items: posItems,
        discount: posDiscount,
        vat: posVat,
        amount_received: posReceived || cartGross,
        payment_mode: posMode,
      });

      alert('Pharmacy sale completed & stock deducted!');
      setPosItems([]);
      setPosReceived(0);
      setPosDiscount(0);
      fetchMedicines();
      setActiveTab('inventory');
    } catch (err) {
      alert(err.response?.data?.message || 'Error processing sale');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pharmacy Management & Dispensing</h1>
          <p className="page-subtitle">Catalogue stock tracking, expiration alerts and point-of-sale terminal</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setActiveTab('pos')}>
            <ShoppingBag size={16} />
            <span>Open POS Terminal</span>
          </button>
          <button className="btn btn-primary" onClick={() => setShowMedModal(true)}>
            <Plus size={16} />
            <span>Add Medicine to Stock</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        <button
          onClick={() => setActiveTab('inventory')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'inventory' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'inventory' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Drug Inventory & Stock
        </button>
        <button
          onClick={() => setActiveTab('pos')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'pos' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'pos' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Point-of-Sale (POS) Dispensing
        </button>
      </div>

      {/* Tab: Inventory Table */}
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
                  <th>Generic Formula</th>
                  <th>Manufacturer</th>
                  <th>Price ($)</th>
                  <th>Current Stock</th>
                  <th>Expiry Date</th>
                  <th style={{ textAlign: 'right' }}>Quick Dispense</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      Loading inventory...
                    </td>
                  </tr>
                ) : medicines.length > 0 ? (
                  medicines.map((m) => {
                    const isLowStock = m.quantity <= 15;
                    return (
                      <tr key={m._id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.name}</div>
                        </td>
                        <td>{m.category}</td>
                        <td style={{ color: '#64748b', fontSize: '0.85rem' }}>{m.generic || '-'}</td>
                        <td>{m.company || '-'}</td>
                        <td style={{ fontWeight: 600 }}>${m.s_price}</td>
                        <td>
                          <span className={`badge ${isLowStock ? 'badge-danger' : 'badge-success'}`}>
                            {m.quantity} units {isLowStock && '(Low Stock)'}
                          </span>
                        </td>
                        <td>{m.e_date || '-'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            disabled={m.quantity < 1}
                            onClick={() => {
                              addToCart(m);
                              setActiveTab('pos');
                            }}
                          >
                            <ShoppingBag size={14} />
                            <span>Add to Cart</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No medicines found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: POS Dispensing Terminal */}
      {activeTab === 'pos' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1.25rem' }}>
          {/* Quick Drug Picker */}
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

          {/* POS Cart & Checkout */}
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>Dispensing Checkout</h3>
            <form onSubmit={handleDispenseSubmit}>
              <div className="form-group">
                <label className="form-label">Patient (Optional / Walk-in)</label>
                <select
                  className="form-control"
                  value={posPatient}
                  onChange={(e) => setPosPatient(e.target.value)}
                >
                  <option value="">Walk-in Retail Customer</option>
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.patient_id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Cart Table */}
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

              {/* Totals */}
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
                  <select
                    className="form-control"
                    value={posMode}
                    onChange={(e) => setPosMode(e.target.value)}
                  >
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

              <button
                type="submit"
                className="btn btn-success"
                style={{ width: '100%', padding: '0.75rem' }}
                disabled={!posItems.length}
              >
                Complete Dispense & Print Receipt
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Medicine Modal */}
      {showMedModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Add Medicine to Inventory</h3>
              <button
                type="button"
                onClick={() => setShowMedModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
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
                    <label className="form-label">Generic Chemical Formula</label>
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
                      className="form-control"
                      value={medForm.s_price}
                      onChange={(e) => setMedForm({ ...medForm, s_price: Number(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Initial Stock Quantity *</label>
                    <input
                      type="number"
                      className="form-control"
                      value={medForm.quantity}
                      onChange={(e) => setMedForm({ ...medForm, quantity: Number(e.target.value) })}
                      required
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Manufacturer / Company</label>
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
          </div>
        </div>
      )}
    </div>
  );
};

export default Pharmacy;

