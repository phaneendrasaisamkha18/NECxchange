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
    <div className="min-h-screen flex flex-col pb-20 md:pb-12">
      <header className="bg-white border-b border-[#DCD9D0] sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/hub" className="flex items-center gap-2.5 min-w-0 shrink-0">
            <div
              className="w-8 h-8 rounded-lg bg-[#163052] text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Recycle className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif text-base font-bold tracking-tight text-[#18181B] truncate">
                  NECxchange
                </span>
                {user?.gender && (
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded bg-[#F2F0EA] border border-[#E4E1D8] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                    {user.gender} Portal
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#475569] truncate tabular-nums">
                <span>{user?.regId}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {user?.year} Yr {user?.branch}
                </span>
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap ${
                      isActive
                        ? 'bg-[#163052] text-white'
                        : 'text-[#475569] hover:bg-[#F2F0EA] hover:text-[#18181B]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-0.5 px-1.5 rounded-full bg-[#163052] border border-white/30 text-white font-mono font-semibold text-[10px] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCD9D0] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EA]"
              title="Switch to Faculty / Anti-Ragging Admin Portal"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Admin</span>
            </Link>

            {user && (
              <div className="flex items-center gap-1.5 pl-1.5 border-l border-[#DCD9D0]">
                <span
                  title={user.fullName}
                  className="hidden sm:inline-flex w-7 h-7 rounded-full bg-[#F2F0EA] border border-[#DCD9D0] font-mono text-[11px] font-semibold text-[#163052] items-center justify-center"
                >
                  {initials}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-7 space-y-6">
        {(title || subtitle || actions) && (
          <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-[#DCD9D0]">
            <div className="space-y-1">
              {title && (
                <h1 className="font-serif text-2xl sm:text-[32px] font-semibold text-[#18181B] leading-tight">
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
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCD9D0]"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold border-t-2 ${
                    isActive
                      ? 'text-[#163052] border-[#163052] bg-[#EFF3F8]/70'
                      : 'text-[#475569] border-transparent hover:text-[#18181B]'
                  }`
                }
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate max-w-full px-0.5">
                  {item.label === 'Campus Advisor' ? 'Advisor' : item.label}
                </span>
                {item.badge > 0 && (
                  <span className="absolute top-1.5 right-3 px-1.5 rounded-full bg-[#163052] text-white font-mono font-semibold text-[10px] leading-4 tabular-nums">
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
