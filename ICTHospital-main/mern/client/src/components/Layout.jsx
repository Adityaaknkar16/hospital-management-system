import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
} from 'lucide-react';

const Layout = () => {
  const { user, logout, hasPermission } = useAuth();

  const menuSections = [
    {
      title: 'Clinical & Front Desk',
      items: [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard },
        { label: 'Patients', path: '/patients', icon: Users, perm: 'patient_view' },
        { label: 'OPD Queue', path: '/opd-queue', icon: Activity, perm: 'appointment_view' },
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
      ],
    },
    {
      title: 'Finance & Records',
      items: [
        { label: 'Invoices & Billing', path: '/invoices', icon: Receipt, perm: 'invoice_view' },
        { label: 'Accounting', path: '/accounting', icon: DollarSign, perm: 'accounting' },
        { label: 'Reports', path: '/reports', icon: BarChart3, perm: 'bed_view' },
      ],
    },
    {
      title: 'Administration',
      items: [
        { label: 'Settings & Roles', path: '/settings', icon: SettingsIcon, adminOnly: true },
      ],
    },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <Hospital size={26} color="#38bdf8" />
          <div className="sidebar-brand">
            ICTHospital
            <span className="sidebar-badge">MERN</span>
          </div>
        </div>

        <nav className="sidebar-menu">
          {menuSections.map((section, idx) => {
            const visibleItems = section.items.filter(item => {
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
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button className="btn-logout" onClick={logout} style={{ width: '100%', justifyContent: 'center' }}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-wrapper">
        <header className="top-navbar">
          <div>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Main Hospital Branch</span>
          </div>
          <div className="navbar-user-info">
            <div className="user-tag">
              <span className="user-name">{user?.firstname} {user?.lastname}</span>
              <span className="user-role-badge">{user?.group}</span>
            </div>
            <button className="btn-logout" onClick={logout} title="Sign Out">
              <LogOut size={15} />
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;

