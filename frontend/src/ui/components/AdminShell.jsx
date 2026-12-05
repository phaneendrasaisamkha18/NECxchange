import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldAlert,
  KeyRound,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import { Button } from './Button';
import { BrandEmblem } from './BrandLogo';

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
    { id: 'overview', label: 'Overview & Impact', icon: LayoutDashboard },
    { id: 'reports', label: 'Safety Reports', icon: ShieldAlert, count: openReportCount },
    { id: 'flags', label: 'Wrong-OTP Flags', icon: KeyRound, count: flagCount },
  ];

  return (
    <div className="min-h-screen bg-[#EEF3F8] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-[#0B3B42] text-white flex flex-col justify-between shrink-0">
        <div>
          <div className="p-4 h-16 border-b border-[#14535C] flex items-center gap-3">
            <BrandEmblem size={36} />
            <div>
              <div className="text-sm font-bold text-white">Anti-Ragging Admin</div>
              <div className="text-[11px] text-[#99D5DC]">NEC Faculty Safety Portal</div>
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
                      ? 'bg-[#0F766E] text-white border border-[#34D399]/40'
                      : 'text-[#CBE6EA] border border-transparent hover:bg-[#144B53] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={2.1} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#DC2626] text-white tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 border-t border-[#14535C] space-y-2">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={onResetDemo}
            className="bg-[#144B53] text-white border-[#236973] hover:bg-[#1A5E68] hover:border-[#2C7F8B]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Sample Data
          </Button>
          <Link
            to="/hub"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white text-xs font-bold text-[#0B3B42] hover:bg-[#E6F7F5]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Switch to Student Portal
          </Link>
          {onLockAdmin && (
            <button
              type="button"
              onClick={onLockAdmin}
              className="w-full text-center text-xs font-medium text-[#99D5DC] hover:text-white py-1"
            >
              Lock Admin Session
            </button>
          )}
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full space-y-6">{children}</main>
    </div>
  );
}
