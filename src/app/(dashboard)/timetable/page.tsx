'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, CalendarDays, Trash2, Edit2, X, Loader2, AlertTriangle } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { scheduleSchema } from '@/lib/validations';
import { formatTimeShort, hasScheduleOverlap, getTodayDayOfWeek } from '@/lib/utils';
import type { Course, Schedule, DayOfWeek } from '@/types/database';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export default function TimetablePage() {
  const { toast } = useToast();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(getTodayDayOfWeek());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Schedule | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    course_id: '',
    day_of_week: 'Monday' as DayOfWeek,
    start_time: '09:00',
    end_time: '11:00',
    room: '',
    instructor: '',
  });

  const loadData = useCallback(async () => {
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

      const [cRes, sRes] = await Promise.all([
        supabase.from('courses').select('*').eq('user_id', user.id),
        supabase
          .from('schedules')
          .select('*, course:courses(id, course_code, course_name, color, instructor, room)')
          .eq('user_id', user.id)
          .order('start_time', { ascending: true }),
      ]);

      if (cRes.data) setCourses(cRes.data as Course[]);
      if (sRes.data) setSchedules(sRes.data as Schedule[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (slot?: Schedule, defaultDay?: DayOfWeek) => {
    if (slot) {
      setEditing(slot);
      setForm({
        course_id: slot.course_id,
        day_of_week: slot.day_of_week,
        start_time: formatTimeShort(slot.start_time),
        end_time: formatTimeShort(slot.end_time),
        room: slot.room || '',
        instructor: slot.instructor || '',
      });
    } else {
      setEditing(null);
      setForm({
        course_id: courses[0]?.id || '',
        day_of_week: defaultDay || 'Monday',
        start_time: '09:00',
        end_time: '11:00',
        room: courses[0]?.room || '',
        instructor: courses[0]?.instructor || '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = scheduleSchema.safeParse(form);
    if (!parsed.success) {
      toast({
        title: 'Invalid schedule',
        description: parsed.error.errors[0]?.message || 'Check your inputs.',
        variant: 'error',
      });
      return;
    }

    if (parsed.data.start_time >= parsed.data.end_time) {
      toast({
        title: 'Invalid time range',
        description: 'End time must be after start time.',
        variant: 'error',
      });
      return;
    }

    const conflict = hasScheduleOverlap(schedules, {
      id: editing?.id,
      day_of_week: parsed.data.day_of_week,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
    });

    if (conflict) {
      toast({
        title: 'Schedule time overlap detected',
        description: `You already have a class scheduled during that time on ${parsed.data.day_of_week}.`,
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not signed in');

      if (editing) {
        const { error } = await supabase
          .from('schedules')
          .update(parsed.data)
          .eq('id', editing.id)
          .eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'Class slot updated', variant: 'success' });
      } else {
        const { error } = await supabase
          .from('schedules')
          .insert({ ...parsed.data, user_id: user.id });
        if (error) throw error;
        toast({ title: 'Class slot added', variant: 'success' });
      }

      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: 'Failed to save schedule',
        description: err instanceof Error ? err.message : 'Database error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('schedules').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast({ title: 'Class slot removed', variant: 'success' });
      setDeleteTarget(null);
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const visibleDays = viewMode === 'weekly' ? DAYS : [selectedDay];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Timetable</h1>
          <p className="text-sm text-[#64748B]">
            Weekly and daily class schedule with automatic time-conflict validation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'weekly' ? 'bg-[#6366F1] text-white' : 'text-[#64748B]'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'daily' ? 'bg-[#6366F1] text-white' : 'text-[#64748B]'
              }`}
            >
              Daily
            </button>
          </div>

          <button type="button" onClick={() => openModal()} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Class Slot
          </button>
        </div>
      </div>

      {viewMode === 'daily' && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold shrink-0 border transition-colors ${
                selectedDay === day
                  ? 'bg-[#6366F1] text-white border-[#6366F1]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
              }`}
            >
              {day}
            </button>
          ))}
        </div>
      )}

      {/* Calendar Grid */}
      {loading ? (
        <div className="saas-card p-10 text-center text-sm text-[#64748B]">Loading timetable...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4">
          {visibleDays.map((day) => {
            const daySlots = schedules.filter((s) => s.day_of_week === day);
            return (
              <div key={day} className="saas-card p-4 flex flex-col min-h-[260px]">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-2.5 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">
                    {day}
                  </span>
                  <button
                    type="button"
                    onClick={() => openModal(undefined, day)}
                    className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#6366F1]"
                    title={`Add class on ${day}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {daySlots.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
                    <CalendarDays className="h-5 w-5 text-slate-300" />
                    <p className="mt-1.5 text-[11px] text-[#94A3B8]">No classes</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-3 text-xs relative overflow-hidden bg-[#F7F8FC] dark:bg-slate-800/70"
                      >
                        <div
                          className="absolute left-0 top-0 bottom-0 w-1.5"
                          style={{ backgroundColor: slot.course?.color || '#6366F1' }}
                        />
                        <div className="pl-1.5">
                          <div className="flex items-start justify-between gap-1">
                            <span className="font-bold text-[#6366F1]">
                              {slot.course?.course_code || 'COURSE'}
                            </span>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => openModal(slot)}
                                className="p-1 text-[#64748B] hover:text-[#6366F1]"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(slot)}
                                className="p-1 text-[#64748B] hover:text-[#EF4444]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <p className="font-semibold text-[#1E293B] dark:text-white mt-0.5 line-clamp-2">
                            {slot.course?.course_name}
                          </p>
                          <p className="mt-1.5 font-medium text-[#1E293B] dark:text-slate-300">
                            {formatTimeShort(slot.start_time)} – {formatTimeShort(slot.end_time)}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            Room {slot.room || slot.course?.room || 'TBA'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <h2 className="text-base font-bold">{editing ? 'Edit Class Slot' : 'Add Class Slot'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <AlertTriangle className="h-8 w-8 text-[#F59E0B] mx-auto" />
                <p className="text-sm font-medium">Create a course first before adding timetable slots.</p>
              </div>
            ) : (
              <form onSubmit={handleSave} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Course *</label>
                  <select
                    required
                    value={form.course_id}
                    onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Select course...</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} — {c.course_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Day of Week *</label>
                  <select
                    value={form.day_of_week}
                    onChange={(e) => setForm({ ...form, day_of_week: e.target.value as DayOfWeek })}
                    className="input-field"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Start Time *</label>
                    <input
                      type="time"
                      required
                      value={form.start_time}
                      onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">End Time *</label>
                    <input
                      type="time"
                      required
                      value={form.end_time}
                      onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Room</label>
                    <input
                      value={form.room}
                      onChange={(e) => setForm({ ...form, room: e.target.value })}
                      placeholder="LAB-201"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Instructor</label>
                    <input
                      value={form.instructor}
                      onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                      placeholder="Prof. Smith"
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary">
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Schedule
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Class Slot"
        description="Are you sure you want to remove this time slot from your timetable?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
