import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import HomeNavigation from '@/components/HomeNavigation';
import AdminViewStateProvider from '@/components/admin/AdminViewStateProvider';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import { Navigate } from 'react-router-dom';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Home from '@/pages/Home';
import { lazy, Suspense } from 'react';
import RouteTransitions from '@/components/mobile/RouteTransitions';
import PageLoading from '@/components/mobile/PageLoading';
const ClientDetail = lazy(() => import('@/pages/ClientDetail'));
const WorkerTimesheet = lazy(() => import('@/pages/WorkerTimesheet'));
const PolicyDocuments = lazy(() => import('@/pages/PolicyDocuments'));
const Storage = lazy(() => import('@/pages/Storage'));
const Complaints = lazy(() => import('@/pages/Complaints'));
const Incidents = lazy(() => import('@/pages/Incidents'));
const StaffAccess = lazy(() => import('@/pages/StaffAccess'));
const Organisation = lazy(() => import('@/pages/Organisation'));
const Settings = lazy(() => import('@/pages/Settings'));
const NdisGuide = lazy(() => import('@/pages/NdisGuide'));
const Centres = lazy(() => import('@/pages/Centres'));
import { ThemeProvider } from 'next-themes';
import PageRefreshProvider from '@/components/mobile/PageRefreshProvider';

const AuthenticatedApp = () => {
  const location = useLocation();
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Suspense fallback={<PageLoading />}>
    <RouteTransitions location={location}>
    <Routes location={location}>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/" element={<Home />} />
        <Route path="/clients/:id" element={<ClientDetail />} />
        <Route path="/clients/:id/:section" element={<ClientDetail />} />
        <Route path="/timesheet" element={<WorkerTimesheet />} />
        <Route path="/policies" element={<PolicyDocuments />} />
        <Route path="/storage" element={<Storage />} />
        <Route path="/complaints" element={<Complaints />} />
        <Route path="/incidents" element={<Incidents />} />
        <Route path="/staff-access" element={<StaffAccess />} />
        <Route path="/organisation" element={<Organisation />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/:topic" element={<Settings />} />
        <Route path="/ndis-guide" element={<NdisGuide />} />
        <Route path="/centres" element={<Centres />} />
        <Route path="/centres/:id" element={<Centres />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </RouteTransitions>
    </Suspense>
  );
};


function App() {

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AdminViewStateProvider>
            <ScrollToTop />
            <HomeNavigation />
            <PageRefreshProvider><AuthenticatedApp /></PageRefreshProvider>
          </AdminViewStateProvider>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
    </ThemeProvider>
  )
}

export default App