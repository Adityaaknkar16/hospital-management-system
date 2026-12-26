import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Tags, Plus, Save, Download, Copy, Percent, RotateCcw, Package, Trash2 } from 'lucide-react';

const Pricing = () => {
  const [activeTab, setActiveTab] = useState('matrix');

  // Price Matrix state
  const [types, setTypes] = useState([]);
  const [kinds, setKinds] = useState({});
  const [counts, setCounts] = useState({});
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [services, setServices] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [deptFilter, setDeptFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [priceInputs, setPriceInputs] = useState({}); // { [serviceId]: { opd_price, ipd_price } }

  // Bulk helpers
  const [copyFrom, setCopyFrom] = useState('');
  const [adjustForm, setAdjustForm] = useState({ percent: 10, setting: 'both' });

  // Patient Type modal
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState({ name: '', kind: 'general', company: '', active: true });

  // Packages tab state
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [pkgData, setPkgData] = useState(null);
  const [pkgAddForm, setPkgAddForm] = useState({ component_service: '', quantity: 1 });

  const fetchTypes = async () => {
    const res = await api.get('/pricing/types');
    setTypes(res.data.data || []);
    setKinds(res.data.kinds || {});
    setCounts(res.data.counts || {});
  };

  const fetchMatrix = async (tid = selectedTypeId) => {
    const q = new URLSearchParams();
    if (tid) q.set('type', tid);
    if (deptFilter) q.set('department', deptFilter);
    if (searchTerm) q.set('q', searchTerm);

    const res = await api.get(`/pricing?${q.toString()}`);
    const d = res.data.data;
    setTypes(d.types || []);
    if (!tid && d.typeId) setSelectedTypeId(d.typeId);
    setServices(d.services || []);
    setDepartments(d.departments || []);

    const map = {};
    for (const svc of d.services || []) {
      const existing = d.prices?.[svc._id];
      map[svc._id] = {
        opd_price: existing?.opd_price !== null && existing?.opd_price !== undefined ? String(existing.opd_price) : '',
        ipd_price: existing?.ipd_price !== null && existing?.ipd_price !== undefined ? String(existing.ipd_price) : '',
      };
    }
    setPriceInputs(map);
  };

  const fetchPackage = async (sid = selectedPkgId) => {
    if (!sid) {
      setPkgData(null);
      return;
    }
    const res = await api.get(`/pricing/packages/${sid}`);
    setPkgData(res.data.data);
  };

  useEffect(() => {
    fetchTypes();
    fetchMatrix('');
  }, []);

  useEffect(() => {
    if (selectedTypeId) fetchMatrix(selectedTypeId);
  }, [selectedTypeId, deptFilter]);

  useEffect(() => {
    if (activeTab === 'packages' && selectedPkgId) fetchPackage(selectedPkgId);
  }, [activeTab, selectedPkgId]);

  const handleSaveMatrix = async () => {
    try {
      const rows = Object.entries(priceInputs).map(([service, vals]) => ({
        service,
        opd_price: vals.opd_price,
        ipd_price: vals.ipd_price,
      }));
      await api.post('/pricing', { type: selectedTypeId, rows });
      fetchMatrix(selectedTypeId);
    } catch (err) {
      popupApiError(err, 'Error saving price list');
    }
  };

  const handleCopy = async () => {
    if (!copyFrom || !selectedTypeId) return;
    try {
      await api.post('/pricing/copy', { from: copyFrom, to: selectedTypeId });
      fetchMatrix(selectedTypeId);
    } catch (err) {
      popupApiError(err, 'Copy failed');
    }
  };

  const handleAdjust = async () => {
    if (!selectedTypeId) return;
    try {
      await api.post('/pricing/adjust', { type: selectedTypeId, ...adjustForm });
      fetchMatrix(selectedTypeId);
    } catch (err) {
      popupApiError(err, 'Adjust failed');
    }
  };

  const handleReset = async () => {
    if (!selectedTypeId) return;
    const ok = await confirmAction({
      title: 'Reset Price Overrides',
      message: 'Reset overrides back to service list prices?',
      confirmText: 'Reset Prices',
      variant: 'warning',
    });
    if (!ok) return;
    try {
      await api.post('/pricing/reset', { type: selectedTypeId, setting: 'both' });
      fetchMatrix(selectedTypeId);
    } catch (err) {
      popupApiError(err, 'Reset failed');
    }
  };

  const exportCsv = () => {
    const typeName = types.find((t) => t._id === selectedTypeId)?.name || 'price-list';
    const header = 'Service,Department,List Price,OPD Price,IPD Price\n';
    const rows = services.map((s) => {
      const inp = priceInputs[s._id] || {};
      return [s.category, s.department, s.c_price, inp.opd_price || s.c_price, inp.ipd_price || s.c_price]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',');
    });
    const blob = new Blob([header + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `price-list-${typeName.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTypeSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingType) {
        await api.put(`/pricing/types/${editingType._id}`, typeForm);
      } else {
        await api.post('/pricing/types', typeForm);
      }
      setShowTypeModal(false);
      fetchTypes();
      fetchMatrix(selectedTypeId);
    } catch (err) {
      popupApiError(err, 'Error saving patient type');
    }
  };

  const handleDeleteType = async (t) => {
    const ok = await confirmAction({
      title: 'Delete Patient Type',
      message: `Delete or deactivate "${t.name}"?`,
      confirmText: 'Delete / Deactivate',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/pricing/types/${t._id}`);
      fetchTypes();
    } catch (err) {
      popupApiError(err, 'Delete failed');
    }
  };

  const handleAddPkgItem = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/pricing/packages/${selectedPkgId}`, pkgAddForm);
      setPkgAddForm({ component_service: '', quantity: 1 });
      fetchPackage(selectedPkgId);
    } catch (err) {
      popupApiError(err, 'Error adding package component');
    }
  };

  const handleRemovePkgItem = async (itemId) => {
    try {
      await api.delete(`/pricing/packages/items/${itemId}`);
      fetchPackage(selectedPkgId);
    } catch (err) {
      popupApiError(err, 'Error removing component');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patient Types, Price Lists &amp; Packages</h1>
          <p className="page-subtitle">OPD &amp; IPD tariffs per patient category (General, Panel, Charity) and service package bundles</p>
        </div>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${activeTab === 'matrix' ? 'active' : ''}`} onClick={() => setActiveTab('matrix')}>
          <Tags size={15} /> OPD / IPD Price Matrix
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'types' ? 'active' : ''}`} onClick={() => setActiveTab('types')}>
          Patient Types ({types.length})
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'packages' ? 'active' : ''}`} onClick={() => setActiveTab('packages')}>
          <Package size={15} /> Service Packages
        </button>
      </div>

      {activeTab === 'matrix' && (
        <>
          <div className="card" style={{ padding: '0.875rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <label className="form-label" htmlFor="pr-type">Patient Type</label>
                  <select id="pr-type" className="form-control" value={selectedTypeId} onChange={(e) => setSelectedTypeId(e.target.value)}>
                    {types.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.kind})</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="pr-dept">Department</label>
                  <select id="pr-dept" className="form-control" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                    <option value="">All Departments</option>
                    {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="pr-q">Search Service</label>
                  <input id="pr-q" type="search" className="form-control" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fetchMatrix(selectedTypeId)} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}><Download size={14} /> CSV</button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveMatrix}><Save size={14} /> Save Prices</button>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid #f1f5f9' }}>
              <select className="form-control" style={{ width: '180px' }} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} aria-label="Copy prices from">
                <option value="">Copy from type...</option>
                {types.filter((t) => t._id !== selectedTypeId).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
              </select>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy} disabled={!copyFrom}><Copy size={13} /> Copy</button>

              <input type="number" className="form-control" style={{ width: '90px' }} value={adjustForm.percent} onChange={(e) => setAdjustForm({ ...adjustForm, percent: e.target.value })} aria-label="Adjust percentage" />
              <select className="form-control" style={{ width: '110px' }} value={adjustForm.setting} onChange={(e) => setAdjustForm({ ...adjustForm, setting: e.target.value })} aria-label="Adjust scope">
                <option value="both">OPD &amp; IPD</option>
                <option value="opd">OPD only</option>
                <option value="ipd">IPD only</option>
              </select>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAdjust}><Percent size={13} /> Adjust %</button>
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleReset}><RotateCcw size={13} /> Reset to List</button>
            </div>
          </div>

          <div className="card">
            <div className="table-responsive" tabIndex={0} role="region" aria-label="Service Price Matrix">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Department</th>
                    <th scope="col">List Price ($)</th>
                    <th scope="col">OPD Override ($)</th>
                    <th scope="col">IPD Override ($)</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s._id}>
                      <td style={{ fontWeight: 600 }}>{s.category}</td>
                      <td>{s.department || '-'}</td>
                      <td>${s.c_price}</td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="form-control"
                          style={{ maxWidth: '140px' }}
                          placeholder={String(s.c_price)}
                          aria-label={`OPD price for ${s.category}`}
                          value={priceInputs[s._id]?.opd_price ?? ''}
                          onChange={(e) => setPriceInputs({
                            ...priceInputs,
                            [s._id]: { ...priceInputs[s._id], opd_price: e.target.value },
                          })}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="form-control"
                          style={{ maxWidth: '140px' }}
                          placeholder={String(s.c_price)}
                          aria-label={`IPD price for ${s.category}`}
                          value={priceInputs[s._id]?.ipd_price ?? ''}
                          onChange={(e) => setPriceInputs({
                            ...priceInputs,
                            [s._id]: { ...priceInputs[s._id], ipd_price: e.target.value },
                          })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'types' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Patient Billing Categories</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingType(null);
                setTypeForm({ name: '', kind: 'general', company: '', active: true });
                setShowTypeModal(true);
              }}
            >
              <Plus size={14} /> Add Patient Type
            </button>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Patient Types">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Company / Organization</th>
                  <th scope="col">Patients</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {types.map((t) => (
                  <tr key={t._id}>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td><span className="badge badge-info">{kinds[t.kind] || t.kind}</span></td>
                    <td>{t.company || '-'}</td>
                    <td>{counts[t._id] || counts[t.name] || 0}</td>
                    <td><span className={`badge ${t.active ? 'badge-success' : 'badge-secondary'}`}>{t.active ? 'Active' : 'Disabled'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingType(t);
                            setTypeForm({ name: t.name, kind: t.kind, company: t.company || '', active: t.active });
                            setShowTypeModal(true);
                          }}
                        >
                          Edit
                        </button>
                        <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteType(t)} aria-label={`Delete ${t.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'packages' && (
        <div className="card">
          <div className="form-group" style={{ maxWidth: '360px' }}>
            <label className="form-label" htmlFor="pkg-sel">Select Service to Configure as Package</label>
            <select id="pkg-sel" className="form-control" value={selectedPkgId} onChange={(e) => setSelectedPkgId(e.target.value)}>
              <option value="">-- Choose a Service --</option>
              {services.map((s) => (
                <option key={s._id} value={s._id}>{s.category} (${s.c_price})</option>
              ))}
            </select>
          </div>

          {pkgData && (
            <>
              <div style={{ marginBottom: '1rem', padding: '0.75rem', background: '#f8fafc', borderRadius: '6px' }}>
                <strong>Package Price:</strong> ${pkgData.package.c_price} | <strong>Sum of Components:</strong> ${pkgData.componentValue}
              </div>
              <form onSubmit={handleAddPkgItem} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <select className="form-control" style={{ maxWidth: '300px' }} required value={pkgAddForm.component_service} onChange={(e) => setPkgAddForm({ ...pkgAddForm, component_service: e.target.value })} aria-label="Component service">
                  <option value="">-- Add component service --</option>
                  {pkgData.services.map((s) => <option key={s._id} value={s._id}>{s.category} (${s.c_price})</option>)}
                </select>
                <input type="number" min="1" className="form-control" style={{ width: '90px' }} value={pkgAddForm.quantity} onChange={(e) => setPkgAddForm({ ...pkgAddForm, quantity: Number(e.target.value) })} aria-label="Quantity" />
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Add Component</button>
              </form>
              <table className="table">
                <thead>
                  <tr><th scope="col">Included Service</th><th scope="col">Unit Price</th><th scope="col">Qty</th><th scope="col" style={{ textAlign: 'right' }}>Action</th></tr>
                </thead>
                <tbody>
                  {pkgData.items.map((it) => (
                    <tr key={it._id}>
                      <td>{it.component_service?.category}</td>
                      <td>${it.component_service?.c_price}</td>
                      <td>{it.quantity}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleRemovePkgItem(it._id)} aria-label="Remove component">
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      <ModalDialog open={showTypeModal} onClose={() => setShowTypeModal(false)} title={editingType ? 'Edit Patient Type' : 'Add Patient Type'}>
        <form onSubmit={handleTypeSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="pt-name">Name *</label>
              <input id="pt-name" className="form-control" required value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="pt-kind">Kind *</label>
                <select id="pt-kind" className="form-control" value={typeForm.kind} onChange={(e) => setTypeForm({ ...typeForm, kind: e.target.value })}>
                  <option value="general">General</option>
                  <option value="panel">Panel Company</option>
                  <option value="charity">Charity / Welfare</option>
                  <option value="online">Online</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pt-comp">Company / Sponsor</label>
                <input id="pt-comp" className="form-control" value={typeForm.company} onChange={(e) => setTypeForm({ ...typeForm, company: e.target.value })} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <input type="checkbox" checked={typeForm.active} onChange={(e) => setTypeForm({ ...typeForm, active: e.target.checked })} />
              <span>Active</span>
            </label>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowTypeModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Patient Type</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Pricing;

