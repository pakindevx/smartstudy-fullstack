import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, isPast, isToday, isTomorrow, differenceInDays, parseISO } from 'date-fns';
import type { AssignmentStatus, DayOfWeek } from '@/types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function formatTimeShort(timeStr: string): string {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

export function getTodayDayOfWeek(): DayOfWeek {
  const days: DayOfWeek[] = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return days[new Date().getDay()];
}

export function computeAssignmentStatus(
  status: AssignmentStatus,
  dueDateIso: string
): AssignmentStatus {
  if (status === 'Completed') return 'Completed';
  try {
    const due = parseISO(dueDateIso);
    if (isPast(due) && !isToday(due)) {
      return 'Overdue';
    }
  } catch {}
  return status;
}

export function formatDueBadge(dueDateIso: string): { label: string; urgent: boolean } {
  try {
    const date = parseISO(dueDateIso);
    if (isToday(date)) return { label: 'Due Today', urgent: true };
    if (isTomorrow(date)) return { label: 'Due Tomorrow', urgent: true };
    const diff = differenceInDays(date, new Date());
    if (diff < 0) return { label: `${Math.abs(diff)}d overdue`, urgent: true };
    if (diff <= 3) return { label: `In ${diff} days`, urgent: true };
    return { label: format(date, 'MMM d, yyyy'), urgent: false };
  } catch {
    return { label: dueDateIso, urgent: false };
  }
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function hasScheduleOverlap(
  existing: Array<{ id?: string; day_of_week: DayOfWeek; start_time: string; end_time: string }>,
  candidate: { id?: string; day_of_week: DayOfWeek; start_time: string; end_time: string }
): boolean {
  const candStart = timeToMinutes(candidate.start_time);
  const candEnd = timeToMinutes(candidate.end_time);

  return existing.some((item) => {
    if (candidate.id && item.id === candidate.id) return false;
    if (item.day_of_week !== candidate.day_of_week) return false;
    const itemStart = timeToMinutes(item.start_time);
    const itemEnd = timeToMinutes(item.end_time);
    return candStart < itemEnd && candEnd > itemStart;
  });
}

export function splitTextIntoChunks(text: string, chunkSize = 1200, overlap = 200): Array<{ index: number; content: string }> {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const chunks: Array<{ index: number; content: string }> = [];
  let start = 0;
  let index = 1;
  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    chunks.push({ index, content: clean.slice(start, end) });
    if (end >= clean.length) break;
    start += chunkSize - overlap;
    index++;
  }
  return chunks;
}

export function retrieveTopChunks(
  chunks: Array<{ index: number; content: string }>,
  query: string,
  topK = 4
): Array<{ index: number; content: string }> {
  if (!chunks || chunks.length === 0) return [];
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9\u0E00-\u0E7F]+/)
    .filter((t) => t.length > 1);

  const scored = chunks.map((chunk) => {
    const lower = chunk.content.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (lower.includes(token)) score += 1;
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map((s) => s.chunk);
}
