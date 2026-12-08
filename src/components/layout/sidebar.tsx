'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Timer,
  FileText,
  Sparkles,
  BarChart3,
  Settings,
  GraduationCap,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Courses', href: '/courses', icon: BookOpen },
  { label: 'Timetable', href: '/timetable', icon: CalendarDays },
  { label: 'Assignments', href: '/assignments', icon: CheckSquare },
  { label: 'Study Planner', href: '/planner', icon: Timer },
  { label: 'Notes', href: '/notes', icon: FileText },
  { label: 'AI Assistant', href: '/assistant', icon: Sparkles, badge: 'AI' },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Settings', href: '/settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  const renderLinks = () => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onCloseMobile}
            className={cn(
              'group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
              isActive
                ? 'bg-[#6366F1] text-white shadow-sm'
                : 'text-[#64748B] dark:text-slate-400 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#1E293B] dark:hover:text-white'
            )}
          >
            <span className="flex items-center gap-3">
              <Icon
                className={cn(
                  'h-[18px] w-[18px] shrink-0 transition-colors',
                  isActive ? 'text-white' : 'text-[#64748B] group-hover:text-[#6366F1]'
                )}
              />
              <span>{item.label}</span>
            </span>
            {item.badge && (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                  isActive ? 'bg-white/20 text-white' : 'bg-[#6366F1]/10 text-[#6366F1]'
                )}
              >
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="flex h-16 items-center gap-3 border-b border-[#E2E8F0] dark:border-slate-800 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-[#1E293B] dark:text-white">
              SmartStudy
            </span>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-none mt-0.5">
              Academic Workspace
            </p>
          </div>
        </div>

        {renderLinks()}

        <div className="border-t border-[#E2E8F0] dark:border-slate-800 p-4">
          <div className="rounded-xl bg-[#F7F8FC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E293B] dark:text-white">
              <Sparkles className="h-4 w-4 text-[#6366F1]" />
              <span>AI Study Copilot</span>
            </div>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              Summarize PDFs, generate quizzes, and build study schedules instantly.
            </p>
            <Link
              href="/assistant"
              className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-[#6366F1] hover:bg-[#6366F1] hover:text-white transition-colors"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative flex w-72 max-w-[82vw] flex-col bg-white dark:bg-slate-900 h-full shadow-2xl z-10">
            <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1] text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <span className="text-base font-bold text-[#1E293B] dark:text-white">SmartStudy</span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks()}
          </aside>
        </div>
      )}
    </>
  );
}
