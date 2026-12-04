import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Settings as SettingsIcon, Users, Shield, Plus, Save, Check } from 'lucide-react';

const Settings = () => {
  const [activeTab, setActiveTab] = useState('hospital');
  const [settings, setSettings] = useState({
    hospital_name: '',
    address: '',
    phone: '',
    email: '',
    currency: 'USD ($)',
  });
  const [users, setUsers] = useState([]);
  const [matrixData, setMatrixData] = useState(null);
  const [loading, setLoading] = useState(true);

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

  const fetchData = async () => {
    try {
      setLoading(true);
      const [setRes, usrRes, permRes] = await Promise.all([
        api.get('/settings'),
        api.get('/users'),
        api.get('/users/permissions/matrix'),
      ]);
      if (setRes.data.data) setSettings(setRes.data.data);
      setUsers(usrRes.data.data);
      setMatrixData(permRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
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
    if (role === 'admin') return; // Admin permissions cannot be revoked
    const current = matrixData.matrix[role] || [];
    const formatted = perm.toLowerCase().replace(/ /g, '_');
    const exists = current.includes(formatted);

    const updatedPerms = exists
      ? current.filter(p => p !== formatted)
      : [...current, formatted];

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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Settings & Administration</h1>
          <p className="page-subtitle">Hospital profile, staff access accounts and granular role permission catalogue</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        <button
          onClick={() => setActiveTab('hospital')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'hospital' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'hospital' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Hospital Information
        </button>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'users' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'users' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          User Accounts ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('permissions')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'permissions' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'permissions' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Role & Permission Matrix
        </button>
      </div>

      {/* Tab: Hospital Settings */}
      {activeTab === 'hospital' && (
        <div className="card" style={{ maxWidth: '650px' }}>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label className="form-label">Hospital Name</label>
              <input
                type="text"
                className="form-control"
                value={settings.hospital_name}
                onChange={(e) => setSettings({ ...settings, hospital_name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Address</label>
              <input
                type="text"
                className="form-control"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Contact Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Hospital Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Billing Currency Format</label>
              <input
                type="text"
                className="form-control"
                value={settings.currency}
                onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
              <Save size={16} />
              <span>Save Hospital Configuration</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab: Users */}
      {activeTab === 'users' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Hospital System Users</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowUserModal(true)}>
              <Plus size={14} />
              <span>Add Staff Login</span>
            </button>
          </div>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Assigned Role</th>
                  <th>Account Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 600 }}>{u.firstname} {u.lastname}</td>
                    <td>{u.login}</td>
                    <td>{u.email}</td>
                    <td>
                      <span className="badge badge-info">{u.group}</span>
                    </td>
                    <td>
                      <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>
                        {u.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Permissions Matrix */}
      {activeTab === 'permissions' && matrixData && (
        <div>
          <div className="card" style={{ marginBottom: '1rem', backgroundColor: '#f0f9ff', borderColor: '#bae6fd' }}>
            <p style={{ fontSize: '0.85rem', color: '#0369a1' }}>
              Select a role to inspect or update their granted clinical and administrative rights across the 90-permission catalogue.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {Object.keys(matrixData.roles).map((roleKey) => {
              const role = matrixData.roles[roleKey];
              const granted = matrixData.matrix[role] || [];
              const isAdmin = role === 'admin';

              return (
                <div key={role} className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title" style={{ textTransform: 'capitalize' }}>
                        {role} Role Rights ({granted.length} Granted)
                      </h3>
                      {isAdmin && <span style={{ fontSize: '0.75rem', color: '#16a34a' }}>Universal Administrator access</span>}
                    </div>
                    {!isAdmin && (
                      <button className="btn btn-primary btn-sm" onClick={() => handleSaveRolePermissions(role)}>
                        <Save size={14} />
                        <span>Save {role} Rights</span>
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.5rem', maxHeight: '350px', overflowY: 'auto', padding: '0.5rem', border: '1px solid #f1f5f9', borderRadius: '6px' }}>
                    {matrixData.allPermissions.map((perm) => {
                      const formatted = perm.toLowerCase().replace(/ /g, '_');
                      const hasIt = isAdmin || granted.includes(formatted);

                      return (
                        <label
                          key={perm}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontSize: '0.8rem',
                            cursor: isAdmin ? 'default' : 'pointer',
                            padding: '0.25rem 0',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={hasIt}
                            disabled={isAdmin}
                            onChange={() => handleTogglePermission(role, perm)}
                          />
                          <span style={{ color: hasIt ? '#0f172a' : '#94a3b8', fontWeight: hasIt ? 600 : 400 }}>
                            {perm}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showUserModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Create New Staff Login Account</h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">First Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={userForm.firstname}
                      onChange={(e) => setUserForm({ ...userForm, firstname: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={userForm.lastname}
                      onChange={(e) => setUserForm({ ...userForm, lastname: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Username (Login ID) *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={userForm.login}
                      onChange={(e) => setUserForm({ ...userForm, login: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address *</label>
                    <input
                      type="email"
                      className="form-control"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Password *</label>
                    <input
                      type="password"
                      className="form-control"
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Hospital Role *</label>
                    <select
                      className="form-control"
                      value={userForm.group}
                      onChange={(e) => setUserForm({ ...userForm, group: e.target.value })}
                    >
                      <option value="admin">Administrator</option>
                      <option value="doctor">Doctor</option>
                      <option value="nurse">Nurse</option>
                      <option value="receptionist">Receptionist / Front Desk</option>
                      <option value="accountant">Accountant</option>
                      <option value="pharmacist">Pharmacist</option>
                      <option value="laboratorist">Laboratory Staff</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowUserModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Staff Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;

