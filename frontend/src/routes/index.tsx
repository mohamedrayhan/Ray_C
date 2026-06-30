import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MainLayout } from '../components/layout/MainLayout';
import { Login } from '../pages/Login';
import { Dashboard } from '../pages/Dashboard';
import { Users } from '../pages/Users';
import { Customers } from '../pages/Customers';
import { Leads } from '../pages/Leads';
import { Appointments } from '../pages/Appointments';
import { SiteSurveys } from '../pages/SiteSurveys';
import { Proposals } from '../pages/Proposals';
import { Orders } from '../pages/Orders';
import { Projects } from '../pages/Projects';
import { Handover } from '../pages/Handover';
import { Complaints } from '../pages/Complaints';
import { Inventory } from '../pages/Inventory';
import { NotFound } from '../pages/NotFound';
import { Loader2 } from 'lucide-react';

const PrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#0d0e12] text-purple-500">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<Login />} />

      {/* Protected application routes */}
      <Route
        path="/"
        element={
          <PrivateRoute>
            <MainLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="users" element={<Users />} />
        <Route path="admin" element={<Users />} />
        <Route path="customers" element={<Customers />} />
        <Route path="leads" element={<Leads />} />
        <Route path="appointments" element={<Appointments />} />
        <Route path="surveys" element={<SiteSurveys />} />
        <Route path="proposals" element={<Proposals />} />
        <Route path="orders" element={<Orders />} />
        <Route path="projects" element={<Projects />} />
        <Route path="handover" element={<Handover />} />
        <Route path="complaints" element={<Complaints />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
};
