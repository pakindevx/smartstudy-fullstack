'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  BookOpen,
  Edit2,
  Trash2,
  User,
  MapPin,
  Award,
  X,
  Loader2,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { courseSchema } from '@/lib/validations';
import type { Course } from '@/types/database';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CardSkeleton } from '@/components/ui/skeleton';

const COURSE_COLORS = ['#6366F1', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#0EA5E9'];

export default function CoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    course_code: '',
    course_name: '',
    instructor: '',
    credit: '3',
    semester: '1',
    academic_year: '2026',
    room: '',
    color: '#6366F1',
    description: '',
    current_grade: '',
    score_percentage: '',
  });

  const loadCourses = useCallback(async () => {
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

      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCourses((data as Course[]) || []);
    } catch (err) {
      toast({
        title: 'Failed to load courses',
        description: err instanceof Error ? err.message : 'Database error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm({
      course_code: '',
      course_name: '',
      instructor: '',
      credit: '3',
      semester: '1',
      academic_year: '2026',
      room: '',
      color: '#6366F1',
      description: '',
      current_grade: '',
      score_percentage: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (course: Course) => {
    setEditingCourse(course);
    setForm({
      course_code: course.course_code,
      course_name: course.course_name,
      instructor: course.instructor || '',
      credit: String(course.credit),
      semester: course.semester || '',
      academic_year: course.academic_year || '',
      room: course.room || '',
      color: course.color || '#6366F1',
      description: course.description || '',
      current_grade: course.current_grade || '',
      score_percentage: course.score_percentage != null ? String(course.score_percentage) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = courseSchema.safeParse({
      ...form,
      score_percentage: form.score_percentage === '' ? null : Number(form.score_percentage),
    });

    if (!parsed.success) {
      toast({
        title: 'Validation error',
        description: parsed.error.errors[0]?.message || 'Please check your input.',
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
      if (!user) throw new Error('You must be signed in.');

      if (editingCourse) {
        const { error } = await supabase
          .from('courses')
          .update(parsed.data)
          .eq('id', editingCourse.id)
          .eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'Course updated', variant: 'success' });
      } else {
        const { error } = await supabase
          .from('courses')
          .insert({ ...parsed.data, user_id: user.id });
        if (error) throw error;
        toast({ title: 'Course added', variant: 'success' });
      }

      setModalOpen(false);
      await loadCourses();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save course.',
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
      const { error } = await supabase.from('courses').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast({ title: 'Course deleted', variant: 'success' });
      setDeleteTarget(null);
      await loadCourses();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete course.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const semesters = Array.from(new Set(courses.map((c) => c.semester).filter(Boolean))) as string[];

  const filtered = courses.filter((c) => {
    const matchesSearch =
      c.course_name.toLowerCase().includes(search.toLowerCase()) ||
      c.course_code.toLowerCase().includes(search.toLowerCase()) ||
      (c.instructor || '').toLowerCase().includes(search.toLowerCase());
    const matchesSem = semesterFilter === 'ALL' || c.semester === semesterFilter;
    return matchesSearch && matchesSem;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Courses</h1>
          <p className="text-sm text-[#64748B]">
            Manage your enrolled university courses, credits, and instructors
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Course
        </button>
      </div>

      {/* Search & Filter */}
      <div className="saas-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course code, name, or instructor..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value)}
          className="input-field sm:w-48"
        >
          <option value="ALL">All Semesters</option>
          {semesters.map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>
      </div>

      {/* Course Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <div className="saas-card py-14 px-6 text-center">
          <BookOpen className="h-10 w-10 text-[#6366F1] mx-auto" />
          <h3 className="mt-3 text-base font-semibold text-[#1E293B] dark:text-white">No courses found</h3>
          <p className="mt-1 text-sm text-[#64748B]">
            Add your first university course to start organizing schedules and assignments.
          </p>
          <button type="button" onClick={openCreateModal} className="btn-primary mt-5">
            <Plus className="h-4 w-4" />
            Add Course
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((course) => (
            <div key={course.id} className="saas-card saas-card-hover overflow-hidden flex flex-col">
              <div className="h-2 w-full" style={{ backgroundColor: course.color }} />
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                        style={{ backgroundColor: course.color }}
                      >
                        {course.course_code}
                      </span>
                      {course.is_sample && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Sample
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(course)}
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#6366F1]"
                        aria-label="Edit course"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(course)}
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444]"
                        aria-label="Delete course"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <Link
                    href={`/courses/${course.id}`}
                    className="mt-3 block text-base font-bold text-[#1E293B] dark:text-white hover:text-[#6366F1] transition-colors"
                  >
                    {course.course_name}
                  </Link>

                  <div className="mt-3 space-y-1.5 text-xs text-[#64748B]">
                    <p className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5 shrink-0" />
                      <span>{course.instructor || 'Instructor TBA'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Room {course.room || 'TBA'} • Sem {course.semester || '-'} ({course.academic_year || '-'})
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Award className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {course.credit} Credits
                        {course.current_grade ? ` • Grade: ${course.current_grade}` : ''}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                  <Link
                    href={`/courses/${course.id}`}
                    className="text-xs font-semibold text-[#6366F1] hover:underline"
                  >
                    View Course Details →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                {editingCourse ? 'Edit Course' : 'Add New Course'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#64748B]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Course Code *</label>
                  <input
                    required
                    value={form.course_code}
                    onChange={(e) => setForm({ ...form, course_code: e.target.value })}
                    placeholder="CS302"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Credits *</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={form.credit}
                    onChange={(e) => setForm({ ...form, credit: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Course Name *</label>
                <input
                  required
                  value={form.course_name}
                  onChange={(e) => setForm({ ...form, course_name: e.target.value })}
                  placeholder="Database Systems"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Instructor</label>
                  <input
                    value={form.instructor}
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                    placeholder="Dr. Sarah Lee"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Room</label>
                  <input
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    placeholder="ENG-402"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Semester</label>
                  <input
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    placeholder="1"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Year</label>
                  <input
                    value={form.academic_year}
                    onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                    placeholder="2026"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Grade</label>
                  <input
                    value={form.current_grade}
                    onChange={(e) => setForm({ ...form, current_grade: e.target.value })}
                    placeholder="A"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Score %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.score_percentage}
                    onChange={(e) => setForm({ ...form, score_percentage: e.target.value })}
                    placeholder="88"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Course Color</label>
                <div className="flex items-center gap-2.5">
                  {COURSE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm({ ...form, color: hex })}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        form.color === hex ? 'scale-110 ring-2 ring-offset-2 ring-[#6366F1]' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Course syllabus overview..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingCourse ? 'Save Changes' : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Course"
        description={`Are you sure you want to delete "${deleteTarget?.course_code} ${deleteTarget?.course_name}"? Related timetable slots will also be removed.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
