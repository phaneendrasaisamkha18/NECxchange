import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldAlert,
  KeyRound,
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
  onResetDemo,
  onLockAdmin,
  children,
}) {
  const navItems = [
    { id: 'overview', label: 'Overview & Audit Log', icon: LayoutDashboard },
    { id: 'reports', label: 'Safety Reports', icon: ShieldAlert, count: openReportCount },
    { id: 'flags', label: 'Wrong-OTP Flags', icon: KeyRound, count: flagCount },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-[#0F223A] text-white flex flex-col justify-between shrink-0 border-b lg:border-b-0 lg:border-r border-[#1F3A5C]">
        <div>
          <div className="p-4 h-16 border-b border-[#1F3A5C] flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#163052] border border-[#2D4F7A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="font-serif text-base font-semibold text-white leading-tight">
                Anti-Ragging Admin
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#B6C7DC]">
                NEC Faculty Governance
              </div>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto" aria-label="Admin sidebar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#163052] text-white border border-[#3B5982]'
                      : 'text-[#CBD5E1] border border-transparent hover:bg-[#162C49] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-[#B91C1C] text-white tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 border-t border-[#1F3A5C] space-y-2">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={onResetDemo}
            className="bg-[#162C49] text-white border-[#2E4B70] hover:bg-[#1E3B61] hover:border-[#3B5982]"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Reset Sample Data
          </Button>
          <Link
            to="/hub"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white text-xs font-semibold text-[#0F223A] hover:bg-[#F2F0EA]"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Switch to Student Portal
          </Link>
          {onLockAdmin && (
            <button
              type="button"
              onClick={onLockAdmin}
              className="w-full text-center text-xs font-medium text-[#B6C7DC] hover:text-white py-1"
            >
              Lock Admin Session
            </button>
          )}
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-6 lg:p-8 max-w-6xl w-full space-y-6">{children}</main>
    </div>
  );
}
