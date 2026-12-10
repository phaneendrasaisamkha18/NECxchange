/**
 * @file Lazy-loaded application router with route-guard wrappers and accessible Suspense boundaries.
 * @description Splits feature bundles so initial JS stays lightweight while preserving exact URLs.
 * @module @necxchange/frontend/App
 */

import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AppProvider, useApp } from './state/AppContext';
import { DraftingBackdrop } from './ui/components/DraftingBackdrop';
import { LoadingState } from './ui/components/EmptyState';
import { OfflineBanner } from './ui/components/OfflineBanner';

const WelcomeScreen = lazy(() =>
  import('./ui/screens/WelcomeScreen').then((mod) => ({ default: mod.WelcomeScreen }))
);
const LoginScreen = lazy(() =>
  import('./ui/screens/LoginScreen').then((mod) => ({ default: mod.LoginScreen }))
);
const SignUpScreen = lazy(() =>
  import('./ui/screens/SignUpScreen').then((mod) => ({ default: mod.SignUpScreen }))
);
const ForgotPasskeyScreen = lazy(() =>
  import('./ui/screens/ForgotPasskeyScreen').then((mod) => ({ default: mod.ForgotPasskeyScreen }))
);
const HubScreen = lazy(() =>
  import('./ui/screens/HubScreen').then((mod) => ({ default: mod.HubScreen }))
);
const BrowseScreen = lazy(() =>
  import('./ui/screens/BrowseScreen').then((mod) => ({ default: mod.BrowseScreen }))
);
const SellScreen = lazy(() =>
  import('./ui/screens/SellScreen').then((mod) => ({ default: mod.SellScreen }))
);
const ItemDetailScreen = lazy(() =>
  import('./ui/screens/ItemDetailScreen').then((mod) => ({ default: mod.ItemDetailScreen }))
);
const HistoryScreen = lazy(() =>
  import('./ui/screens/HistoryScreen').then((mod) => ({ default: mod.HistoryScreen }))
);
const AssistantScreen = lazy(() =>
  import('./ui/screens/AssistantScreen').then((mod) => ({ default: mod.AssistantScreen }))
);
const AdminPortalScreen = lazy(() =>
  import('./ui/screens/AdminPortalScreen').then((mod) => ({ default: mod.AdminPortalScreen }))
);

function FullPageLoader(props) {
  return (
    <div className="flex min-h-screen flex-col bg-vellum">
      <OfflineBanner />
      <div className="flex flex-1 items-center justify-center p-4">
        <LoadingState message={props.message} />
      </div>
    </div>
  );
}

function RequireStudent(props) {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return <FullPageLoader message="Restoring campus session..." />;
  }
  return user ? props.children : <Navigate to="/login" replace />;
}

function PublicOnly(props) {
  const { user, authLoading } = useApp();
  const [searchParams] = useSearchParams();
  if (authLoading) {
    return <FullPageLoader />;
  }
  return user && searchParams.get('reset') !== '1' ? (
    <Navigate to="/hub" replace />
  ) : (
    props.children
  );
}

function AppRoutes() {
  return (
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
      <Route
        path="/advisor"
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
  );
}

/**
 * Root NECxchange SPA container with code-split routes and session provider.
 *
 * @returns {import('react').ReactElement} Mounted application tree.
 */
export default function App() {
  return (
    <AppProvider>
      <DraftingBackdrop />
      <BrowserRouter>
        <Suspense fallback={<FullPageLoader message="Loading view..." />}>
          <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
}
