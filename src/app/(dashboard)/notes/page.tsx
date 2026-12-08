'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Pin,
  Edit2,
  Trash2,
  FileText,
  X,
  Loader2,
  Paperclip,
  Tag,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { noteSchema } from '@/lib/validations';
import type { Note, Course } from '@/types/database';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function NotesPage() {
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    course_id: '',
    tagsInput: '',
    is_pinned: false,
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

      const [nRes, cRes] = await Promise.all([
        supabase
          .from('notes')
          .select('*, course:courses(id, course_code, course_name, color)')
          .eq('user_id', user.id)
          .order('is_pinned', { ascending: false })
          .order('updated_at', { ascending: false }),
        supabase.from('courses').select('*').eq('user_id', user.id),
      ]);

      if (nRes.data) setNotes(nRes.data as Note[]);
      if (cRes.data) setCourses(cRes.data as Course[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (note?: Note) => {
    setFile(null);
    if (note) {
      setEditing(note);
      setForm({
        title: note.title,
        content: note.content,
        course_id: note.course_id || '',
        tagsInput: (note.tags || []).join(', '),
        is_pinned: note.is_pinned,
      });
    } else {
      setEditing(null);
      setForm({
        title: '',
        content: '',
        course_id: courses[0]?.id || '',
        tagsInput: '',
        is_pinned: false,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = form.tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = noteSchema.safeParse({
      title: form.title,
      content: form.content,
      course_id: form.course_id || null,
      tags,
      is_pinned: form.is_pinned,
    });

    if (!parsed.success) {
      toast({
        title: 'Validation error',
        description: parsed.error.errors[0]?.message,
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

      let attachment_url = editing?.attachment_url || null;
      let attachment_name = editing?.attachment_name || null;

      if (file) {
        if (file.size > 10 * 1024 * 1024) throw new Error('File must be under 10MB.');
        const path = `${user.id}/notes/${Date.now()}_${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('smartstudy-files')
          .upload(path, file);
        if (!uploadErr) {
          attachment_url = path;
          attachment_name = file.name;
        }
      }

      const payload = { ...parsed.data, attachment_url, attachment_name };

      if (editing) {
        const { error } = await supabase
          .from('notes')
          .update(payload)
          .eq('id', editing.id)
          .eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'Note updated', variant: 'success' });
      } else {
        const { error } = await supabase.from('notes').insert({ ...payload, user_id: user.id });
        if (error) throw error;
        toast({ title: 'Note saved', variant: 'success' });
      }

      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save note.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (note: Note) => {
    const supabase = createClient();
    await supabase.from('notes').update({ is_pinned: !note.is_pinned }).eq('id', note.id);
    await loadData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      await supabase.from('notes').delete().eq('id', deleteTarget.id);
      toast({ title: 'Note deleted', variant: 'success' });
      setDeleteTarget(null);
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const filtered = notes.filter((n) => {
    const q = search.toLowerCase();
    const matchesSearch =
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      (n.tags || []).some((t) => t.toLowerCase().includes(q));
    const matchesCourse = courseFilter === 'ALL' || n.course_id === courseFilter;
    return matchesSearch && matchesCourse;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Notes</h1>
          <p className="text-sm text-[#64748B]">
            Capture lecture notes, pin key study guides, and organize by course &amp; tags
          </p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Note
        </button>
      </div>

      <div className="saas-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by title, content, or tag..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="input-field sm:w-56"
        >
          <option value="ALL">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.course_code} — {c.course_name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="saas-card p-8 text-center text-sm text-[#64748B]">Loading notes...</div>
      ) : filtered.length === 0 ? (
        <div className="saas-card py-14 px-6 text-center">
          <FileText className="h-10 w-10 text-[#6366F1] mx-auto" />
          <h3 className="mt-3 text-base font-semibold">No notes found</h3>
          <p className="mt-1 text-sm text-[#64748B]">Create structured study notes for your courses.</p>
          <button type="button" onClick={() => openModal()} className="btn-primary mt-5">
            <Plus className="h-4 w-4" />
            Create First Note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((note) => (
            <div key={note.id} className="saas-card saas-card-hover p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {note.course && (
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: note.course.color }}
                      >
                        {note.course.course_code}
                      </span>
                    )}
                    {note.is_pinned && (
                      <span className="rounded-md bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                        Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => togglePin(note)}
                      className={`p-1.5 rounded-lg ${
                        note.is_pinned ? 'text-[#6366F1]' : 'text-[#94A3B8] hover:text-[#6366F1]'
                      }`}
                      title="Pin note"
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal(note)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#6366F1]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-2.5 text-base font-bold text-[#1E293B] dark:text-white">
                  {note.title}
                </h3>
                <p className="mt-2 text-xs text-[#64748B] whitespace-pre-line line-clamp-5 leading-relaxed">
                  {note.content}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
                {note.tags && note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {note.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-[#64748B]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {note.attachment_name && (
                  <p className="inline-flex items-center gap-1 text-[11px] text-[#6366F1]">
                    <Paperclip className="h-3 w-3" />
                    {note.attachment_name}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <h2 className="text-base font-bold">{editing ? 'Edit Note' : 'Create Study Note'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Note Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Lecture 04: Relational Algebra & SQL Joins"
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
                    <option value="">General Note</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} — {c.course_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tags (comma-separated)</label>
                  <input
                    value={form.tagsInput}
                    onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                    placeholder="midterm, sql, chapter4"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Content (Markdown supported)</label>
                <textarea
                  rows={8}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Write your lecture summary, key formulas, and definitions..."
                  className="input-field font-mono text-xs"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                    className="rounded border-slate-300 text-[#6366F1]"
                  />
                  Pin this note to the top
                </label>

                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#64748B]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Note"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
