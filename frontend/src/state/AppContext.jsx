import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as services from '../services';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [demoUsers, setDemoUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const refreshDemoUsers = useCallback(async () => {
    const res = await services.getDemoUsers();
    if (res.ok) {
      setDemoUsers(res.data.users);
    }
  }, []);

  const refreshNotifications = useCallback(async (targetUserId) => {
    if (!targetUserId) {
      setNotifications([]);
      return;
    }
    const res = await services.getNotifications(targetUserId);
    if (res.ok) {
      setNotifications(res.data.notifications);
    }
  }, []);

  const refreshSession = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setAuthLoading(true);
      const res = await services.getSessionUser();
      const currentUser = res.ok ? res.data.user : null;
      setUser(currentUser);
      await Promise.all([refreshDemoUsers(), refreshNotifications(currentUser?.id || null)]);
      if (!silent) setAuthLoading(false);
      return res;
    },
    [refreshDemoUsers, refreshNotifications]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await services.getSessionUser();
      if (!active) return;
      const currentUser = res.ok ? res.data.user : null;
      setUser(currentUser);
      await Promise.all([refreshDemoUsers(), refreshNotifications(currentUser?.id || null)]);
      if (active) setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshDemoUsers, refreshNotifications]);

  const login = useCallback(
    async ({ regId, passkey }) => {
      const res = await services.login({ regId, passkey });
      if (res.ok) {
        setUser(res.data.user);
        await Promise.all([refreshDemoUsers(), refreshNotifications(res.data.user.id)]);
      }
      return res;
    },
    [refreshDemoUsers, refreshNotifications]
  );

  const signUp = useCallback(
    async (payload) => {
      const res = await services.signUp(payload);
      if (res.ok) {
        setUser(res.data.user);
        await Promise.all([refreshDemoUsers(), refreshNotifications(res.data.user.id)]);
      }
      return res;
    },
    [refreshDemoUsers, refreshNotifications]
  );

  const logout = useCallback(async () => {
    await services.logout();
    setUser(null);
    setNotifications([]);
  }, []);

  const quickSwitchUser = useCallback(
    async (userId) => {
      const res = await services.quickSwitchUser(userId);
      if (res.ok) {
        setUser(res.data.user);
        await Promise.all([refreshDemoUsers(), refreshNotifications(res.data.user.id)]);
      }
      return res;
    },
    [refreshDemoUsers, refreshNotifications]
  );

  const resetDemoData = useCallback(
    async (options = {}) => {
      const res = await services.resetDemoData(options);
      await refreshSession();
      return res;
    },
    [refreshSession]
  );

  const updateCurrentUser = useCallback((updatedUser) => {
    if (updatedUser) setUser(updatedUser);
  }, []);

  const markNotificationRead = useCallback(
    async (notificationId) => {
      if (!user) return;
      await services.markNotificationRead(user.id, notificationId);
      await refreshNotifications(user.id);
    },
    [user, refreshNotifications]
  );

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const value = {
    user,
    authLoading,
    demoUsers,
    notifications,
    unreadNotificationsCount,
    refreshSession,
    refreshNotifications,
    refreshDemoUsers,
    updateCurrentUser,
    markNotificationRead,
    login,
    signUp,
    logout,
    quickSwitchUser,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
