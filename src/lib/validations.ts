import { z } from 'zod';

export const courseSchema = z.object({
  course_code: z.string().min(2, 'Course code is required').max(20),
  course_name: z.string().min(2, 'Course name is required').max(120),
  instructor: z.string().max(100).optional().nullable(),
  credit: z.coerce.number().min(0.5).max(12).default(3),
  semester: z.string().max(30).optional().nullable(),
  academic_year: z.string().max(20).optional().nullable(),
  room: z.string().max(50).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color').default('#6366F1'),
  description: z.string().max(1000).optional().nullable(),
  current_grade: z.string().max(10).optional().nullable(),
  score_percentage: z.coerce.number().min(0).max(100).optional().nullable(),
});

export const scheduleSchema = z.object({
  course_id: z.string().uuid('Please select a course'),
  day_of_week: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
  start_time: z.string().min(4, 'Start time is required'),
  end_time: z.string().min(4, 'End time is required'),
  room: z.string().max(50).optional().nullable(),
  instructor: z.string().max(100).optional().nullable(),
});

export const assignmentSchema = z.object({
  title: z.string().min(2, 'Title is required').max(150),
  description: z.string().max(2000).optional().nullable(),
  course_id: z.string().uuid().optional().nullable().or(z.literal('')),
  due_date: z.string().min(1, 'Due date is required'),
  priority: z.enum(['Low', 'Medium', 'High']).default('Medium'),
  status: z.enum(['To Do', 'In Progress', 'Completed', 'Overdue']).default('To Do'),
});

export const noteSchema = z.object({
  title: z.string().min(1, 'Title is required').max(150),
  content: z.string().default(''),
  course_id: z.string().uuid().optional().nullable().or(z.literal('')),
  tags: z.array(z.string()).default([]),
  is_pinned: z.boolean().default(false),
});

export const studyGoalSchema = z.object({
  title: z.string().min(2, 'Goal title is required').max(120),
  course_id: z.string().uuid().optional().nullable().or(z.literal('')),
  goal_type: z.enum(['daily', 'weekly']).default('daily'),
  target_minutes: z.coerce.number().min(5).max(3000),
  target_date: z.string().min(1),
});

export const aiRequestSchema = z.object({
  mode: z.enum(['tutor', 'summarizer', 'quiz', 'flashcards', 'planner', 'doc_qa']),
  prompt: z.string().min(1, 'Prompt is required').max(15000),
  conversationId: z.string().uuid().optional().nullable(),
  courseId: z.string().uuid().optional().nullable(),
  documentId: z.string().uuid().optional().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
  questionCount: z.coerce.number().min(1).max(15).optional().default(5),
});
