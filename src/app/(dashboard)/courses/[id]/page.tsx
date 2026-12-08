'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, CheckSquare, FileText, Award } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Course, Schedule, Assignment, Note } from '@/types/database';
import { formatTimeShort, formatDueBadge } from '@/lib/utils';
import { CardSkeleton } from '@/components/ui/skeleton';

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;

  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<Course | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  const loadDetail = useCallback(async () => {
    if (!isSupabaseConfigured() || !courseId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const [cRes, sRes, aRes, nRes] = await Promise.all([
        supabase.from('courses').select('*').eq('id', courseId).single(),
        supabase.from('schedules').select('*').eq('course_id', courseId),
        supabase.from('assignments').select('*').eq('course_id', courseId).order('due_date', { ascending: true }),
        supabase.from('notes').select('*').eq('course_id', courseId).order('updated_at', { ascending: false }),
      ]);
      if (cRes.data) setCourse(cRes.data as Course);
      if (sRes.data) setSchedules(sRes.data as Schedule[]);
      if (aRes.data) setAssignments(aRes.data as Assignment[]);
      if (nRes.data) setNotes(nRes.data as Note[]);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="saas-card p-8 text-center">
        <p className="text-base font-semibold">Course not found</p>
        <Link href="/courses" className="btn-primary mt-4">
          Back to Courses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/courses"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#6366F1]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Courses
      </Link>

      {/* Header */}
      <div className="saas-card overflow-hidden">
        <div className="h-3 w-full" style={{ backgroundColor: course.color }} />
        <div className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span
              className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: course.color }}
            >
              {course.course_code}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-[#1E293B] dark:text-white">
              {course.course_name}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              {course.instructor || 'Instructor TBA'} • Room {course.room || 'TBA'} • {course.credit} Credits
            </p>
            {course.description && (
              <p className="mt-3 text-sm text-[#64748B] max-w-2xl">{course.description}</p>
            )}
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F8FC] dark:bg-slate-800/60 p-4 min-w-[170px] text-center">
            <Award className="h-5 w-5 text-[#6366F1] mx-auto" />
            <p className="mt-1 text-xs text-[#64748B]">Current Standing</p>
            <p className="text-xl font-bold text-[#1E293B] dark:text-white">
              {course.current_grade || 'N/A'}
              {course.score_percentage != null ? ` (${course.score_percentage}%)` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="saas-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <CalendarDays className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-sm font-bold">Class Schedule ({schedules.length})</h2>
          </div>
          {schedules.length === 0 ? (
            <p className="text-xs text-[#64748B]">No class times added yet.</p>
          ) : (
            <div className="space-y-2">
              {schedules.map((s) => (
                <div key={s.id} className="rounded-xl bg-[#F7F8FC] dark:bg-slate-800 p-3 text-xs">
                  <p className="font-semibold">{s.day_of_week}</p>
                  <p className="text-[#64748B]">
                    {formatTimeShort(s.start_time)} – {formatTimeShort(s.end_time)} • Room {s.room || course.room || 'TBA'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckSquare className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-sm font-bold">Assignments ({assignments.length})</h2>
          </div>
          {assignments.length === 0 ? (
            <p className="text-xs text-[#64748B]">No assignments linked to this course.</p>
          ) : (
            <div className="space-y-2">
              {assignments.map((a) => (
                <div key={a.id} className="rounded-xl bg-[#F7F8FC] dark:bg-slate-800 p-3 text-xs">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-[#64748B] mt-0.5">
                    {a.status} • {formatDueBadge(a.due_date).label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-sm font-bold">Course Notes ({notes.length})</h2>
          </div>
          {notes.length === 0 ? (
            <p className="text-xs text-[#64748B]">No study notes for this course yet.</p>
          ) : (
            <div className="space-y-2">
              {notes.map((n) => (
                <div key={n.id} className="rounded-xl bg-[#F7F8FC] dark:bg-slate-800 p-3 text-xs">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-[#64748B] line-clamp-2 mt-0.5">{n.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
