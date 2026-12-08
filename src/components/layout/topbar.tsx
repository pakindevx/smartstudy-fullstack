'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Bell,
  LogOut,
  Settings,
  User as UserIcon,
  CheckCheck,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile, NotificationItem } from '@/types/database';
import { cn } from '@/lib/utils';

interface TopbarProps {
  profile: Profile | null;
  onOpenMobileMenu: () => void;
}

export function Topbar({ profile, onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setDarkMode(isDark);
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
  };

  useEffect(() => {
try {
      const supabase = createClient();
      const loadNotifications = async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (data) setNotifications(data as NotificationItem[]);
      }
      loadNotifications();
    } catch {}
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {}
  };

  const handleLogout = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    router.push('/login');
    router.refresh();
  };

  const initials = (profile?.full_name || profile?.email || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-slate-300 bg-[#F7F8FC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-xl px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
          <span>{profile?.university || 'SmartStudy University Workspace'}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <Link
          href="/assistant"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1]/10 px-3 py-1.5 text-xs font-semibold text-[#6366F1] hover:bg-[#6366F1]/15 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Ask AI</span>
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          aria-label="Toggle theme"
        >
          {darkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-[#64748B] dark:text-slate-300 hover:bg-slate-50 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-40 overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-3">
                <span className="text-sm font-semibold text-[#1E293B] dark:text-white">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center">
                    <p className="text-sm font-medium text-[#1E293B] dark:text-white">All caught up!</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                      You have no new academic notifications.
                    </p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        'px-4 py-3 text-left transition-colors',
                        !n.is_read ? 'bg-[#6366F1]/[0.04]' : ''
                      )}
                    >
                      <p className="text-xs font-semibold text-[#1E293B] dark:text-white">{n.title}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 p-1 pr-3 hover:bg-slate-50 transition-colors"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] text-xs font-bold text-white">
              {initials}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-[#1E293B] dark:text-white leading-none">
                {profile?.full_name || 'Student'}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 leading-none">
                {profile?.major || 'Undergraduate'}
              </p>
            </div>
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl z-40">
              <div className="px-3 py-2 border-b border-[#E2E8F0] dark:border-slate-800 mb-1">
                <p className="text-xs font-semibold text-[#1E293B] dark:text-white truncate">
                  {profile?.full_name || 'Student'}
                </p>
                <p className="text-[11px] text-[#64748B] truncate">{profile?.email}</p>
              </div>
              <Link
                href="/settings"
                onClick={() => setUserMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <UserIcon className="h-4 w-4 text-[#64748B]" />
                Profile & Academic Info
              </Link>
              <Link
                href="/settings"
                onClick={() => setUserMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Settings className="h-4 w-4 text-[#64748B]" />
                Settings
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
