'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckCircle2,
  Trash2,
  Timer,
  Target,
  Clock,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { studyGoalSchema } from '@/lib/validations';
import type { Course, StudySession, StudyGoal } from '@/types/database';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function StudyPlannerPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [goals, setGoals] = useState<StudyGoal[]>([]);

  // Pomodoro State
  const [mode, setMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [customMinutes, setCustomMinutes] = useState({ focus: 25, short: 5, long: 15 });
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionTitle, setSessionTitle] = useState('Deep Study Session');
  const [selectedCourseId, setSelectedCourseId] = useState('');

  // Goal Form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<'daily' | 'weekly'>('daily');
  const [goalMinutes, setGoalMinutes] = useState('120');
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<StudyGoal | null>(null);

  const loadPlannerData = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [cRes, sRes, gRes] = await Promise.all([
      supabase.from('courses').select('*').eq('user_id', user.id),
      supabase
        .from('study_sessions')
        .select('*, course:courses(id, course_code, course_name, color)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(15),
      supabase
        .from('study_goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

    if (cRes.data) setCourses(cRes.data as Course[]);
    if (sRes.data) setSessions(sRes.data as StudySession[]);
    if (gRes.data) setGoals(gRes.data as StudyGoal[]);
  }, []);

  useEffect(() => {
    loadPlannerData();
  }, [loadPlannerData]);

  const logCompletedFocusSession = useCallback(
    async (minutesCompleted: number) => {
      if (!isSupabaseConfigured()) return;
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        await supabase.from('study_sessions').insert({
          user_id: user.id,
          course_id: selectedCourseId || null,
          title: sessionTitle || 'Pomodoro Focus Session',
          duration_minutes: minutesCompleted,
          session_type: 'pomodoro',
          session_date: new Date().toISOString().slice(0, 10),
        });

        toast({
          title: 'Focus session logged!',
          description: `Recorded ${minutesCompleted} minutes to your study analytics.`,
          variant: 'success',
        });
        await loadPlannerData();
      } catch {}
    },
    [selectedCourseId, sessionTitle, toast, loadPlannerData]
  );

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === 'focus') {
            logCompletedFocusSession(customMinutes.focus);
          } else {
            toast({ title: 'Break finished!', description: 'Ready for your next focus block.', variant: 'info' });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, mode, customMinutes.focus, logCompletedFocusSession, toast]);

  const switchMode = (nextMode: 'focus' | 'short' | 'long') => {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(customMinutes[nextMode] * 60);
  };

  const handleDurationChange = (nextMode: 'focus' | 'short' | 'long', val: number) => {
    const safeVal = Math.max(1, Math.min(180, val || 1));
    const updated = { ...customMinutes, [nextMode]: safeVal };
    setCustomMinutes(updated);
    if (mode === nextMode && !running) {
      setSecondsLeft(safeVal * 60);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = studyGoalSchema.safeParse({
      title: goalTitle,
      goal_type: goalType,
      target_minutes: Number(goalMinutes),
      target_date: new Date().toISOString().slice(0, 10),
    });
    if (!parsed.success) {
      toast({ title: 'Invalid goal', description: parsed.error.errors[0]?.message, variant: 'error' });
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('study_goals').insert({
        ...parsed.data,
        user_id: user.id,
      });
      if (error) throw error;
      setGoalTitle('');
      toast({ title: 'Study goal added', variant: 'success' });
      await loadPlannerData();
    } catch (err) {
      toast({
        title: 'Failed to create goal',
        description: err instanceof Error ? err.message : 'Error saving goal',
        variant: 'error',
      });
    }
  };

  const toggleGoalComplete = async (goal: StudyGoal) => {
    const supabase = createClient();
    await supabase
      .from('study_goals')
      .update({
        is_completed: !goal.is_completed,
        completed_minutes: !goal.is_completed ? goal.target_minutes : 0,
      })
      .eq('id', goal.id);
    await loadPlannerData();
  };

  const deleteGoal = async () => {
    if (!deleteGoalTarget) return;
    const supabase = createClient();
    await supabase.from('study_goals').delete().eq('id', deleteGoalTarget.id);
    setDeleteGoalTarget(null);
    toast({ title: 'Study goal removed', variant: 'success' });
    await loadPlannerData();
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">Study Planner &amp; Pomodoro</h1>
        <p className="text-sm text-[#64748B]">
          Plan daily &amp; weekly study goals and log focused Pomodoro sessions directly to your database
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pomodoro Timer Card */}
        <div className="lg:col-span-5 saas-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Timer className="h-5 w-5 text-[#6366F1]" />
              <h2 className="text-base font-bold">Pomodoro Focus Timer</h2>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F7F8FC] dark:bg-slate-800 p-1">
              {[
                { key: 'focus', label: `Focus (${customMinutes.focus}m)` },
                { key: 'short', label: `Short (${customMinutes.short}m)` },
                { key: 'long', label: `Long (${customMinutes.long}m)` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => switchMode(tab.key as 'focus' | 'short' | 'long')}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    mode === tab.key
                      ? 'bg-[#6366F1] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="my-8 text-center">
              <div className="text-6xl font-extrabold tracking-tight text-[#1E293B] dark:text-white font-mono">
                {mins}:{secs}
              </div>
              <p className="mt-2 text-xs font-medium text-[#64748B]">
                {mode === 'focus' ? 'Stay focused on one task' : 'Step away and recharge'}
              </p>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="What are you studying?"
                className="input-field"
              />
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="input-field"
              >
                <option value="">General Study (No specific course)</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course_code} — {c.course_name}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Focus (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={customMinutes.focus}
                    onChange={(e) => handleDurationChange('focus', Number(e.target.value))}
                    className="input-field py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Short Break</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customMinutes.short}
                    onChange={(e) => handleDurationChange('short', Number(e.target.value))}
                    className="input-field py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Long Break</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customMinutes.long}
                    onChange={(e) => handleDurationChange('long', Number(e.target.value))}
                    className="input-field py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="btn-primary flex-1 py-3"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Pause' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(customMinutes[mode] * 60);
              }}
              className="btn-secondary py-3"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => logCompletedFocusSession(customMinutes.focus)}
              className="btn-secondary py-3 text-xs"
              title="Log manual completed session now"
            >
              Log Now
            </button>
          </div>
        </div>

        {/* Study Goals & History */}
        <div className="lg:col-span-7 space-y-6">
          <div className="saas-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Target className="h-5 w-5 text-[#6366F1]" />
              <h2 className="text-base font-bold">Study Goals</h2>
            </div>

            <form onSubmit={handleCreateGoal} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mb-5">
              <input
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. Review Chapter 4 & 5"
                className="input-field sm:col-span-6"
              />
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as 'daily' | 'weekly')}
                className="input-field sm:col-span-2"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
              <input
                type="number"
                min={5}
                value={goalMinutes}
                onChange={(e) => setGoalMinutes(e.target.value)}
                placeholder="Minutes"
                className="input-field sm:col-span-2"
              />
              <button type="submit" className="btn-primary sm:col-span-2">
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            {goals.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-6">
                No study goals created yet. Add a daily or weekly target above.
              </p>
            ) : (
              <div className="space-y-2.5">
                {goals.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleGoalComplete(g)}
                        className={g.is_completed ? 'text-[#10B981]' : 'text-[#94A3B8]'}
                      >
                        <CheckCircle2 className="h-5 w-5" />
                      </button>
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            g.is_completed ? 'line-through text-[#94A3B8]' : ''
                          }`}
                        >
                          {g.title}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {g.goal_type.toUpperCase()} • Target: {g.target_minutes} mins
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteGoalTarget(g)}
                      className="text-[#64748B] hover:text-[#EF4444] p-1.5"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="saas-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-5 w-5 text-[#6366F1]" />
              <h2 className="text-base font-bold">Recent Focus Sessions ({sessions.length})</h2>
            </div>

            {sessions.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-6">
                Complete a Pomodoro session to see your logged study history here.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {sessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#1E293B] dark:text-white">{s.title}</p>
                      <p className="text-[#64748B]">
                        {s.course ? `${s.course.course_code} • ` : ''}
                        {s.session_date}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#6366F1]/10 px-2.5 py-1 font-bold text-[#6366F1]">
                      +{s.duration_minutes} mins
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteGoalTarget)}
        title="Delete Study Goal"
        description={`Remove "${deleteGoalTarget?.title}"?`}
        onConfirm={deleteGoal}
        onCancel={() => setDeleteGoalTarget(null)}
      />
    </div>
  );
}
