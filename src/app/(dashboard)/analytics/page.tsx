'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { format, subDays } from 'date-fns';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3, Clock, CheckCircle2, BookOpen } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Course, Assignment, StudySession } from '@/types/database';

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);

  const loadAnalytics = useCallback(async () => {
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

      const [cRes, aRes, sRes] = await Promise.all([
        supabase.from('courses').select('*').eq('user_id', user.id),
        supabase.from('assignments').select('*').eq('user_id', user.id),
        supabase.from('study_sessions').select('*').eq('user_id', user.id),
      ]);

      if (cRes.data) setCourses(cRes.data as Course[]);
      if (aRes.data) setAssignments(aRes.data as Assignment[]);
      if (sRes.data) setSessions(sRes.data as StudySession[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const totalMinutes = sessions.reduce((acc, s) => acc + s.duration_minutes, 0);
  const totalHours = +(totalMinutes / 60).toFixed(1);
  const completedCount = assignments.filter((a) => a.status === 'Completed').length;
  const completionRate =
    assignments.length > 0 ? Math.round((completedCount / assignments.length) * 100) : 0;

  // 1. Line Chart Data: Last 7 days study hours from real DB sessions
  const last7DaysData = Array.from({ length: 7 }).map((_, idx) => {
    const dateObj = subDays(new Date(), 6 - idx);
    const isoDate = format(dateObj, 'yyyy-MM-dd');
    const mins = sessions
      .filter((s) => s.session_date === isoDate)
      .reduce((sum, s) => sum + s.duration_minutes, 0);
    return {
      day: format(dateObj, 'MMM d'),
      hours: +(mins / 60).toFixed(2),
    };
  });

  // 2. Bar Chart Data: Assignment status breakdown
  const assignmentBarData = [
    { status: 'To Do', count: assignments.filter((a) => a.status === 'To Do').length },
    { status: 'In Progress', count: assignments.filter((a) => a.status === 'In Progress').length },
    { status: 'Completed', count: completedCount },
    { status: 'Overdue', count: assignments.filter((a) => a.status === 'Overdue').length },
  ];

  // 3. Pie Chart Data: Study time distribution by course
  const coursePieData = courses
    .map((c) => {
      const mins = sessions
        .filter((s) => s.course_id === c.id)
        .reduce((sum, s) => sum + s.duration_minutes, 0);
      return {
        name: c.course_code,
        value: +(mins / 60).toFixed(2),
        color: c.color,
      };
    })
    .filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Study Analytics</h1>
        <p className="text-sm text-[#64748B]">
          Real-time metrics computed directly from your logged study sessions, courses, and assignments
        </p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="saas-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
            <span>Total Study Hours</span>
            <Clock className="h-4 w-4 text-[#6366F1]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{totalHours} hrs</p>
          <p className="mt-1 text-xs text-[#64748B]">{sessions.length} recorded focus sessions</p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
            <span>Assignment Completion Rate</span>
            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{completionRate}%</p>
          <p className="mt-1 text-xs text-[#64748B]">
            {completedCount} of {assignments.length} assignments completed
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
            <span>Active Courses</span>
            <BookOpen className="h-4 w-4 text-[#A78BFA]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{courses.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">Tracked across current semester</p>
        </div>
      </div>

      {loading ? (
        <div className="saas-card p-10 text-center text-sm text-[#64748B]">Calculating analytics...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Line Chart: Study Hours */}
          <div className="saas-card p-6">
            <h2 className="text-base font-bold mb-1">Daily Study Hours (Last 7 Days)</h2>
            <p className="text-xs text-[#64748B] mb-4">Hours logged via Study Planner &amp; Pomodoro</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={last7DaysData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="hours"
                    stroke="#6366F1"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#6366F1' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bar Chart: Assignment Completion */}
          <div className="saas-card p-6">
            <h2 className="text-base font-bold mb-1">Assignment Status Distribution</h2>
            <p className="text-xs text-[#64748B] mb-4">Current workload across all coursework</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assignmentBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6366F1" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pie Chart: Course Distribution */}
          <div className="saas-card p-6 lg:col-span-2">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="h-4 w-4 text-[#6366F1]" />
              <h2 className="text-base font-bold">Study Hours by Course</h2>
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              Proportion of study hours linked to individual courses
            </p>

            {coursePieData.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                No course-linked study sessions recorded yet. Select a course when running the Pomodoro timer to see distribution here.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={coursePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {coursePieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
