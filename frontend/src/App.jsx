import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const VerifyPage = lazy(() => import('./pages/VerifyPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));

function App() {
  const { isAuthenticated, user } = useAuthStore();
  const { initializeTheme } = useThemeStore();

  // Initialize theme on app mount to ensure sync
  useEffect(() => {
    initializeTheme();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-pulse text-muted-foreground">Cargando...</div></div>}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify" element={<VerifyPage />} />
      
      <Route
        path="/dashboard"
        element={
          isAuthenticated ? (
            <Layout>
              <Dashboard />
            </Layout>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      
      <Route
        path="/chat"
        element={
          isAuthenticated ? (
            <Layout>
              <ChatPage />
            </Layout>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      
      <Route
        path="/subscription"
        element={
          isAuthenticated ? (
            <Layout>
              <SubscriptionPage />
            </Layout>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route
        path="/admin/*"
        element={
          !isAuthenticated ? (
            <Navigate to="/admin/login" replace />
          ) : !user?.isAdmin ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <AdminLayout>
              <AdminDashboard />
            </AdminLayout>
          )
        }
      />
    </Routes>
    </Suspense>
  );
}

export default App;
