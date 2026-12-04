import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import PatientDetail from './pages/PatientDetail';
import MedicalHistory from './pages/MedicalHistory';
import Doctors from './pages/Doctors';
import Departments from './pages/Departments';
import Staff from './pages/Staff';
import Appointments from './pages/Appointments';
import OpdQueue from './pages/OpdQueue';
import Consultations from './pages/Consultations';
import Beds from './pages/Beds';
import Prescriptions from './pages/Prescriptions';
import Pharmacy from './pages/Pharmacy';
import Laboratory from './pages/Laboratory';
import Radiology from './pages/Radiology';
import Invoices from './pages/Invoices';
import Pricing from './pages/Pricing';
import FrontDeskCash from './pages/FrontDeskCash';
import DoctorShare from './pages/DoctorShare';
import Accounting from './pages/Accounting';
import Reports from './pages/Reports';
import Search from './pages/Search';
import Barcode from './pages/Barcode';
import Communications from './pages/Communications';
import AuditLogs from './pages/AuditLogs';
import Settings from './pages/Settings';

// Patient Portal Pages
import PatientHome from './pages/PatientPortal/PatientHome';
import BookDoctor from './pages/PatientPortal/BookDoctor';
import MyBookings from './pages/PatientPortal/MyBookings';
import MyPrescriptions from './pages/PatientPortal/MyPrescriptions';
import MyLabReports from './pages/PatientPortal/MyLabReports';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Authenticated Application Shell */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientDetail />} />
          <Route path="/medical-history" element={<MedicalHistory />} />
          <Route path="/doctors" element={<Doctors />} />
          <Route path="/departments" element={<Departments />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/opd-queue" element={<OpdQueue />} />
          <Route path="/consultations" element={<Consultations />} />
          <Route path="/consultations/visit/:appointmentId" element={<Consultations />} />
          <Route path="/beds" element={<Beds />} />
          <Route path="/prescriptions" element={<Prescriptions />} />
          <Route path="/pharmacy" element={<Pharmacy />} />
          <Route path="/laboratory" element={<Laboratory />} />
          <Route path="/radiology" element={<Radiology />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/cash-close" element={<FrontDeskCash />} />
          <Route path="/doctor-share" element={<DoctorShare />} />
          <Route path="/accounting" element={<Accounting />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/search" element={<Search />} />
          <Route path="/barcode" element={<Barcode />} />
          <Route path="/communications" element={<Communications />} />
          <Route path="/audit-logs" element={<AuditLogs />} />
          <Route path="/settings" element={<Settings />} />

          {/* Patient Portal Routes */}
          <Route path="/portal" element={<PatientHome />} />
          <Route path="/portal/book" element={<BookDoctor />} />
          <Route path="/portal/bookings" element={<MyBookings />} />
          <Route path="/portal/prescriptions" element={<MyPrescriptions />} />
          <Route path="/portal/lab-reports" element={<MyLabReports />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
