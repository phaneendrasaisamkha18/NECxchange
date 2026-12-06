import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldAlert,
  KeyRound,
  Users,
  ArrowLeft,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { DraftingBackdrop } from './sketches/DraftingBackdrop';

export function AdminShell({
  activeTab,
  onSelectTab,
  openReportCount = 0,
  flagCount = 0,
  rosterCount = 0,
  onResetDemo,
  onLockAdmin,
  children,
}) {
  const navItems = [
    { id: 'overview', label: 'Overview & Audit Log', icon: LayoutDashboard },
    { id: 'reports', label: 'Safety Reports', icon: ShieldAlert, count: openReportCount },
    { id: 'flags', label: 'Wrong-OTP Flags', icon: KeyRound, count: flagCount },
    { id: 'roster', label: 'Roster', icon: Users, metaCount: rosterCount },
  ];

  return (
    <div className="relative flex min-h-screen flex-col lg:flex-row">
      <DraftingBackdrop variant="admin" />

      <aside className="relative z-10 flex w-full shrink-0 flex-col justify-between border-b border-navy-hover bg-navy text-white lg:w-64 lg:border-b-0 lg:border-r">
        <div>
          <div className="flex h-16 items-center gap-3 border-b border-navy-hover px-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-navy-hover text-white">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="font-serif text-base font-semibold leading-tight text-white">
                Anti-Ragging Admin
              </div>
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-vellum/80">
                NEC Governance
              </div>
            </div>
          </div>

          <nav className="flex gap-1.5 overflow-x-auto p-3 lg:flex-col" aria-label="Admin sidebar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center justify-between gap-2 whitespace-nowrap rounded px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                    isActive
                      ? 'border-l-2 border-brass bg-navy-hover text-white'
                      : 'border-l-2 border-transparent text-vellum/80 hover:bg-navy-hover hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="rounded bg-crimson px-2 py-0.5 font-mono text-xs font-medium text-white">
                      {item.count}
                    </span>
                  )}
                  {item.metaCount > 0 && !item.count && (
                    <span className="rounded bg-navy px-2 py-0.5 font-mono text-xs font-medium text-vellum/80">
                      {item.metaCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-navy-hover p-4">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-navy-hover px-3 py-2 text-sm font-medium text-white hover:border-white hover:bg-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Reset Sample Data</span>
          </button>
          <Link
            to="/hub"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-sm font-medium text-navy hover:bg-vellum focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Switch to Student Portal
          </Link>
          {onLockAdmin && (
            <button
              type="button"
              onClick={onLockAdmin}
              className="w-full py-1 text-center text-sm font-medium text-vellum/80 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Lock Admin Session
            </button>
          )}
        </div>
      </aside>

      <main className="relative z-10 w-full max-w-6xl flex-1 space-y-8 p-5 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
