/**
 * @file Authenticated student application shell with responsive navigation, skip link, and focus restoration.
 * @description Provides top bar, offline notice, mobile bottom nav (>=44px touch targets), and aria-live announcements.
 * @module @necxchange/frontend/ui/components/AppShell
 */

import { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Compass,
  History,
  LogOut,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { maskIdentityCode } from '../../lib/format.js';
import { useApp } from '../../state/AppContext.jsx';
import { BrandLogo } from './BrandLogo.jsx';
import { IdText } from './IdText.jsx';
import { OfflineBanner } from './OfflineBanner.jsx';

const MAX_INITIAL_CHARS = 2;

/**
 * Derives up to two uppercase initials from a student's full name.
 * @param {string | undefined} fullName - Student display name.
 * @returns {string} Up to two uppercase initials.
 */
function buildInitials(fullName) {
  if (!fullName) {
    return 'NC';
  }
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, MAX_INITIAL_CHARS)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/**
 * Builds the 5-item student navigation configuration with current alert count badge.
 * @param {number} notificationCount - Unread student alerts.
 * @returns {Array<object>} Ordered navigation item definitions.
 */
function createNavItems(notificationCount) {
  return [
    { to: '/browse', label: 'Browse', icon: ShoppingBag, badge: 0 },
    { to: '/sell', label: 'Sell/Donate', icon: PlusCircle, badge: 0 },
    { to: '/history', label: 'History', icon: History, badge: notificationCount },
    { to: '/assistant', label: 'Campus Advisor', icon: Compass, badge: 0 },
    { to: '/hub', label: 'Impact Hub', icon: BarChart3, badge: 0 },
  ];
}

/**
 * Renders the top desktop navigation links strip.
 * @param {object} props - Student navigation definitions.
 * @returns {JSX.Element} Primary navigation landmark for desktop viewports.
 */
function DesktopNavLinks(props) {
  const { navItems } = props;
  return (
    <nav aria-label="Primary student navigation" className="hidden items-center gap-1 md:flex">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative inline-flex min-h-[44px] items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text ${
                isActive
                  ? 'border-accent-text text-ink'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`
            }
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{item.label}</span>
            {item.badge > 0 && (
              <span className="rounded-full bg-accent-text px-1.5 py-0.5 text-xs font-semibold tabular-nums leading-none text-card">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

/**
 * Renders the right-hand header utility controls (Admin portal link and Sign Out action).
 * @param {object} props - Signed-in user, initials string, and logout handler.
 * @returns {JSX.Element} Header utility action bar.
 */
function HeaderUtilityActions(props) {
  const { user, initials, onLogout } = props;
  return (
    <div className="flex items-center gap-1.5">
      <Link
        to="/admin"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-rule-strong bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        title="Switch to Faculty / Anti-Ragging Admin Portal"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden sm:inline">Admin</span>
      </Link>

      {user && (
        <div className="flex items-center gap-1.5 border-l border-hairline pl-1.5">
          <span
            title={user.fullName}
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-xs font-semibold text-ink sm:inline-flex"
          >
            {initials}
          </span>
          <IdText className="hidden rounded border border-border bg-canvas px-2 py-1 text-xs text-ink-soft lg:inline-flex">
            {maskIdentityCode(user.regId)}
          </IdText>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate hover:bg-crimson-tint hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Renders the top navigation header bar with offline notice, brand lockup, and navigation.
 * @param {object} props - User session, initials, navigation items, and logout handler.
 * @returns {JSX.Element} Sticky header banner element.
 */
function AppHeaderBar(props) {
  const { user, initials, navItems, onLogout } = props;

  return (
    <header role="banner" className="sticky top-0 z-30 border-b border-hairline bg-white">
      <OfflineBanner />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
        <Link
          to="/hub"
          className="inline-flex min-h-[44px] items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        >
          <BrandLogo variant="nav" />
        </Link>
        <DesktopNavLinks navItems={navItems} />
        <HeaderUtilityActions user={user} initials={initials} onLogout={onLogout} />
      </div>
    </header>
  );
}

/**
 * Renders the fixed 5-tab mobile bottom navigation bar with >=44px tap targets.
 * @param {object} props - Mobile navigation items list.
 * @returns {JSX.Element} Mobile bottom navigation bar.
 */
function AppMobileBottomNav(props) {
  const { navItems } = props;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-white md:hidden"
    >
      <div className="grid h-16 grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex min-h-[44px] flex-col items-center justify-center gap-1 border-t-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text ${
                  isActive
                    ? 'border-accent-text bg-canvas text-ink'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`
              }
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="max-w-full truncate px-0.5">
                {item.label === 'Campus Advisor' ? 'Advisor' : item.label}
              </span>
              {item.badge > 0 && (
                <span className="absolute right-2 top-1 rounded-full bg-accent-text px-1.5 text-xs font-semibold tabular-nums text-card">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Renders optional page title, subtitle, and right-aligned actions bar above main view body.
 * @param {object} props - Title, subtitle, and optional actions element.
 * @returns {JSX.Element | null} Page heading block or null when absent.
 */
function PageTitleHeader(props) {
  const { title, subtitle, actions } = props;
  if (!title && !subtitle && !actions) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule-strong pb-3">
      <div className="space-y-1">
        {title && (
          <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
            {title}
          </h1>
        )}
        {subtitle && <p className="text-sm text-slate">{subtitle}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

/**
 * Renders the main authenticated campus layout wrapper with keyboard skip link and document title sync.
 * @param {object} props - Optional page title, subtitle, action controls, and main content children.
 * @returns {JSX.Element} Full responsive portal shell.
 */
export function AppShell(props) {
  const { title, subtitle, actions, children } = props;
  const { user, logout, notificationCount } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef(null);

  useEffect(() => {
    const suffix = 'NECxchange — NEC Campus Academic Gear Exchange';
    document.title = title ? `${title} — NECxchange` : suffix;
  }, [title]);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = createNavItems(notificationCount);
  const initials = buildInitials(user?.fullName);

  return (
    <div className="relative z-10 flex min-h-screen flex-col pb-20 md:pb-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        Skip to main content
      </a>

      <div aria-live="polite" className="sr-only">
        {title ? `Navigated to ${title}` : ''}
      </div>

      <AppHeaderBar user={user} initials={initials} navItems={navItems} onLogout={handleLogout} />

      <main
        ref={mainRef}
        id="main-content"
        role="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-7 focus:outline-none"
      >
        <PageTitleHeader title={title} subtitle={subtitle} actions={actions} />
        {children}
      </main>

      <AppMobileBottomNav navItems={navItems} />
    </div>
  );
}
