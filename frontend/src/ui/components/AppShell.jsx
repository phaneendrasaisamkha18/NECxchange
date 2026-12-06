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

export function AppShell({ title, subtitle, actions, children }) {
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
    <div className="flex min-h-screen flex-col pb-20 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-[#DCD9D0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/hub" className="flex min-w-0 shrink-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#163052] text-white"
              aria-hidden="true"
            >
              <Recycle className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-serif text-base font-bold tracking-tight text-[#18181B]">
                  NECxchange
                </span>
                {user?.gender && (
                  <span className="hidden rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052] sm:inline-flex">
                    {user.gender} Portal
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 truncate font-mono text-[11px] tabular-nums text-[#475569]">
                <span>{user?.regId}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {user?.year} Yr {user?.branch}
                </span>
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#163052] text-white'
                        : 'text-[#475569] hover:bg-[#F2F0EA] hover:text-[#18181B]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-0.5 rounded-full border border-white/30 bg-[#163052] px-1.5 font-mono text-[10px] font-semibold tabular-nums text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD9D0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EA]"
              title="Switch to Faculty / Anti-Ragging Admin Portal"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#163052]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Admin</span>
            </Link>

            {user && (
              <div className="flex items-center gap-1.5 border-l border-[#DCD9D0] pl-1.5">
                <span
                  title={user.fullName}
                  className="hidden h-7 w-7 items-center justify-center rounded-full border border-[#DCD9D0] bg-[#F2F0EA] font-mono text-[11px] font-semibold text-[#163052] sm:inline-flex"
                >
                  {initials}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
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

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-7">
        {(title || subtitle || actions) && (
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCD9D0] pb-3">
            <div className="space-y-1">
              {title && (
                <h1 className="font-serif text-2xl font-semibold leading-tight text-[#18181B] sm:text-[32px]">
                  {title}
                </h1>
              )}
              {subtitle && <p className="text-sm text-[#475569]">{subtitle}</p>}
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        )}
        {children}
      </main>

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DCD9D0] bg-white md:hidden"
      >
        <div className="grid h-16 grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 border-t-2 text-[11px] font-semibold ${
                    isActive
                      ? 'border-[#163052] bg-[#EFF3F8]/70 text-[#163052]'
                      : 'border-transparent text-[#475569] hover:text-[#18181B]'
                  }`
                }
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">
                  {item.label === 'Campus Advisor' ? 'Advisor' : item.label}
                </span>
                {item.badge > 0 && (
                  <span className="absolute right-3 top-1.5 rounded-full bg-[#163052] px-1.5 font-mono text-[10px] font-semibold tabular-nums leading-4 text-white">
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
