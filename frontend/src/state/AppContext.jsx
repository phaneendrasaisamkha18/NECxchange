/**
 * @file Global student session, notifications, public config, demo-switcher, and API offline-mode React context.
 * @description Coordinates UI state across routes cleanly without direct localStorage calls.
 * @module @necxchange/frontend/state/AppContext
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as services from '../services';

const AppContext = createContext(null);

function defaultPublicConfig() {
  return {
    demoData: !services.getServiceStatus().hasBackend,
    apiVersion: 'unknown',
  };
}

function usePublicConfigState() {
  const [publicConfig, setPublicConfig] = useState(defaultPublicConfig);
  const [demoUsers, setDemoUsers] = useState([]);

  const refreshDemoUsers = useCallback(async (allowDemo) => {
    if (!allowDemo) {
      return setDemoUsers([]);
    }
    const res = await services.getDemoUsers();
    return setDemoUsers(res.ok ? res.data.users : []);
  }, []);

  const refreshPublicConfig = useCallback(async () => {
    const res = await services.getPublicConfig();
    const nextCfg = res.ok
      ? { demoData: Boolean(res.data?.demoData), apiVersion: res.data?.apiVersion || 'unknown' }
      : { demoData: false, apiVersion: 'unknown' };
    setPublicConfig(nextCfg);
    return nextCfg;
  }, []);

  return { publicConfig, demoUsers, refreshDemoUsers, refreshPublicConfig };
}

function useSessionLoaders() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [serviceStatus, setServiceStatus] = useState(() => services.getServiceStatus());
  const cfgState = usePublicConfigState();

  const refreshNotifications = useCallback(async (targetUserId) => {
    const res = targetUserId ? await services.getNotifications(targetUserId) : null;
    setNotifications(res && res.ok ? res.data.notifications : []);
  }, []);

  return {
    user,
    setUser,
    authLoading,
    setAuthLoading,
    notifications,
    setNotifications,
    serviceStatus,
    setServiceStatus,
    refreshNotifications,
    ...cfgState,
  };
}

async function applySyncedSession(state, [res, cfg]) {
  const current = res.ok ? res.data.user : null;
  state.setUser(current);
  await Promise.all([
    state.refreshDemoUsers(cfg.demoData),
    state.refreshNotifications(current ? current.id : null),
  ]);
  return res;
}

async function runSessionRefresh(state, silent) {
  if (!silent) {
    state.setAuthLoading(true);
  }
  const res = await applySyncedSession(
    state,
    await Promise.all([services.getSessionUser(), state.refreshPublicConfig()])
  );
  if (!silent) {
    state.setAuthLoading(false);
  }
  return res;
}

function useAuthMutations(state) {
  const { setUser, setNotifications, publicConfig, refreshDemoUsers, refreshNotifications } = state;
  const sync = useCallback(
    async (res) => {
      if (res.ok) {
        setUser(res.data.user);
        await Promise.all([
          refreshDemoUsers(publicConfig.demoData),
          refreshNotifications(res.data.user.id),
        ]);
      }
      return res;
    },
    [setUser, publicConfig.demoData, refreshDemoUsers, refreshNotifications]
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
  const {
    setUser,
    setAuthLoading,
    setServiceStatus,
    refreshPublicConfig,
    refreshDemoUsers,
    refreshNotifications,
  } = state;

  useEffect(() => services.subscribeServiceStatus(setServiceStatus), [setServiceStatus]);
  useEffect(() => {
    let active = true;
    const syncOnce = async () => {
      const pair = await Promise.all([services.getSessionUser(), refreshPublicConfig()]);
      if (!active) {
        return;
      }
      await applySyncedSession({ setUser, refreshDemoUsers, refreshNotifications }, pair);
      if (active) {
        setAuthLoading(false);
      }
    };
    syncOnce();
    return () => {
      active = false;
    };
  }, [setUser, setAuthLoading, refreshPublicConfig, refreshDemoUsers, refreshNotifications]);
}

function useRecoverySessionSync(state, refreshSession) {
  const { serviceStatus, publicConfig } = state;
  const prevConnRef = useRef(serviceStatus?.connectionState);

  useEffect(() => {
    const curr = serviceStatus?.connectionState;
    const recovered = prevConnRef.current !== 'online' && curr === 'online';
    prevConnRef.current = curr;
    if (recovered && publicConfig.apiVersion === 'unknown') {
      refreshSession({ silent: true });
    }
  }, [serviceStatus?.connectionState, publicConfig.apiVersion, refreshSession]);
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
 * Provide student session, public config, notification feed, and connectivity banner state.
 *
 * @param {{ children: import('react').ReactNode }} props - Children elements.
 * @returns {import('react').ReactElement} Context provider element.
 */
export function AppProvider({ children }) {
  const state = useSessionLoaders();
  const authActions = useAuthMutations(state);
  useInitialSessionSync(state);
  useRecoverySessionSync(state, authActions.refreshSession);
  const extraHandlers = useContextHandlers(state, authActions);

  const value = {
    user: state.user,
    authLoading: state.authLoading,
    demoUsers: state.demoUsers,
    publicConfig: state.publicConfig,
    notifications: state.notifications,
    serviceStatus: state.serviceStatus,
    unreadNotificationsCount: state.notifications.filter((item) => !item.read).length,
    refreshDemoUsers: state.refreshDemoUsers,
    refreshPublicConfig: state.refreshPublicConfig,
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
