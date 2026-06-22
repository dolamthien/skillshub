import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { Toaster } from 'react-hot-toast';

import { AuthProvider, useAuth } from './contexts/AuthContext';
import { MenuProvider } from './contexts/MenuContext';
import { AppLayout } from './components/layout/AppLayout';

import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';
import TakeTest from './pages/TakeTest';
import TestHistory from './pages/TestHistory';
import { CampaignLanding } from './pages/CampaignLanding';
import AccountSettings from './pages/AccountSettings';
import LandingPage from './pages/LandingPage';
import { InstallPWA } from './components/InstallPWA';
import { PushNotificationListener } from './components/PushNotificationListener';

import './i18n/config';

function AppRoutes() {
  const { user, profile, activeRole, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
        <p className="text-slate-500 font-medium animate-pulse">Loading app...</p>
      </div>
    );
  }

  // Simplified routing logic relying on activeRole and user presence
  const isSetup = profile || activeRole;

  return (
    <BrowserRouter>
      <MenuProvider>
        <AppLayout>
          <Routes>
            <Route 
              path="/login" 
              element={(!user || user.isAnonymous) ? <Login /> : <Navigate to={(activeRole || profile?.role) === 'admin' ? '/admin' : '/dashboard'} replace />} 
            />
            
            <Route 
              path="/admin/*" 
              element={
                user && !user.isAnonymous && (activeRole || profile?.role) === 'admin' 
                  ? <AdminDashboard /> 
                  : <Navigate to="/dashboard" replace />
              } 
            />
            
            <Route 
              path="/dashboard" 
              element={
                user && !user.isAnonymous && (activeRole || profile?.role) === 'user' 
                  ? <UserDashboard /> 
                  : (user && !user.isAnonymous && (activeRole || profile?.role) === 'admin' ? <Navigate to="/admin" replace /> : <Navigate to="/login" replace />)
              } 
            />
            
            <Route path="/campaign/:code" element={<CampaignLanding />} />
            
            <Route path="/thank-you" element={
              <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6">
                <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center space-y-4">
                  <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                     <ClipboardList className="w-8 h-8" />
                  </div>
                  <h1 className="text-2xl font-black text-slate-900">Thank You!</h1>
                  <p className="text-slate-500 font-medium">Your SkillHub evaluation has been submitted successfully. You may now close this window.</p>
                </div>
              </div>
            } />

            <Route 
              path="/test/:testId" 
              element={<TakeTest />} 
            />
            
            <Route 
              path="/history" 
              element={user && !user.isAnonymous && (activeRole || profile?.role) === 'user' ? <TestHistory /> : <Navigate to="/dashboard" replace />} 
            />
            
            <Route 
              path="/profile" 
              element={user && !user.isAnonymous ? <AccountSettings /> : <Navigate to="/login" replace />} 
            />
            
            <Route 
              path="/" 
              element={<LandingPage />} 
            />
          </Routes>
        </AppLayout>
      </MenuProvider>
      <InstallPWA />
      <PushNotificationListener />
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

