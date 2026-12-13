import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { AndroidBackButton, DeepLinkHandler, RecoveryRedirect } from './auth/DeepLinks';
import { Splash } from './components/ui';
import SetupNeeded from './screens/SetupNeeded';
import SignIn from './screens/auth/SignIn';
import CreateAccount from './screens/auth/CreateAccount';
import ForgotPassword from './screens/auth/ForgotPassword';
import CheckEmail from './screens/auth/CheckEmail';
import ResetPassword from './screens/auth/ResetPassword';
import NoAccess from './screens/auth/NoAccess';
import ErrorScreen from './screens/ErrorScreen';
import Home from './screens/Home';
import ProjectCalendar from './screens/project/ProjectCalendar';
import ReportForm from './screens/project/ReportForm';
import TeamScreen from './screens/team/TeamScreen';
import NearMissForm from './screens/project/NearMissForm';
import NearMissList from './screens/project/NearMissList';
import ProfileScreen from './screens/profile/ProfileScreen';
import MyEntries from './screens/profile/MyEntries';
import UploadsScreen from './screens/profile/UploadsScreen';
import RequestsScreen from './screens/requests/RequestsScreen';

/** Sign-in pages: once signed in, go to the app. */
function PublicOnly({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (state.status === 'loading') return <Splash />;
  if (state.status !== 'signedOut') return <Navigate to={from ?? '/'} replace />;
  return children;
}

/** App pages: need a signed-in, active team member. */
function RequireAccess({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const { pathname } = useLocation();
  switch (state.status) {
    case 'loading':
      return <Splash />;
    case 'signedOut':
      return <Navigate to="/sign-in" replace state={{ from: pathname }} />;
    case 'noAccess':
      return <NoAccess reason={state.reason} />;
    case 'error':
      return <ErrorScreen message={state.message} />;
    case 'ready':
      return children;
  }
}

/** Pages for account owners and admins. (The database enforces this too.) */
function AdminOnly({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  if (state.status === 'ready' && state.profile.role === 'user') return <Navigate to="/" replace />;
  return children;
}

/** Pages for account owners only. (The database enforces this too.) */
function OwnerOnly({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  if (state.status === 'ready' && state.profile.role !== 'owner') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  if (!supabase) return <SetupNeeded />;
  return (
    <AuthProvider>
      <BrowserRouter>
        <DeepLinkHandler />
        <AndroidBackButton />
        <RecoveryRedirect />
        <Routes>
          <Route path="/sign-in" element={<PublicOnly><SignIn /></PublicOnly>} />
          <Route path="/create-account" element={<PublicOnly><CreateAccount /></PublicOnly>} />
          <Route path="/forgot-password" element={<PublicOnly><ForgotPassword /></PublicOnly>} />
          <Route path="/check-email" element={<CheckEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/projects/:projectId" element={<RequireAccess><ProjectCalendar /></RequireAccess>} />
          <Route path="/projects/:projectId/new" element={<RequireAccess><ReportForm /></RequireAccess>} />
          <Route path="/projects/:projectId/reports/:reportId/edit" element={<RequireAccess><ReportForm /></RequireAccess>} />
          <Route path="/projects/:projectId/near-misses" element={<RequireAccess><NearMissList /></RequireAccess>} />
          <Route path="/projects/:projectId/near-misses/new" element={<RequireAccess><NearMissForm /></RequireAccess>} />
          <Route path="/profile" element={<RequireAccess><ProfileScreen /></RequireAccess>} />
          <Route path="/profile/entries" element={<RequireAccess><MyEntries /></RequireAccess>} />
          <Route path="/profile/uploads" element={<RequireAccess><UploadsScreen /></RequireAccess>} />
          <Route path="/requests" element={<RequireAccess><OwnerOnly><RequestsScreen /></OwnerOnly></RequireAccess>} />
          <Route path="/team" element={<RequireAccess><AdminOnly><TeamScreen /></AdminOnly></RequireAccess>} />
          <Route path="/*" element={<RequireAccess><Home /></RequireAccess>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
