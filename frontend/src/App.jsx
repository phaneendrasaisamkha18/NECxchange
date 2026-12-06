import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AppProvider, useApp } from './state/AppContext';
import { LoadingState } from './ui/components/EmptyState';
import { WelcomeScreen } from './ui/screens/WelcomeScreen';
import { LoginScreen } from './ui/screens/LoginScreen';
import { SignUpScreen } from './ui/screens/SignUpScreen';
import { ForgotPasskeyScreen } from './ui/screens/ForgotPasskeyScreen';
import { HubScreen } from './ui/screens/HubScreen';
import { BrowseScreen } from './ui/screens/BrowseScreen';
import { SellScreen } from './ui/screens/SellScreen';
import { ItemDetailScreen } from './ui/screens/ItemDetailScreen';
import { HistoryScreen } from './ui/screens/HistoryScreen';
import { AssistantScreen } from './ui/screens/AssistantScreen';
import { AdminPortalScreen } from './ui/screens/AdminPortalScreen';

function RequireStudent({ children }) {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-4">
        <LoadingState message="Restoring campus session..." />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnly({ children }) {
  const { user, authLoading } = useApp();
  const [searchParams] = useSearchParams();
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-4">
        <LoadingState />
      </div>
    );
  }
  if (user && searchParams.get('reset') !== '1') {
    return <Navigate to="/hub" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <PublicOnly>
                <WelcomeScreen />
              </PublicOnly>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnly>
                <LoginScreen />
              </PublicOnly>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnly>
                <SignUpScreen />
              </PublicOnly>
            }
          />
          <Route path="/forgot-passkey" element={<ForgotPasskeyScreen />} />

          <Route
            path="/hub"
            element={
              <RequireStudent>
                <HubScreen />
              </RequireStudent>
            }
          />
          <Route
            path="/browse"
            element={
              <RequireStudent>
                <BrowseScreen key="all" defaultMode="all" />
              </RequireStudent>
            }
          />
          <Route
            path="/donation-box"
            element={
              <RequireStudent>
                <BrowseScreen key="Donate" defaultMode="Donate" />
              </RequireStudent>
            }
          />
          <Route
            path="/sell"
            element={
              <RequireStudent>
                <SellScreen />
              </RequireStudent>
            }
          />
          <Route
            path="/item/:id"
            element={
              <RequireStudent>
                <ItemDetailScreen />
              </RequireStudent>
            }
          />
          <Route
            path="/history"
            element={
              <RequireStudent>
                <HistoryScreen />
              </RequireStudent>
            }
          />
          <Route
            path="/assistant"
            element={
              <RequireStudent>
                <AssistantScreen />
              </RequireStudent>
            }
          />

          <Route path="/admin" element={<AdminPortalScreen />} />
          <Route path="/admin/cases/:reportId" element={<AdminPortalScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
