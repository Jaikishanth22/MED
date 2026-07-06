import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import PatientRegister from './pages/PatientRegister';
import Dashboard from './pages/Dashboard';
import PatientsList from './pages/PatientsList';
import AppointmentsPage from './pages/AppointmentsPage';
import DoctorPortal from './pages/DoctorPortal';
import NursePortal from './pages/NursePortal';
import ReceptionPortal from './pages/ReceptionPortal';
import LabPortal from './pages/LabPortal';
import PharmacyPortal from './pages/PharmacyPortal';
import BillingDesk from './pages/BillingDesk';
import LogisticsHub from './pages/LogisticsHub';
import ReportsPage from './pages/ReportsPage';
import AdminPortal from './pages/AdminPortal';
import PatientPortal from './pages/PatientPortal';

// Smart dispatcher for the root '/' route
function RootDispatcher() {
  const userString = localStorage.getItem('medflow_user');
  if (!userString) {
    return <Navigate to="/login" replace />;
  }

  const user = JSON.parse(userString);
  
  switch (user.role) {
    case 'ADMIN':
      return <Dashboard />;
    case 'DOCTOR':
      return <Navigate to="/doctor" replace />;
    case 'NURSE':
      return <Navigate to="/nurse" replace />;
    case 'RECEPTIONIST':
      return <Navigate to="/reception" replace />;
    case 'LAB_TECH':
      return <Navigate to="/lab" replace />;
    case 'PHARMACIST':
      return <Navigate to="/pharmacy" replace />;
    case 'PATIENT':
      return <Navigate to="/patient-portal" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
}

// Route guard to check user token and redirect to login if missing
interface GuardProps {
  children: React.ReactNode;
}
function AuthGuard({ children }: GuardProps) {
  const token = localStorage.getItem('medflow_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Public Out-of-Console Portals */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<PatientRegister />} />

        {/* Doctor Portal - Standalone Custom Layout */}
        <Route 
          path="/doctor" 
          element={
            <AuthGuard>
              <DoctorPortal />
            </AuthGuard>
          } 
        />

        {/* Patient Portal - Standalone Custom Layout */}
        <Route 
          path="/patient-portal" 
          element={
            <AuthGuard>
              <PatientPortal />
            </AuthGuard>
          } 
        />

        {/* Authenticated Administrative Core Console Portals */}
        <Route
          path="/*"
          element={
            <AuthGuard>
              <Layout>
                <Routes>
                  {/* Root routes */}
                  <Route path="/" element={<RootDispatcher />} />

                  {/* Core administrative modules */}
                  <Route path="/patients" element={<PatientsList />} />
                  <Route path="/appointments" element={<AppointmentsPage />} />
                  <Route path="/nurse" element={<NursePortal />} />
                  <Route path="/reception" element={<ReceptionPortal />} />
                  <Route path="/lab" element={<LabPortal />} />
                  <Route path="/pharmacy" element={<PharmacyPortal />} />
                  <Route path="/billing" element={<BillingDesk />} />
                  <Route path="/beds" element={<NursePortal />} />
                  <Route path="/inventory" element={<PharmacyPortal />} />
                  
                  {/* Logistics operations */}
                  <Route path="/bloodbank" element={<LogisticsHub />} />
                  <Route path="/ambulances" element={<LogisticsHub />} />

                  {/* Admin Console & Analytics reporting */}
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/settings" element={<AdminPortal />} />
                  <Route path="/audit-logs" element={<AdminPortal />} />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            </AuthGuard>
          }
        />
      </Routes>
    </Router>
  );
}
