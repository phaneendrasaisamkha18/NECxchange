/**
 * @file Global student session, notifications, demo-switcher, and API offline-mode React context.
 * @description Coordinates UI state across routes cleanly without direct localStorage calls.
 * @module @necxchange/frontend/state/AppContext
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as services from '../services';

const AppContext = createContext(null);

function useSessionLoaders() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [demoUsers, setDemoUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [serviceStatus, setServiceStatus] = useState(() => services.getServiceStatus());

  const refreshDemoUsers = useCallback(async () => {
    const res = await services.getDemoUsers();
    if (res.ok) {
      setDemoUsers(res.data.users);
    }
  }, []);

  const refreshNotifications = useCallback(async (targetUserId) => {
    const res = targetUserId ? await services.getNotifications(targetUserId) : null;
    setNotifications(res && res.ok ? res.data.notifications : []);
  }, []);

  return {
    user,
    setUser,
    authLoading,
    setAuthLoading,
    demoUsers,
    notifications,
    setNotifications,
    serviceStatus,
    setServiceStatus,
    refreshDemoUsers,
    refreshNotifications,
  };
}

async function runSessionRefresh(state, silent) {
  if (!silent) {
    state.setAuthLoading(true);
  }
  const res = await services.getSessionUser();
  const current = res.ok ? res.data.user : null;
  state.setUser(current);
  await Promise.all([
    state.refreshDemoUsers(),
    state.refreshNotifications(current ? current.id : null),
  ]);
  if (!silent) {
    state.setAuthLoading(false);
  }
  return res;
}

function useAuthMutations(state) {
  const { setUser, setNotifications, refreshDemoUsers, refreshNotifications } = state;
  const sync = useCallback(
    async (res) => {
      if (res.ok) {
        setUser(res.data.user);
        await Promise.all([refreshDemoUsers(), refreshNotifications(res.data.user.id)]);
      }
      return res;
    },
    [setUser, refreshDemoUsers, refreshNotifications]
  );
  const login = useCallback((creds) => services.login(creds).then(sync), [sync]);
  const signUp = useCallback((payload) => services.signUp(payload).then(sync), [sync]);
  const quickSwitchUser = useCallback((id) => services.quickSwitchUser(id).then(sync), [sync]);
  const refreshSession = useCallback(
    ({ silent = false } = {}) => runSessionRefresh(state, silent),
    [state]
  );
  const logout = useCallback(async () => {
    await services.logout();
    setUser(null);
    setNotifications([]);
  }, [setUser, setNotifications]);
  return { refreshSession, login, signUp, quickSwitchUser, logout };
}

function useInitialSessionSync(state) {
  const { setUser, setAuthLoading, setServiceStatus, refreshDemoUsers, refreshNotifications } =
    state;
  useEffect(() => services.subscribeServiceStatus(setServiceStatus), [setServiceStatus]);
  useEffect(() => {
    let active = true;
    services.getSessionUser().then(async (res) => {
      if (!active) {
        return;
      }
      const current = res.ok ? res.data.user : null;
      setUser(current);
      await Promise.all([refreshDemoUsers(), refreshNotifications(current ? current.id : null)]);
      if (active) {
        setAuthLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [setUser, setAuthLoading, refreshDemoUsers, refreshNotifications]);
}

function useContextHandlers(state, authActions) {
  const { user, setUser, refreshNotifications } = state;
  return {
    updateCurrentUser: useCallback((updated) => updated && setUser(updated), [setUser]),
    markNotificationRead: useCallback(
      async (notifId) => {
        if (user) {
          await services.markNotificationRead(user.id, notifId);
          await refreshNotifications(user.id);
        }
      },
      [user, refreshNotifications]
    ),
    resetDemoData: useCallback(
      async (opts = {}) => {
        const res = await services.resetDemoData(opts);
        await authActions.refreshSession();
        return res;
      },
      [authActions]
    ),
  };
}

/**
 * Provide student session, notification feed, demo switcher, and connectivity banner state.
 *
 * @param {{ children: import('react').ReactNode }} props - Children elements.
 * @returns {import('react').ReactElement} Context provider element.
 */
export function AppProvider({ children }) {
  const state = useSessionLoaders();
  const authActions = useAuthMutations(state);
  useInitialSessionSync(state);
  const extraHandlers = useContextHandlers(state, authActions);

  const value = {
    user: state.user,
    authLoading: state.authLoading,
    demoUsers: state.demoUsers,
    notifications: state.notifications,
    serviceStatus: state.serviceStatus,
    unreadNotificationsCount: state.notifications.filter((item) => !item.read).length,
    refreshDemoUsers: state.refreshDemoUsers,
    refreshNotifications: state.refreshNotifications,
    ...extraHandlers,
    ...authActions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/**
 * Read active student context inside NECxchange components.
 *
 * @returns {object} Session and service state context.
 */
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
