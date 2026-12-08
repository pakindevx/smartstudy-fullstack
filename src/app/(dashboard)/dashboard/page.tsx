'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { format, startOfWeek, parseISO } from 'date-fns';
import {
  BookOpen,
  Clock,
  CheckCircle2,
  Flame,
  Plus,
  Sparkles,
  CalendarDays,
  ArrowRight,
  Database,
  AlertCircle,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  getGreeting,
  getTodayDayOfWeek,
  formatTimeShort,
  computeAssignmentStatus,
  formatDueBadge,
} from '@/lib/utils';
import type { Profile, Course, Schedule, Assignment, StudySession } from '@/types/database';
import { CardSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';

export default function DashboardPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [todaySchedules, setTodaySchedules] = useState<Schedule[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);

  const loadDashboardData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const todayName = getTodayDayOfWeek();

      const [profRes, coursesRes, schedRes, assignRes, sessRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('courses').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase
          .from('schedules')
          .select('*, course:courses(id, course_code, course_name, color, instructor, room)')
          .eq('user_id', user.id)
          .eq('day_of_week', todayName)
          .order('start_time', { ascending: true }),
        supabase
          .from('assignments')
          .select('*, course:courses(id, course_code, course_name, color)')
          .eq('user_id', user.id)
          .order('due_date', { ascending: true }),
        supabase
          .from('study_sessions')
          .select('*')
          .eq('user_id', user.id)
          .order('session_date', { ascending: false }),
      ]);

      if (profRes.data) setProfile(profRes.data as Profile);
      if (coursesRes.data) setCourses(coursesRes.data as Course[]);
      if (schedRes.data) setTodaySchedules(schedRes.data as Schedule[]);
      if (assignRes.data) {
        const normalized = (assignRes.data as Assignment[]).map((a) => ({
          ...a,
          status: computeAssignmentStatus(a.status, a.due_date),
        }));
        setAssignments(normalized);
      }
      if (sessRes.data) setSessions(sessRes.data as StudySession[]);
    } catch (err) {
      toast({
        title: 'Error loading dashboard',
        description: err instanceof Error ? err.message : 'Please try refreshing.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleLoadSampleData = async () => {
    setSeeding(true);
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to seed sample data');
      toast({
        title: 'Sample workspace loaded',
        description: '6 courses, class schedules, and assignments added (marked as Sample).',
        variant: 'success',
      });
      await loadDashboardData();
    } catch (err) {
      toast({
        title: 'Seed failed',
        description: err instanceof Error ? err.message : 'Could not load sample data.',
        variant: 'error',
      });
    } finally {
      setSeeding(false);
    }
  };

  const pendingAssignments = assignments.filter((a) => a.status !== 'Completed');
  const completedAssignments = assignments.filter((a) => a.status === 'Completed');

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weeklyMinutes = sessions
    .filter((s) => parseISO(s.session_date) >= weekStart)
    .reduce((acc, s) => acc + s.duration_minutes, 0);
  const weeklyHours = +(weeklyMinutes / 60).toFixed(1);
  const weeklyGoalHours = Number(profile?.weekly_study_goal_hours || 15);
  const goalPct = Math.min(100, Math.round((weeklyHours / weeklyGoalHours) * 100));

  const urgentTask = pendingAssignments[0];

  return (
    <div className="space-y-6">
      {/* A. Welcome Section */}
      <div className="saas-card p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6366F1]">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#1E293B] dark:text-white">
            {getGreeting()}, {profile?.full_name || 'Student'}!
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Here is your academic overview and study priorities for today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {courses.length === 0 && !loading && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSampleData}
              className="btn-secondary text-xs"
            >
              <Database className="h-4 w-4 text-[#6366F1]" />
              {seeding ? 'Loading Sample...' : 'Load Sample Courses'}
            </button>
          )}
          <Link href="/assignments" className="btn-secondary text-xs">
            <Plus className="h-4 w-4" />
            New Assignment
          </Link>
          <Link href="/planner" className="btn-primary text-xs">
            <Flame className="h-4 w-4" />
            Start Focus Timer
          </Link>
        </div>
      </div>

      {/* B. Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="saas-card saas-card-hover p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Total Courses</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                <BookOpen className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-[#1E293B] dark:text-white">{courses.length}</p>
            <p className="mt-1 text-xs text-[#64748B]">
              {courses.reduce((s, c) => s + Number(c.credit || 0), 0)} total credits enrolled
            </p>
          </div>

          <div className="saas-card saas-card-hover p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Pending Assignments</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F59E0B]/10 text-[#F59E0B]">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-[#1E293B] dark:text-white">
              {pendingAssignments.length}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {pendingAssignments.filter((a) => a.priority === 'High').length} high priority tasks
            </p>
          </div>

          <div className="saas-card saas-card-hover p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Completed Assignments</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/10 text-[#10B981]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-[#1E293B] dark:text-white">
              {completedAssignments.length}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {assignments.length > 0
                ? `${Math.round((completedAssignments.length / assignments.length) * 100)}% completion rate`
                : 'No tasks logged yet'}
            </p>
          </div>

          <div className="saas-card saas-card-hover p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Weekly Study Hours</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A78BFA]/15 text-[#6366F1]">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-[#1E293B] dark:text-white">{weeklyHours} hrs</p>
            <p className="mt-1 text-xs text-[#64748B]">Target: {weeklyGoalHours} hrs / week</p>
          </div>
        </div>
      )}

      {/* Middle Row: Today's Schedule + Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* C. Today's Schedule */}
        <div className="saas-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-[#6366F1]" />
              <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                Today&apos;s Schedule ({getTodayDayOfWeek()})
              </h2>
            </div>
            <Link href="/timetable" className="text-xs font-semibold text-[#6366F1] hover:underline">
              Full Timetable
            </Link>
          </div>

          {todaySchedules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 py-10 px-4 text-center">
              <p className="text-sm font-medium text-[#1E293B] dark:text-white">No classes scheduled today</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Use your free blocks for Pomodoro study sessions or review notes.
              </p>
              <Link href="/timetable" className="btn-secondary mt-4 text-xs">
                Manage Timetable
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySchedules.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F8FC] dark:bg-slate-800/50 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-10 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: slot.course?.color || '#6366F1' }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#6366F1]">{slot.course?.course_code}</p>
                      <p className="text-sm font-semibold text-[#1E293B] dark:text-white truncate">
                        {slot.course?.course_name}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        Room {slot.room || slot.course?.room || 'TBA'} •{' '}
                        {slot.instructor || slot.course?.instructor || 'Instructor TBA'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <span className="rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-[#1E293B] dark:text-white">
                      {formatTimeShort(slot.start_time)} – {formatTimeShort(slot.end_time)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* D. Upcoming Deadlines */}
        <div className="saas-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Upcoming Deadlines</h2>
            <Link
              href="/assignments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6366F1] hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingAssignments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 py-10 px-4 text-center">
              <p className="text-sm font-medium text-[#1E293B] dark:text-white">No pending assignments</p>
              <p className="mt-1 text-xs text-[#64748B]">Add coursework deadlines to track due dates here.</p>
              <Link href="/assignments" className="btn-primary mt-4 text-xs">
                Add Assignment
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingAssignments.slice(0, 4).map((item) => {
                const dueBadge = formatDueBadge(item.due_date);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3.5"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        {item.course && (
                          <span
                            className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: item.course.color }}
                          >
                            {item.course.course_code}
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-[#64748B]">{item.status}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#1E293B] dark:text-white truncate">
                        {item.title}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        dueBadge.urgent
                          ? 'bg-[#EF4444]/10 text-[#EF4444]'
                          : 'bg-slate-100 dark:bg-slate-800 text-[#64748B]'
                      }`}
                    >
                      {dueBadge.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: E. Study Progress + F. AI Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Weekly Study Progress</h2>
            <span className="text-xs font-bold text-[#6366F1]">{goalPct}% Completed</span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {weeklyHours} of {weeklyGoalHours} target hours logged this week
          </p>

          <div className="mt-4 h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#6366F1] transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>

          <div className="mt-5 flex items-center justify-between text-xs text-[#64748B]">
            <span>{sessions.length} total study sessions recorded</span>
            <Link href="/analytics" className="font-semibold text-[#6366F1] hover:underline">
              Detailed Analytics →
            </Link>
          </div>
        </div>

        <div className="saas-card p-6 border-[#6366F1]/25 bg-gradient-to-br from-white to-[#6366F1]/[0.03] dark:from-slate-900 dark:to-[#6366F1]/10">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#6366F1]" />
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">AI Study Recommendations</h2>
          </div>

          <div className="mt-3 space-y-2.5 text-sm text-[#1E293B] dark:text-slate-200">
            {urgentTask ? (
              <div className="flex items-start gap-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 p-3">
                <AlertCircle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  <strong>Top Priority:</strong> Focus on <strong>{urgentTask.title}</strong> (
                  {formatDueBadge(urgentTask.due_date).label}). Try a 25-minute Pomodoro sprint to
                  outline your deliverables first.
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#64748B] leading-relaxed">
                You are caught up on deadlines! Upload your latest lecture notes into the AI Study
                Assistant to generate practice quizzes and flashcards.
              </p>
            )}
          </div>

          <div className="mt-4">
            <Link href="/assistant" className="btn-primary text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Launch AI Study Assistant
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
