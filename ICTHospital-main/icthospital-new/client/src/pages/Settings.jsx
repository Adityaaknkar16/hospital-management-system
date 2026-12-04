import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import ModalDialog from '../components/ModalDialog';
import { Plus, Save, Building2, CreditCard, Trash2, CheckCircle, XCircle, Users } from 'lucide-react';

const Settings = () => {
  const [activeTab, setActiveTab] = useState('hospital');
  const [settings, setSettings] = useState({
    hospital_name: '',
    address: '',
    phone: '',
    email: '',
    currency: 'USD ($)',
    sms_gateway: 'ICTCore',
    telemedicine_base_url: 'https://meet.jit.si',
    telemedicine_room_prefix: 'icthospital',
    appointment_reminder_enabled: true,
    appointment_reminder_days: 1,
    payment_reminder_enabled: false,
  });
  const [users, setUsers] = useState([]);
  const [matrixData, setMatrixData] = useState(null);
  const [branches, setBranches] = useState([]);
  const [branchUsers, setBranchUsers] = useState([]);
  const [gateways, setGateways] = useState([]);

  // Add User modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [userForm, setUserForm] = useState({
    firstname: '',
    lastname: '',
    login: '',
    email: '',
    password: '',
    group: 'receptionist',
  });

  // Branch modal
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', phone: '', email: '', is_main: false, active: true });
  const [assignBranch, setAssignBranch] = useState(null);
  const [assignUserIds, setAssignUserIds] = useState([]);

  // Gateway modal
  const [showGatewayModal, setShowGatewayModal] = useState(false);
  const [editingGateway, setEditingGateway] = useState(null);
  const [gwForm, setGwForm] = useState({
    name: '',
    merchant_key: '',
    salt: '',
    APIUsername: '',
    APIPassword: '',
    APISignature: '',
  });

  const fetchData = async () => {
    try {
      const [setRes, usrRes, permRes, brRes, gwRes] = await Promise.all([
        api.get('/settings'),
        api.get('/users'),
        api.get('/users/permissions/matrix'),
        api.get('/branches').catch(() => ({ data: { data: [], users: [] } })),
        api.get('/gateways').catch(() => ({ data: { data: [] } })),
      ]);
      if (setRes.data.data) setSettings((prev) => ({ ...prev, ...setRes.data.data }));
      setUsers(usrRes.data.data || []);
      setMatrixData(permRes.data);
      setBranches(brRes.data.data || []);
      setBranchUsers(brRes.data.users || []);
      setGateways(gwRes.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/settings', settings);
      alert('Hospital configuration saved successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating settings');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', userForm);
      setShowUserModal(false);
      setUserForm({ firstname: '', lastname: '', login: '', email: '', password: '', group: 'receptionist' });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating user');
    }
  };

  const handleTogglePermission = (role, perm) => {
    if (role === 'admin') return;
    const current = matrixData.matrix[role] || [];
    const formatted = perm.toLowerCase().replace(/ /g, '_');
    const exists = current.includes(formatted);

    const updatedPerms = exists ? current.filter((p) => p !== formatted) : [...current, formatted];
    setMatrixData({
      ...matrixData,
      matrix: {
        ...matrixData.matrix,
        [role]: updatedPerms,
      },
    });
  };

  const handleSaveRolePermissions = async (role) => {
    try {
      await api.post('/users/permissions/update', {
        role,
        permissions: matrixData.matrix[role] || [],
      });
      alert(`Permissions updated for role: ${role}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving role permissions');
    }
  };

  const handleBranchSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingBranch) {
        await api.put(`/branches/${editingBranch._id}`, branchForm);
      } else {
        await api.post('/branches', branchForm);
      }
      setShowBranchModal(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving branch');
    }
  };

  const handleAssignBranchUsers = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/branches/${assignBranch._id}/users`, { users: assignUserIds });
      setAssignBranch(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error assigning branch users');
    }
  };

  const handleGatewaySubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingGateway) {
        await api.put(`/gateways/${editingGateway._id}`, gwForm);
      } else {
        await api.post('/gateways', gwForm);
      }
      setShowGatewayModal(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving payment gateway');
    }
  };

  const handleToggleGateway = async (gw) => {
    try {
      await api.post(`/gateways/${gw._id}/${gw.status === 'enabled' ? 'disable' : 'enable'}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle gateway');
    }
  };

  const handleDeleteGateway = async (gw) => {
    if (!window.confirm(`Remove gateway ${gw.name}?`)) return;
    try {
      await api.delete(`/gateways/${gw._id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting gateway');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Settings &amp; Administration</h1>
          <p className="page-subtitle">Hospital info, branches, payment gateways, staff accounts and role permissions</p>
        </div>
      </div>

      <div className="tab-bar">
        {[
          { id: 'hospital', label: 'Hospital & Reminders' },
          { id: 'branches', label: `Branches (${branches.length})` },
          { id: 'gateways', label: `Payment Gateways (${gateways.length})` },
          { id: 'users', label: `User Accounts (${users.length})` },
          { id: 'permissions', label: 'Role & Permission Matrix' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'hospital' && (
        <div className="card" style={{ maxWidth: '720px' }}>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label className="form-label" htmlFor="st-hname">Hospital Name *</label>
              <input id="st-hname" type="text" className="form-control" value={settings.hospital_name} onChange={(e) => setSettings({ ...settings, hospital_name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="st-addr">Address</label>
              <input id="st-addr" type="text" className="form-control" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="st-phone">Contact Phone</label>
                <input id="st-phone" type="text" className="form-control" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="st-email">Hospital Email</label>
                <input id="st-email" type="email" className="form-control" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="st-curr">Billing Currency</label>
                <input id="st-curr" type="text" className="form-control" value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="st-jitsi">Telemedicine Base URL</label>
                <input id="st-jitsi" type="url" className="form-control" value={settings.telemedicine_base_url || ''} onChange={(e) => setSettings({ ...settings, telemedicine_base_url: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="st-prefix">Video Room Prefix</label>
                <input id="st-prefix" type="text" className="form-control" value={settings.telemedicine_room_prefix || ''} onChange={(e) => setSettings({ ...settings, telemedicine_room_prefix: e.target.value })} />
              </div>
            </div>

            <div className="form-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input type="checkbox" checked={Boolean(settings.appointment_reminder_enabled)} onChange={(e) => setSettings({ ...settings, appointment_reminder_enabled: e.target.checked })} />
                <span>Automated Appointment Reminders</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input type="checkbox" checked={Boolean(settings.payment_reminder_enabled)} onChange={(e) => setSettings({ ...settings, payment_reminder_enabled: e.target.checked })} />
                <span>Automated Payment Reminders</span>
              </label>
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
              <Save size={16} /> Save Hospital Configuration
            </button>
          </form>
        </div>
      )}

      {activeTab === 'branches' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><Building2 size={16} /> Hospital Branches</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingBranch(null);
                setBranchForm({ name: '', address: '', phone: '', email: '', is_main: false, active: true });
                setShowBranchModal(true);
              }}
            >
              <Plus size={14} /> Add Branch
            </button>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Hospital Branches">
            <table className="table">
              <thead>
                <tr><th scope="col">Branch Name</th><th scope="col">Address</th><th scope="col">Phone</th><th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {branches.map((b) => (
                  <tr key={b._id}>
                    <td style={{ fontWeight: 600 }}>{b.name} {b.is_main && <span className="badge badge-info">Main</span>}</td>
                    <td>{b.address || '-'}</td>
                    <td>{b.phone || '-'}</td>
                    <td><span className={`badge ${b.active ? 'badge-success' : 'badge-secondary'}`}>{b.active ? 'Active' : 'Inactive'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setAssignBranch(b);
                            setAssignUserIds(branchUsers.filter((u) => String(u.branch_id) === String(b._id)).map((u) => u._id));
                          }}
                        >
                          <Users size={13} /> Assign Users
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingBranch(b);
                            setBranchForm({ name: b.name, address: b.address || '', phone: b.phone || '', email: b.email || '', is_main: b.is_main, active: b.active });
                            setShowBranchModal(true);
                          }}
                        >
                          Edit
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

      {activeTab === 'gateways' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title"><CreditCard size={16} /> Payment Gateway Configuration</h2>
              <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Credentials are stored write-only and never returned to the browser. Only one gateway is active at a time.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingGateway(null);
                setGwForm({ name: '', merchant_key: '', salt: '', APIUsername: '', APIPassword: '', APISignature: '' });
                setShowGatewayModal(true);
              }}
            >
              <Plus size={14} /> Add Gateway
            </button>
          </div>

          <div className="table-responsive" tabIndex={0} role="region" aria-label="Payment Gateways">
            <table className="table">
              <thead>
                <tr><th scope="col">Gateway Name</th><th scope="col">Stored Secrets</th><th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {gateways.map((gw) => (
                  <tr key={gw._id}>
                    <td style={{ fontWeight: 600 }}>{gw.name}</td>
                    <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {gw.has_merchant_key ? 'Key set' : 'No key'} • {gw.has_APIUsername ? 'API user set' : 'No API user'}
                    </td>
                    <td>
                      <span className={`badge ${gw.status === 'enabled' ? 'badge-success' : 'badge-secondary'}`}>
                        {gw.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleGateway(gw)}>
                          {gw.status === 'enabled' ? <><XCircle size={13} /> Disable</> : <><CheckCircle size={13} /> Enable</>}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingGateway(gw);
                            setGwForm({ name: gw.name, merchant_key: '', salt: '', APIUsername: '', APIPassword: '', APISignature: '' });
                            setShowGatewayModal(true);
                          }}
                        >
                          Edit
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteGateway(gw)} aria-label={`Delete ${gw.name}`}>
                          <Trash2 size={13} />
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

      {activeTab === 'users' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Hospital System Users</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowUserModal(true)}>
              <Plus size={14} /> Add Staff Login
            </button>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="System Users">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Username</th>
                  <th scope="col">Email</th>
                  <th scope="col">Assigned Role</th>
                  <th scope="col">Account Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 600 }}>{u.firstname} {u.lastname}</td>
                    <td>{u.login}</td>
                    <td>{u.email}</td>
                    <td><span className="badge badge-info">{u.group}</span></td>
                    <td><span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>{u.active ? 'Active' : 'Disabled'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'permissions' && matrixData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {Object.keys(matrixData.roles).map((roleKey) => {
            const role = matrixData.roles[roleKey];
            const granted = matrixData.matrix[role] || [];
            const isAdmin = role === 'admin';

            return (
              <div key={role} className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title" style={{ textTransform: 'capitalize' }}>
                      {role.replace('_', ' ')} Role Rights ({granted.length} Granted)
                    </h2>
                    {isAdmin && <span style={{ fontSize: '0.75rem', color: '#16a34a' }}>Universal Administrator access</span>}
                  </div>
                  {!isAdmin && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSaveRolePermissions(role)}>
                      <Save size={14} /> Save {role} Rights
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.45rem', maxHeight: '320px', overflowY: 'auto', padding: '0.5rem', border: '1px solid #f1f5f9', borderRadius: '6px' }}>
                  {matrixData.allPermissions.map((perm) => {
                    const formatted = perm.toLowerCase().replace(/ /g, '_');
                    const hasIt = isAdmin || granted.includes(formatted);

                    return (
                      <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', cursor: isAdmin ? 'default' : 'pointer' }}>
                        <input type="checkbox" checked={hasIt} disabled={isAdmin} onChange={() => handleTogglePermission(role, perm)} />
                        <span style={{ color: hasIt ? '#0f172a' : '#94a3b8', fontWeight: hasIt ? 600 : 400 }}>{perm}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* User Modal */}
      <ModalDialog open={showUserModal} onClose={() => setShowUserModal(false)} title="Create New Staff Login Account">
        <form onSubmit={handleCreateUser}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="nu-fn">First Name *</label>
                <input id="nu-fn" type="text" className="form-control" value={userForm.firstname} onChange={(e) => setUserForm({ ...userForm, firstname: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="nu-ln">Last Name</label>
                <input id="nu-ln" type="text" className="form-control" value={userForm.lastname} onChange={(e) => setUserForm({ ...userForm, lastname: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="nu-login">Username *</label>
                <input id="nu-login" type="text" className="form-control" value={userForm.login} onChange={(e) => setUserForm({ ...userForm, login: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="nu-email">Email *</label>
                <input id="nu-email" type="email" className="form-control" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="nu-pwd">Password *</label>
                <input id="nu-pwd" type="password" className="form-control" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="nu-grp">Hospital Role *</label>
                <select id="nu-grp" className="form-control" value={userForm.group} onChange={(e) => setUserForm({ ...userForm, group: e.target.value })}>
                  <option value="admin">Administrator</option>
                  <option value="doctor">Doctor</option>
                  <option value="nurse">Nurse</option>
                  <option value="nursing_supervisor">Nursing Supervisor</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="accountant">Accountant</option>
                  <option value="pharmacist">Pharmacist</option>
                  <option value="laboratorist">Laboratory Staff</option>
                  <option value="housekeeping">Housekeeping</option>
                </select>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowUserModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Staff Account</button>
          </div>
        </form>
      </ModalDialog>

      {/* Branch Modal */}
      <ModalDialog open={showBranchModal} onClose={() => setShowBranchModal(false)} title={editingBranch ? 'Edit Branch' : 'Add Hospital Branch'}>
        <form onSubmit={handleBranchSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="br-name">Branch Name *</label>
              <input id="br-name" className="form-control" required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="br-phone">Phone</label>
                <input id="br-phone" className="form-control" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="br-email">Email</label>
                <input id="br-email" type="email" className="form-control" value={branchForm.email} onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="br-addr">Address</label>
              <input id="br-addr" className="form-control" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: '1.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input type="checkbox" checked={branchForm.is_main} onChange={(e) => setBranchForm({ ...branchForm, is_main: e.target.checked })} />
                <span>Main Hospital Branch</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input type="checkbox" checked={branchForm.active} onChange={(e) => setBranchForm({ ...branchForm, active: e.target.checked })} />
                <span>Active</span>
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowBranchModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Branch</button>
          </div>
        </form>
      </ModalDialog>

      {/* Assign Branch Users Modal */}
      <ModalDialog open={Boolean(assignBranch)} onClose={() => setAssignBranch(null)} title={`Assign Users to ${assignBranch?.name || ''}`}>
        <form onSubmit={handleAssignBranchUsers}>
          <div className="modal-body">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Ticked users work only at this branch. Unticked users can switch across branches.
            </p>
            <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {branchUsers.map((u) => (
                <label key={u._id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={assignUserIds.includes(u._id)}
                    onChange={(e) => {
                      setAssignUserIds((prev) =>
                        e.target.checked ? [...prev, u._id] : prev.filter((id) => id !== u._id)
                      );
                    }}
                  />
                  <span><strong>{u.firstname} {u.lastname}</strong> ({u.login} • {u.group})</span>
                </label>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setAssignBranch(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Assignments</button>
          </div>
        </form>
      </ModalDialog>

      {/* Gateway Modal */}
      <ModalDialog open={showGatewayModal} onClose={() => setShowGatewayModal(false)} title={editingGateway ? `Edit ${editingGateway.name}` : 'Configure Payment Gateway'}>
        <form onSubmit={handleGatewaySubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="gw-name">Gateway Name *</label>
              <input id="gw-name" className="form-control" required value={gwForm.name} onChange={(e) => setGwForm({ ...gwForm, name: e.target.value })} placeholder="e.g. Stripe / PayPal / JazzCash" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="gw-mk">Merchant Key {editingGateway ? '(blank keeps stored)' : ''}</label>
                <input id="gw-mk" type="password" className="form-control" value={gwForm.merchant_key} onChange={(e) => setGwForm({ ...gwForm, merchant_key: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="gw-salt">Salt / Secret</label>
                <input id="gw-salt" type="password" className="form-control" value={gwForm.salt} onChange={(e) => setGwForm({ ...gwForm, salt: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="gw-u">API Username</label>
                <input id="gw-u" className="form-control" value={gwForm.APIUsername} onChange={(e) => setGwForm({ ...gwForm, APIUsername: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="gw-p">API Password</label>
                <input id="gw-p" type="password" className="form-control" value={gwForm.APIPassword} onChange={(e) => setGwForm({ ...gwForm, APIPassword: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="gw-sig">API Signature</label>
              <input id="gw-sig" type="password" className="form-control" value={gwForm.APISignature} onChange={(e) => setGwForm({ ...gwForm, APISignature: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowGatewayModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Gateway</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Settings;
