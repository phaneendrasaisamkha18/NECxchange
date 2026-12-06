import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  ShoppingBag,
  PlusCircle,
  History,
  BookOpenCheck,
  ShieldCheck,
  LogOut,
  Recycle,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { DraftingBackdrop } from './sketches/DraftingBackdrop';

export function AppShell({ title, subtitle, actions, backdropVariant = 'default', children }) {
  const { user, logout, unreadNotificationsCount } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/hub', label: 'Hub', icon: Home },
    { to: '/browse', label: 'Buy', icon: ShoppingBag },
    { to: '/sell', label: 'Sell', icon: PlusCircle },
    { to: '/history', label: 'History', icon: History, badge: unreadNotificationsCount },
    { to: '/assistant', label: 'Campus Advisor', icon: BookOpenCheck },
  ];

  const initials = (user?.fullName || 'ST')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative flex min-h-screen flex-col pb-20 md:pb-12">
      <DraftingBackdrop variant={backdropVariant} />

      <header className="sticky top-0 z-30 border-b border-hairline bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link
            to="/hub"
            className="flex min-w-0 shrink-0 items-center gap-2.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy text-white"
              aria-hidden="true"
            >
              <Recycle className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-serif text-lg font-semibold text-ink">
                  NECxchange
                </span>
                {user?.gender && (
                  <span className="hidden font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy sm:inline-flex">
                    · {user.gender} Portal
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 truncate font-mono text-xs text-slate">
                <span>{user?.regId}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {user?.year} Yr {user?.branch}
                </span>
              </div>
            </div>
          </Link>

          <nav className="hidden h-full items-center gap-4 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex h-full items-center gap-1.5 whitespace-nowrap border-b-2 px-1 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                      isActive
                        ? 'border-teal text-ink'
                        : 'border-transparent text-slate hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="rounded bg-navy px-1.5 py-0.5 font-mono text-xs font-medium text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-muted bg-white px-2.5 py-1.5 text-xs font-medium text-ink hover:border-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              title="Switch to Faculty / Anti-Ragging Admin Portal"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 text-navy"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Admin</span>
            </Link>

            {user && (
              <div className="flex items-center gap-2 border-l border-hairline pl-2.5">
                <span
                  title={user.fullName}
                  className="hidden h-7 w-7 items-center justify-center rounded-full border border-hairline bg-vellum font-mono text-xs font-medium text-navy sm:inline-flex"
                >
                  {initials}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-sm font-medium text-slate hover:bg-crimson-tint hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8">
        {(title || subtitle || actions) && (
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
            <div className="space-y-1.5">
              {title && (
                <div>
                  <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    {title}
                  </h1>
                  <div className="mt-2 h-[2px] w-14 bg-brass" aria-hidden="true" />
                </div>
              )}
              {subtitle && <p className="text-sm text-slate">{subtitle}</p>}
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        )}
        {children}
      </main>

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-paper md:hidden"
      >
        <div className="grid h-16 grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 border-t-2 text-xs font-medium ${
                    isActive
                      ? 'border-teal bg-vellum text-ink'
                      : 'border-transparent text-slate hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">
                  {item.label === 'Campus Advisor' ? 'Advisor' : item.label}
                </span>
                {item.badge > 0 && (
                  <span className="absolute right-2.5 top-1 rounded-full bg-navy px-1.5 font-mono text-xs font-medium text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
