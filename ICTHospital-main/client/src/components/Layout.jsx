import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import NotificationBell from './NotificationBell';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  UserCheck,
  BedDouble,
  Pill,
  ShoppingBag,
  FlaskConical,
  Receipt,
  DollarSign,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Hospital,
  Activity,
  HeartPulse,
  Stethoscope,
  Scan,
  Handshake,
  Lock,
  Tags,
  Building2,
  Contact,
  ShieldAlert,
  Search,
  Barcode,
  History,
  Send,
} from 'lucide-react';

const Layout = () => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const isPatient = user?.group === 'patient';
  const [quickSearch, setQuickSearch] = useState('');
  const [branches, setBranches] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(() => localStorage.getItem('icthospital_branch') || '');

  useEffect(() => {
    if (!isPatient && user) {
      api.get('/branches').then((r) => setBranches(r.data.data || [])).catch(() => {});
    }
  }, [isPatient, user]);

  const handleBranchChange = async (branchId) => {
    try {
      await api.post('/branches/switch', { branch_id: branchId || null });
      setActiveBranchId(branchId);
      if (branchId) localStorage.setItem('icthospital_branch', branchId);
      else localStorage.removeItem('icthospital_branch');
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to switch branch');
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      navigate(`/search?q=${encodeURIComponent(quickSearch.trim())}`);
    }
  };

  const menuSections = isPatient
    ? [
        {
          title: 'Patient Portal',
          items: [
            { label: 'My Health Hub', path: '/portal', icon: HeartPulse },
            { label: 'Book Doctor', path: '/portal/book', icon: CalendarCheck },
            { label: 'My Bookings & Queue', path: '/portal/bookings', icon: Activity },
            { label: 'My Prescriptions', path: '/portal/prescriptions', icon: Pill },
            { label: 'Lab Reports', path: '/portal/lab-reports', icon: FlaskConical },
          ],
        },
      ]
    : [
        {
          title: 'Clinical & Front Desk',
          items: [
            { label: 'Dashboard', path: '/', icon: LayoutDashboard },
            { label: 'Patients', path: '/patients', icon: Users, perm: 'patient_view' },
            { label: 'Medical History', path: '/medical-history', icon: ShieldAlert, perm: 'patient_medical_history' },
            { label: 'OPD Queue', path: '/opd-queue', icon: Activity, perm: 'appointment_view' },
            { label: 'Consultations', path: '/consultations', icon: Stethoscope, perm: 'consultation_view' },
            { label: 'Appointments', path: '/appointments', icon: CalendarCheck, perm: 'appointment_view' },
            { label: 'Doctors', path: '/doctors', icon: UserCheck, perm: 'doctor_view' },
            { label: 'Beds & Wards', path: '/beds', icon: BedDouble, perm: 'bed_view' },
            { label: 'Prescriptions', path: '/prescriptions', icon: Pill, perm: 'prescription_view' },
          ],
        },
        {
          title: 'Ancillary & Diagnostic',
          items: [
            { label: 'Pharmacy', path: '/pharmacy', icon: ShoppingBag, perm: 'pharmacy_stock_view' },
            { label: 'Laboratory', path: '/laboratory', icon: FlaskConical, perm: 'lab_test_view' },
            { label: 'Radiology', path: '/radiology', icon: Scan, perm: 'diagnostic_report_view' },
          ],
        },
        {
          title: 'Finance & Cash',
          items: [
            { label: 'Invoices & Billing', path: '/invoices', icon: Receipt, perm: 'invoice_view' },
            { label: 'Pricing & Packages', path: '/pricing', icon: Tags, perm: 'service_view' },
            { label: 'Front Desk Cash', path: '/cash-close', icon: Lock, perm: 'cash_close' },
            { label: 'Doctor Share', path: '/doctor-share', icon: Handshake, perm: 'doctor_share_view' },
            { label: 'Accounting', path: '/accounting', icon: DollarSign, perm: 'accounting' },
            { label: 'Reports', path: '/reports', icon: BarChart3, perm: 'bed_view' },
          ],
        },
        {
          title: 'People & Utilities',
          items: [
            { label: 'Departments', path: '/departments', icon: Building2, perm: 'department_view' },
            { label: 'Staff Directory', path: '/staff', icon: Contact, perm: 'nurse_view' },
            { label: 'Global Search', path: '/search', icon: Search },
            { label: 'Barcode Sheet', path: '/barcode', icon: Barcode },
          ],
        },
        {
          title: 'Administration',
          items: [
            { label: 'Messaging & SMS', path: '/communications', icon: Send, adminOnly: true },
            { label: 'Activity Log', path: '/audit-logs', icon: History, adminOnly: true },
            { label: 'Settings & Roles', path: '/settings', icon: SettingsIcon, adminOnly: true },
          ],
        },
      ];

  return (
    <div className="app-layout">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="sidebar" aria-label="Primary Sidebar">
        <div className="sidebar-header">
          <Hospital size={26} color="#38bdf8" aria-hidden="true" />
          <div className="sidebar-brand">
            ICTHospital
            <span className="sidebar-badge">MERN</span>
          </div>
        </div>

        <nav className="sidebar-menu" aria-label="Main Navigation">
          {menuSections.map((section, idx) => {
            const visibleItems = section.items.filter((item) => {
              if (item.adminOnly) return user?.group === 'admin';
              if (!item.perm) return true;
              return hasPermission(item.perm);
            });

            if (visibleItems.length === 0) return null;

            return (
              <React.Fragment key={idx}>
                <div className="sidebar-section-title">{section.title}</div>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                      end={item.path === '/'}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="btn-logout" onClick={logout} style={{ width: '100%', justifyContent: 'center' }}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="top-navbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {!isPatient && branches.length > 0 && !user?.branch_id ? (
              <select
                className="form-control"
                aria-label="Active Hospital Branch"
                style={{ width: 'auto', minWidth: '180px', padding: '0.32rem 0.6rem', fontSize: '0.82rem' }}
                value={activeBranchId}
                onChange={(e) => handleBranchChange(e.target.value)}
              >
                <option value="">All Branches (Main)</option>
                {branches.filter((b) => b.active).map((b) => (
                  <option key={b._id} value={b._id}>{b.name}</option>
                ))}
              </select>
            ) : (
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Main Hospital Branch</span>
            )}

            {!isPatient && (
              <search>
                <form onSubmit={handleQuickSearch} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <label htmlFor="topbar-search" className="visually-hidden">Quick search patients and doctors</label>
                  <input
                    id="topbar-search"
                    type="search"
                    className="form-control"
                    style={{ width: '220px', padding: '0.32rem 0.65rem', fontSize: '0.82rem' }}
                    placeholder="Quick search MR#, patient, doctor..."
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                  />
                  <button type="submit" className="btn btn-secondary btn-sm" aria-label="Search">
                    <Search size={14} />
                  </button>
                </form>
              </search>
            )}
          </div>

          <div className="navbar-user-info">
            <NotificationBell />

            <div className="user-tag">
              <span className="user-name">
                {user?.firstname} {user?.lastname}
              </span>
              <span className="user-role-badge">{user?.group?.replace('_', ' ')}</span>
            </div>
            <button type="button" className="btn-logout" onClick={logout} title="Sign Out" aria-label="Sign Out">
              <LogOut size={15} />
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
