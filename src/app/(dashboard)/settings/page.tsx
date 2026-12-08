'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Loader2, LogOut, ShieldAlert, User, Bell, Sliders } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    university: '',
    faculty: '',
    major: '',
    student_id: '',
    language: 'en' as 'en' | 'th',
    timezone: 'Asia/Bangkok',
    date_format: 'MMM dd, yyyy',
    weekly_study_goal_hours: '15',
    notify_assignments: true,
    notify_exams: true,
    notify_study: true,
  });

  const loadProfile = useCallback(async () => {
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

      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data) {
        setForm({
          full_name: data.full_name || '',
          email: data.email || user.email || '',
          university: data.university || '',
          faculty: data.faculty || '',
          major: data.major || '',
          student_id: data.student_id || '',
          language: data.language || 'en',
          timezone: data.timezone || 'Asia/Bangkok',
          date_format: data.date_format || 'MMM dd, yyyy',
          weekly_study_goal_hours: String(data.weekly_study_goal_hours || 15),
          notify_assignments: Boolean(data.notify_assignments),
          notify_exams: Boolean(data.notify_exams),
          notify_study: Boolean(data.notify_study),
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        email: form.email,
        full_name: form.full_name,
        university: form.university || null,
        faculty: form.faculty || null,
        major: form.major || null,
        student_id: form.student_id || null,
        language: form.language,
        timezone: form.timezone,
        date_format: form.date_format,
        weekly_study_goal_hours: Number(form.weekly_study_goal_hours) || 15,
        notify_assignments: form.notify_assignments,
        notify_exams: form.notify_exams,
        notify_study: form.notify_study,
      });

      if (error) throw error;
      toast({ title: 'Settings saved', description: 'Your profile and preferences are updated.', variant: 'success' });
      router.refresh();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not update settings.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast({ title: 'Password too short', description: 'Minimum 6 characters required.', variant: 'error' });
      return;
    }
    setUpdatingPass(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      toast({ title: 'Password updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Password update failed',
        description: err instanceof Error ? err.message : 'Unable to change password.',
        variant: 'error',
      });
    } finally {
      setUpdatingPass(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const handleDeleteWorkspaceData = async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from('courses').delete().eq('user_id', user.id);
      await supabase.from('assignments').delete().eq('user_id', user.id);
      await supabase.from('notes').delete().eq('user_id', user.id);
      await supabase.from('study_sessions').delete().eq('user_id', user.id);
      await supabase.auth.signOut();
      router.push('/');
    } finally {
      setDeleteAccountOpen(false);
    }
  };

  if (loading) {
    return <div className="saas-card p-8 text-sm text-[#64748B]">Loading settings...</div>;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Settings</h1>
        <p className="text-sm text-[#64748B]">
          Manage your student profile, academic preferences, notifications, and account security
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Profile */}
        <div className="saas-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
            <User className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-base font-bold">Student Profile</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input disabled value={form.email} className="input-field opacity-70" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">University</label>
              <input
                value={form.university}
                onChange={(e) => setForm({ ...form, university: e.target.value })}
                placeholder="University Name"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Faculty</label>
              <input
                value={form.faculty}
                onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                placeholder="Faculty of Science & Technology"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Major</label>
              <input
                value={form.major}
                onChange={(e) => setForm({ ...form, major: e.target.value })}
                placeholder="Information Technology"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Student ID (Optional)</label>
              <input
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                placeholder="6601XXXX"
                className="input-field"
              />
            </div>
          </div>
        </div>

        {/* Preferences */}
        <div className="saas-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
            <Sliders className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-base font-bold">Preferences</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Language</label>
              <select
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value as 'en' | 'th' })}
                className="input-field"
              >
                <option value="en">English (Default)</option>
                <option value="th">ไทย (Thai)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Timezone</label>
              <input
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Weekly Study Goal (Hours)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.weekly_study_goal_hours}
                onChange={(e) => setForm({ ...form, weekly_study_goal_hours: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="saas-card p-6 space-y-3">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
            <Bell className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-base font-bold">Notifications</h2>
          </div>

          {[
            { key: 'notify_assignments', label: 'Assignment Deadline Reminders' },
            { key: 'notify_exams', label: 'Upcoming Exam Reminders' },
            { key: 'notify_study', label: 'Daily Study Goal Reminders' },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between py-1.5 text-sm cursor-pointer">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(form[item.key as keyof typeof form])}
                onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                className="h-4 w-4 rounded text-[#6366F1]"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-6">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile &amp; Preferences
          </button>
        </div>
      </form>

      {/* Account Security */}
      <div className="saas-card p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
          <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
          <h2 className="text-base font-bold">Account Security</h2>
        </div>

        <form onSubmit={handlePasswordChange} className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password (min 6 chars)"
            className="input-field flex-1"
          />
          <button type="submit" disabled={updatingPass} className="btn-secondary">
            {updatingPass ? 'Updating...' : 'Change Password'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={handleSignOut} className="btn-secondary">
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>

          <button
            type="button"
            onClick={() => setDeleteAccountOpen(true)}
            className="btn-danger"
          >
            Delete Account &amp; Data
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteAccountOpen}
        title="Delete Account & Personal Data"
        description="This will permanently delete all your courses, schedules, assignments, notes, and study history. Are you sure?"
        confirmLabel="Permanently Delete"
        onConfirm={handleDeleteWorkspaceData}
        onCancel={() => setDeleteAccountOpen(false)}
      />
    </div>
  );
}
