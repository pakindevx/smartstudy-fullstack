'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Edit2,
  Trash2,
  X,
  Loader2,
  Paperclip,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { assignmentSchema } from '@/lib/validations';
import { computeAssignmentStatus, formatDueBadge } from '@/lib/utils';
import type { Assignment, Course, AssignmentPriority, AssignmentStatus } from '@/types/database';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function AssignmentsPage() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'due_date' | 'priority'>('due_date');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    course_id: '',
    due_date: '',
    priority: 'Medium' as AssignmentPriority,
    status: 'To Do' as AssignmentStatus,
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

      const [aRes, cRes] = await Promise.all([
        supabase
          .from('assignments')
          .select('*, course:courses(id, course_code, course_name, color)')
          .eq('user_id', user.id)
          .order('due_date', { ascending: true }),
        supabase.from('courses').select('*').eq('user_id', user.id),
      ]);

      if (aRes.data) {
        setAssignments(
          (aRes.data as Assignment[]).map((a) => ({
            ...a,
            status: computeAssignmentStatus(a.status, a.due_date),
          }))
        );
      }
      if (cRes.data) setCourses(cRes.data as Course[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (item?: Assignment) => {
    setAttachmentFile(null);
    if (item) {
      setEditing(item);
      setForm({
        title: item.title,
        description: item.description || '',
        course_id: item.course_id || '',
        due_date: item.due_date ? item.due_date.slice(0, 16) : '',
        priority: item.priority,
        status: item.status === 'Overdue' ? 'In Progress' : item.status,
      });
    } else {
      setEditing(null);
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
      setForm({
        title: '',
        description: '',
        course_id: courses[0]?.id || '',
        due_date: tomorrow,
        priority: 'Medium',
        status: 'To Do',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = assignmentSchema.safeParse(form);
    if (!parsed.success) {
      toast({
        title: 'Validation error',
        description: parsed.error.errors[0]?.message || 'Invalid assignment data.',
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
      if (!user) throw new Error('Not authenticated');

      let attachment_url = editing?.attachment_url || null;
      let attachment_name = editing?.attachment_name || null;

      if (attachmentFile) {
        if (attachmentFile.size > 10 * 1024 * 1024) {
          throw new Error('Attachment must be under 10MB.');
        }
        const path = `${user.id}/assignments/${Date.now()}_${attachmentFile.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('smartstudy-files')
          .upload(path, attachmentFile);
        if (!uploadErr) {
          attachment_url = path;
          attachment_name = attachmentFile.name;
        }
      }

      const payload = {
        ...parsed.data,
        course_id: parsed.data.course_id || null,
        due_date: new Date(parsed.data.due_date).toISOString(),
        attachment_url,
        attachment_name,
      };

      if (editing) {
        const { error } = await supabase
          .from('assignments')
          .update(payload)
          .eq('id', editing.id)
          .eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'Assignment updated', variant: 'success' });
      } else {
        const { error } = await supabase
          .from('assignments')
          .insert({ ...payload, user_id: user.id });
        if (error) throw error;
        toast({ title: 'Assignment created', variant: 'success' });
      }

      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save assignment.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleCompleted = async (item: Assignment) => {
    const nextStatus: AssignmentStatus = item.status === 'Completed' ? 'To Do' : 'Completed';
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('assignments')
        .update({ status: nextStatus })
        .eq('id', item.id);
      if (error) throw error;
      toast({
        title: nextStatus === 'Completed' ? 'Marked as completed!' : 'Reopened assignment',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Error updating status',
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('assignments').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast({ title: 'Assignment deleted', variant: 'success' });
      setDeleteTarget(null);
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const priorityRank: Record<AssignmentPriority, number> = { High: 1, Medium: 2, Low: 3 };

  const filtered = assignments
    .filter((a) => {
      const matchesSearch =
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        (a.description || '').toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || a.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    })
    .sort((a, b) => {
      if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Assignments</h1>
          <p className="text-sm text-[#64748B]">
            Track coursework deadlines, priorities, and submission progress
          </p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Assignment
        </button>
      </div>

      {/* Filters */}
      <div className="saas-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assignments..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field"
        >
          <option value="ALL">All Statuses</option>
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Overdue">Overdue</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="input-field"
        >
          <option value="ALL">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'due_date' | 'priority')}
          className="input-field"
        >
          <option value="due_date">Sort by Due Date</option>
          <option value="priority">Sort by Priority</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="saas-card p-8 text-center text-sm text-[#64748B]">Loading assignments...</div>
      ) : filtered.length === 0 ? (
        <div className="saas-card py-14 px-6 text-center">
          <p className="text-base font-semibold">No assignments match your filters</p>
          <p className="mt-1 text-sm text-[#64748B]">Create a new task to stay ahead of your deadlines.</p>
          <button type="button" onClick={() => openModal()} className="btn-primary mt-5">
            <Plus className="h-4 w-4" />
            Add Assignment
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const dueBadge = formatDueBadge(item.due_date);
            const isDone = item.status === 'Completed';
            return (
              <div
                key={item.id}
                className="saas-card saas-card-hover p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleCompleted(item)}
                    className="mt-0.5 text-[#6366F1] hover:scale-110 transition-transform"
                    aria-label="Toggle completed"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#94A3B8]" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.course && (
                        <span
                          className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: item.course.color }}
                        >
                          {item.course.course_code}
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          item.priority === 'High'
                            ? 'bg-red-100 text-red-700'
                            : item.priority === 'Medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.priority}
                      </span>
                      <span className="rounded-md bg-indigo-50 text-[#6366F1] px-2 py-0.5 text-[10px] font-semibold">
                        {item.status}
                      </span>
                      {item.is_sample && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Sample
                        </span>
                      )}
                    </div>

                    <h3
                      className={`mt-1.5 text-base font-semibold ${
                        isDone ? 'line-through text-[#94A3B8]' : 'text-[#1E293B] dark:text-white'
                      }`}
                    >
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="mt-1 text-xs text-[#64748B] line-clamp-2">{item.description}</p>
                    )}
                    {item.attachment_name && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-[#6366F1]">
                        <Paperclip className="h-3.5 w-3.5" />
                        {item.attachment_name}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      dueBadge.urgent && !isDone
                        ? 'bg-[#EF4444]/10 text-[#EF4444]'
                        : 'bg-[#F7F8FC] dark:bg-slate-800 text-[#64748B]'
                    }`}
                  >
                    {dueBadge.label}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(item)}
                      className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#6366F1]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="rounded-lg p-2 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <h2 className="text-base font-bold">
                {editing ? 'Edit Assignment' : 'Create Assignment'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Assignment Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Database Normalization Lab"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Course</label>
                  <select
                    value={form.course_id}
                    onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                    className="input-field"
                  >
                    <option value="">General / Unassigned</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} — {c.course_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Due Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as AssignmentPriority })
                    }
                    className="input-field"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as AssignmentStatus })
                    }
                    className="input-field"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Instructions, rubric notes, or submission link..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Attachment (Optional, Max 10MB)</label>
                <input
                  type="file"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#64748B]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Update Assignment' : 'Create Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assignment"
        description={`Delete "${deleteTarget?.title}"? This action cannot be undone.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
