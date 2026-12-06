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
import { Button } from './Button';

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
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#1F3A5C] bg-[#0F223A] text-white lg:w-64 lg:border-b-0 lg:border-r">
        <div>
          <div className="flex h-16 items-center gap-3 border-b border-[#1F3A5C] p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2D4F7A] bg-[#163052] text-white">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="font-serif text-base font-semibold leading-tight text-white">
                Anti-Ragging Admin
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#B6C7DC]">
                NEC Faculty Governance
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
                  className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors duration-150 sm:text-sm ${
                    isActive
                      ? 'border border-[#3B5982] bg-[#163052] text-white'
                      : 'border border-transparent text-[#CBD5E1] hover:bg-[#162C49] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="rounded bg-[#B91C1C] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white">
                      {item.count}
                    </span>
                  )}
                  {item.metaCount > 0 && !item.count && (
                    <span className="rounded bg-[#1E3B61] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#CBD5E1]">
                      {item.metaCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[#1F3A5C] p-3.5">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={onResetDemo}
            className="border-[#2E4B70] bg-[#162C49] text-white hover:border-[#3B5982] hover:bg-[#1E3B61]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Reset Sample Data
          </Button>
          <Link
            to="/hub"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#0F223A] hover:bg-[#F2F0EA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Switch to Student Portal
          </Link>
          {onLockAdmin && (
            <button
              type="button"
              onClick={onLockAdmin}
              className="w-full py-1 text-center text-xs font-medium text-[#B6C7DC] hover:text-white"
            >
              Lock Admin Session
            </button>
          )}
        </div>
      </aside>

      <main className="w-full max-w-6xl flex-1 space-y-6 p-5 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
