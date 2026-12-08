export type AssignmentPriority = 'Low' | 'Medium' | 'High';
export type AssignmentStatus = 'To Do' | 'In Progress' | 'Completed' | 'Overdue';
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export type AiMode = 'tutor' | 'summarizer' | 'quiz' | 'flashcards' | 'planner' | 'doc_qa';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  university: string | null;
  faculty: string | null;
  major: string | null;
  student_id: string | null;
  avatar_url: string | null;
  language: 'en' | 'th';
  theme: 'light' | 'dark';
  timezone: string;
  date_format: string;
  notify_assignments: boolean;
  notify_exams: boolean;
  notify_study: boolean;
  weekly_study_goal_hours: number;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  user_id: string;
  course_code: string;
  course_name: string;
  instructor: string | null;
  credit: number;
  semester: string | null;
  academic_year: string | null;
  room: string | null;
  color: string;
  description: string | null;
  current_grade: string | null;
  score_percentage: number | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface Schedule {
  id: string;
  user_id: string;
  course_id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  room: string | null;
  instructor: string | null;
  created_at: string;
  updated_at: string;
  course?: Pick<Course, 'id' | 'course_code' | 'course_name' | 'color' | 'instructor' | 'room'>;
}

export interface Assignment {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  description: string | null;
  due_date: string;
  priority: AssignmentPriority;
  status: AssignmentStatus;
  attachment_url: string | null;
  attachment_name: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  course?: Pick<Course, 'id' | 'course_code' | 'course_name' | 'color'> | null;
}

export interface Exam {
  id: string;
  user_id: string;
  course_id: string;
  title: string;
  exam_date: string;
  start_time: string | null;
  end_time: string | null;
  room: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  course?: Pick<Course, 'id' | 'course_code' | 'course_name' | 'color'>;
}

export interface Note {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  content: string;
  tags: string[];
  is_pinned: boolean;
  attachment_url: string | null;
  attachment_name: string | null;
  created_at: string;
  updated_at: string;
  course?: Pick<Course, 'id' | 'course_code' | 'course_name' | 'color'> | null;
}

export interface StudySession {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  duration_minutes: number;
  session_type: 'pomodoro' | 'planned' | 'manual';
  session_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  course?: Pick<Course, 'id' | 'course_code' | 'course_name' | 'color'> | null;
}

export interface StudyGoal {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  goal_type: 'daily' | 'weekly';
  target_minutes: number;
  completed_minutes: number;
  target_date: string;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface AiConversation {
  id: string;
  user_id: string;
  title: string;
  mode: AiMode;
  course_id: string | null;
  document_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  course_id: string | null;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  extracted_text: string | null;
  chunks: Array<{ index: number; content: string }> | null;
  created_at: string;
  updated_at: string;
}

export interface Flashcard {
  id: string;
  user_id: string;
  course_id: string | null;
  deck_title: string;
  question: string;
  answer: string;
  status: 'new' | 'known' | 'need_review';
  created_at: string;
  updated_at: string;
}

export interface Quiz {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  score: number | null;
  total_questions: number;
  created_at: string;
  updated_at: string;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  user_id: string;
  question_type: 'multiple_choice' | 'true_false' | 'short_answer';
  question_text: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
  user_answer: string | null;
  is_correct: boolean | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'assignment' | 'exam' | 'study' | 'system';
  link: string | null;
  is_read: boolean;
  created_at: string;
}
