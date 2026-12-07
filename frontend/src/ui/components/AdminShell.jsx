/**
 * @file Faculty & Anti-Ragging Administration layout shell with accessible sidebar navigation.
 * @description Provides skip link, offline mode banner, high-contrast navy sidebar, and document title management.
 * @module @necxchange/frontend/ui/components/AdminShell
 */

import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, Flag, KeyRound, RotateCcw, ShieldAlert, Users } from 'lucide-react';
import { OfflineBanner } from './OfflineBanner.jsx';

/**
 * Builds the Admin Console sidebar navigation entries with current badge counts.
 * @param {object} counts - Counts for pending reports, flags, and roster rows.
 * @returns {Array<object>} Ordered admin navigation tabs.
 */
function buildAdminNavItems(counts) {
  return [
    { id: 'overview', label: 'Overview & Audit Log', icon: BarChart3, count: null },
    { id: 'reports', label: 'Safety Reports', icon: ShieldAlert, count: counts.openReportCount },
    { id: 'flags', label: 'Wrong-OTP Flags', icon: KeyRound, count: counts.flagCount },
    { id: 'roster', label: 'NEC Student Roster', icon: Users, count: counts.rosterCount },
  ];
}

/**
 * Renders the sidebar footer utility links (Return to student portal, Reset Demo, Lock Session).
 * @param {object} props - Optional demo reset and admin lock callbacks.
 * @returns {JSX.Element} Sidebar footer action group.
 */
function AdminSidebarFooter(props) {
  const { onResetDemo, onLockAdmin } = props;
  return (
    <div className="mt-6 space-y-2 border-t border-white/15 pt-4">
      <Link
        to="/browse"
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/25 bg-navy-hover px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        Switch to Student Portal
      </Link>

      {onResetDemo && (
        <button
          type="button"
          onClick={onResetDemo}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-vellum hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Reset Demo Dataset
        </button>
      )}

      {onLockAdmin && (
        <button
          type="button"
          onClick={onLockAdmin}
          className="min-h-[44px] w-full rounded-lg py-1.5 text-center text-xs font-medium text-vellum hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        >
          Lock Admin Session
        </button>
      )}
    </div>
  );
}

/**
 * Renders the navy sidebar navigation and governance console utility controls.
 * @param {object} props - Active tab state, tab counts, and reset/lock handlers.
 * @returns {JSX.Element} Responsive sidebar navigation landmark.
 */
function AdminSidebarNav(props) {
  const {
    activeTab,
    onSelectTab,
    openReportCount,
    flagCount,
    rosterCount,
    onResetDemo,
    onLockAdmin,
  } = props;
  const navItems = buildAdminNavItems({ openReportCount, flagCount, rosterCount });

  return (
    <aside
      aria-label="Faculty administration navigation"
      className="flex w-full flex-col justify-between border-b border-navy-hover bg-navy p-5 text-white lg:min-h-screen lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r"
    >
      <div className="space-y-6">
        <div className="space-y-2 border-b border-white/15 pb-4">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-widest text-vellum">
            <Flag className="h-3.5 w-3.5 text-brass" strokeWidth={1.75} aria-hidden="true" />
            <span>NEC Anti-Ragging Desk</span>
          </div>
          <div className="font-serif text-xl font-bold text-white">Governance Console</div>
        </div>

        <nav aria-label="Governance sections" className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                  active ? 'bg-white text-navy' : 'text-vellum hover:bg-navy-hover hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.count !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                      active ? 'bg-navy text-white' : 'bg-navy-hover text-vellum'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <AdminSidebarFooter onResetDemo={onResetDemo} onLockAdmin={onLockAdmin} />
    </aside>
  );
}

/**
 * Renders the Faculty / Anti-Ragging Governance Console layout shell.
 * @param {object} props - Sidebar state props and rendered admin console children.
 * @returns {JSX.Element} Full responsive admin workspace.
 */
export function AdminShell(props) {
  const { children, ...sidebarProps } = props;

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-vellum">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to admin workspace
      </a>

      <OfflineBanner />

      <div className="flex flex-1 flex-col lg:flex-row">
        <AdminSidebarNav {...sidebarProps} />
        <main
          id="admin-main-content"
          role="main"
          tabIndex={-1}
          className="w-full max-w-6xl flex-1 space-y-6 p-5 focus:outline-none sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
