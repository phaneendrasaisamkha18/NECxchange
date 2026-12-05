import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  ShoppingBag,
  PlusCircle,
  History,
  Sparkles,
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
    { to: '/assistant', label: 'AI Help', icon: Sparkles },
  ];

  const initials = (user?.fullName || 'ST')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const portalBadgeClass =
    user?.gender === 'Female'
      ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
      : 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]';

  return (
    <div className="min-h-screen bg-[#EEF3F8] flex flex-col pb-20 md:pb-10">
      <header className="bg-white border-t-4 border-t-[#0F766E] border-b border-[#D7E1EC] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/hub" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Recycle className="w-4 h-4" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#0F172A] truncate">
                  NECxchange
                </span>
                {user?.gender && (
                  <span
                    className={`hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${portalBadgeClass}`}
                  >
                    {user.gender} Portal
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] truncate tabular-nums">
                <span>{user?.regId}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {user?.year} Yr {user?.branch}
                </span>
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <nav className="hidden md:flex items-center gap-1 mr-1" aria-label="Main navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#0F766E] text-white'
                          : 'text-[#475569] hover:bg-[#E6F7F5] hover:text-[#0F766E]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span className="ml-0.5 px-1.5 rounded-full bg-[#F59E0B] text-[#0F172A] font-bold text-[10px] tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] text-xs font-bold text-[#92400E] hover:bg-[#FDE68A]"
              title="Switch to Faculty / Anti-Ragging Admin Portal"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
              <span className="hidden sm:inline">Admin</span>
            </Link>

            {user && (
              <div className="flex items-center gap-1.5 pl-1.5 border-l border-[#D7E1EC]">
                <span
                  title={user.fullName}
                  className="hidden sm:inline-flex w-7 h-7 rounded-full bg-[#0F766E] text-[11px] font-bold text-white items-center justify-center"
                >
                  {initials}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#475569] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 space-y-6">
        {(title || subtitle || actions) && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              {title && <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{title}</h1>}
              {subtitle && <p className="text-sm text-[#475569]">{subtitle}</p>}
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        )}
        {children}
      </main>

      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#D7E1EC]"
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
                      ? 'text-[#0F766E] border-[#0F766E] bg-[#E6F7F5]'
                      : 'text-[#64748B] border-transparent hover:text-[#0F172A]'
                  }`
                }
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1.5 right-3 px-1.5 rounded-full bg-[#F59E0B] text-[#0F172A] font-bold text-[10px] leading-4 tabular-nums">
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
