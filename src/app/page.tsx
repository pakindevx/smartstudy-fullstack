"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";

interface Course {
  id: string;
  semester: string; // e.g. "1/2569"
  code: string;
  name: string;
  credits: number;
  grade: string;
}

interface Task {
  id: string;
  title: string;
  course: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  completed: boolean;
  completedAt?: string; // ISO string
}

interface ScheduleItem {
  id: string;
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  time: string;
  code: string;
  title: string;
  room: string;
  tag: "Coding" | "Core" | "General";
}

interface ExamTopic {
  id: string;
  title: string;
  done: boolean;
}

interface ExamItem {
  id: string;
  courseCode: string;
  courseName: string;
  examType: "Midterm" | "Final" | "Quiz";
  date: string; // YYYY-MM-DD
  time: string;
  room: string;
  topics: ExamTopic[];
}

interface CodeSnippetItem {
  id: string;
  courseCode: string;
  title: string;
  language: string;
  code: string;
}

interface FlashcardItem {
  id: string;
  courseCode: string;
  question: string;
  answer: string;
  mastered: boolean;
}

interface CourseOption {
  code: string;
  shortLabel: string;
}

interface AmbientTrack {
  id: "lofi" | "rain" | "coding";
  title: string;
  subtitle: string;
  bpmLabel: string;
}

interface FocusSessionRecord {
  id: string;
  minutes: number;
  completedAt: string;
  dateKey: string;
}

interface ActivityDayMap {
  [dateKey: string]: number;
}

interface ScoreCategory {
  id: string;
  name: string;
  weight: number;
  maxScore: number;
  earnedScore: number | null;
}

interface Cutoffs {
  A: number;
  "B+": number;
  B: number;
  "C+": number;
  C: number;
  "D+": number;
  D: number;
}

const BKK_TIMEZONE = "Asia/Bangkok";

const GRADE_POINTS: Record<string, number | null> = {
  A: 4.0,
  "B+": 3.5,
  B: 3.0,
  "C+": 2.5,
  C: 2.0,
  "D+": 1.5,
  D: 1.0,
  F: 0.0,
  S: null,
  U: null,
  W: null,
};

const WHATIF_GRADE_OPTIONS = ["A", "B+", "B", "C+", "C", "D+", "D", "F"] as const;
const TARGET_GRADE_ORDER = ["A", "B+", "B", "C+", "C", "D+", "D"] as const;

const DEFAULT_CUTOFFS: Cutoffs = {
  A: 80,
  "B+": 75,
  B: 70,
  "C+": 65,
  C: 60,
  "D+": 55,
  D: 50,
};

const DAYS_LIST: ScheduleItem["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const JS_DAY_MAP: ScheduleItem["day"][] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const AMBIENT_TRACKS: AmbientTrack[] = [
  { id: "lofi", title: "Deep Lo-Fi Chord Pad", subtitle: "คอร์ดอุ่นๆ นุ่มหู สำหรับอ่านหนังสือ", bpmLabel: "78 BPM" },
  { id: "rain", title: "Soft Rain & Brown Noise", subtitle: "เสียงฝนตกเบาๆ ตัดเสียงรบกวนรอบข้าง", bpmLabel: "AMBIENT" },
  { id: "coding", title: "Night Coding Synth", subtitle: "โทนอิเล็กทรอนิกส์นิ่งๆ สายเขียนโค้ด", bpmLabel: "90 BPM" },
];

const DAILY_MOTIVATIONS: Record<ScheduleItem["day"], string> = {
  Mon: "เริ่มต้นสัปดาห์อย่างมีจังหวะ — โฟกัสทีละงานเล็กๆ แล้วค่อยต่อยอดให้ครบ",
  Tue: "ความสม่ำเสมอชนะแรงฮึดชั่วคราว — ค่อยๆ เก็บแต้มความเข้าใจในแต่ละคาบ",
  Wed: "ครึ่งทางของสัปดาห์แล้ว — เช็กเดดไลน์ล่วงหน้าจะลดความกดดันได้มาก",
  Thu: "รักษาโมเมนตัมไว้ — ทบทวนจุดที่ยังไม่คล่องก่อนถึงวันหยุด",
  Fri: "ปิดจ็อบสัปดาห์ให้สะอาด — เคลียร์งานค้างและจดโน้ตสิ่งที่ได้เรียนรู้",
  Sat: "วันพักสมองและทบทวนแบบไม่เร่งรีบ — เติมพลังให้พร้อมสำหรับสัปดาห์หน้า",
  Sun: "เตรียมตัวล่วงหน้าอย่างใจเย็น — วางแผนตารางเรียนและงานส่งให้ชัดเจน",
};

const DEV_TIPS = [
  "Commit โค้ดทีละฟีเจอร์เล็กๆ จะย้อนแก้บั๊กง่ายกว่าแก้ทีเดียวทั้งไฟล์",
  "อ่านโจทย์ให้ครบก่อนเริ่มเขียนโค้ด 10 นาที ช่วยประหยัดเวลาดีบักได้เป็นชั่วโมง",
  "โฟกัส 25 นาที พักสายตา 5 นาที ช่วยให้จำโครงสร้างข้อมูลและอัลกอริทึมได้แม่นขึ้น",
  "ตั้งชื่อตัวแปรให้สื่อความหมาย กลับมาอ่านโค้ดตัวเองสัปดาห์หน้าจะได้ไม่งง",
  "ลองอธิบายโค้ดให้ตัวเองฟังทีละบรรทัด ถ้าติดตรงไหนแสดงว่าจุดนั้นต้องทบทวน",
];

function isNonGpaGrade(grade: string): boolean {
  const g = grade.trim().toUpperCase();
  return g === "S" || g === "U" || g === "W" || GRADE_POINTS[g] === null || GRADE_POINTS[g] === undefined;
}

function getGradeFromPercent(pct: number, cutoffs: Cutoffs): string {
  if (pct >= cutoffs.A) return "A";
  if (pct >= cutoffs["B+"]) return "B+";
  if (pct >= cutoffs.B) return "B";
  if (pct >= cutoffs["C+"]) return "C+";
  if (pct >= cutoffs.C) return "C";
  if (pct >= cutoffs["D+"]) return "D+";
  if (pct >= cutoffs.D) return "D";
  return "F";
}

function extractYouTubeEmbedUrl(url: string): string | null {
  const clean = url.trim();
  if (!clean) return null;
  const regExp = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = clean.match(regExp);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}?rel=0`;
  }
  return null;
}

function getBangkokDateParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BKK_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  parts.forEach((p) => {
    if (p.type !== "literal") map[p.type] = p.value;
  });
  const year = Number(map.year || "2026");
  const month = Number(map.month || "12");
  const day = Number(map.day || "5");
  const hour = Number(map.hour || "0");
  const minute = Number(map.minute || "0");
  const second = Number(map.second || "0");
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, hour, minute, second, dateKey, utcDay };
}

function addDaysToDateKey(dateKey: string, offsetDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function getDaysDiffFromToday(targetDateKey: string, todayKey: string): number {
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const [dy, dm, dd] = targetDateKey.split("-").map(Number);
  const todayUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const targetUtc = Date.UTC(dy, (dm || 1) - 1, dd || 1);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

function parseTimeRangeToMinutes(rangeStr: string): { startMin: number | null; endMin: number | null } {
  const matches = rangeStr.match(/(\d{1,2}):(\d{2})/g);
  if (!matches || matches.length < 2) return { startMin: null, endMin: null };
  const [sh, sm] = matches[0].split(":").map(Number);
  const [eh, em] = matches[1].split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return { startMin: null, endMin: null };
  return { startMin: sh * 60 + sm, endMin: eh * 60 + em };
}

function getScheduleDurationHours(rangeStr: string): number {
  const { startMin, endMin } = parseTimeRangeToMinutes(rangeStr);
  if (startMin === null || endMin === null || endMin <= startMin) return 1.5;
  return Number(((endMin - startMin) / 60).toFixed(2));
}

function getTaskDueTimestamp(dueDate: string, dueTime?: string): number {
  if (!dueDate) return Number.MAX_SAFE_INTEGER;
  const cleanTime = dueTime && /^\d{2}:\d{2}$/.test(dueTime) ? dueTime : "23:59";
  const ts = new Date(`${dueDate}T${cleanTime}:00+07:00`).getTime();
  return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
}

function getDueMeta(
  dueDate: string,
  dueTime: string | undefined,
  completed: boolean,
  nowDate: Date,
  todayKey: string,
  isDark: boolean
) {
  if (completed) {
    return {
      label: dueDate ? `เสร็จแล้ว • ${dueDate}${dueTime ? ` ${dueTime}` : ""}` : "เสร็จแล้ว",
      countdown: "Completed",
      status: "completed" as const,
      badgeClass: isDark
        ? "bg-[#161B22] text-[#8B949E] border-[#30363D]"
        : "bg-slate-100 text-slate-500 border-slate-200",
      urgency: 99,
    };
  }
  if (!dueDate) {
    return {
      label: "ไม่ระบุวันส่ง",
      countdown: "No deadline",
      status: "upcoming" as const,
      badgeClass: isDark
        ? "bg-[#161B22] text-[#8B949E] border-[#30363D]"
        : "bg-slate-100 text-slate-600 border-slate-200",
      urgency: 50,
    };
  }

  const dueTs = getTaskDueTimestamp(dueDate, dueTime);
  const diffMs = dueTs - nowDate.getTime();
  const diffDays = getDaysDiffFromToday(dueDate, todayKey);
  const timeSuffix = dueTime ? ` ${dueTime}` : "";

  if (diffMs < 0) {
    const absDays = Math.max(1, Math.ceil(Math.abs(diffMs) / (1000 * 60 * 60 * 24)));
    return {
      label: `เลยกำหนด • ${dueDate}${timeSuffix}`,
      countdown: `เกินกำหนด ${absDays} วัน`,
      status: "overdue" as const,
      badgeClass: isDark
        ? "bg-rose-950/70 text-rose-300 border-rose-800/80"
        : "bg-rose-50 text-rose-700 border-rose-200",
      urgency: 0,
    };
  }
  if (diffDays === 0) {
    const hoursLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
    return {
      label: `ครบกำหนดวันนี้ • ${dueDate}${timeSuffix}`,
      countdown: dueTime ? `อีก ${hoursLeft} ชม.` : "ครบกำหนดวันนี้",
      status: "due_today" as const,
      badgeClass: isDark
        ? "bg-amber-950/70 text-amber-300 border-amber-700/80"
        : "bg-amber-50 text-amber-800 border-amber-300",
      urgency: 1,
    };
  }
  if (diffDays <= 2) {
    return {
      label: `กำหนดส่ง ${dueDate}${timeSuffix}`,
      countdown: `อีก ${diffDays} วัน`,
      status: "upcoming" as const,
      badgeClass: isDark
        ? "bg-indigo-950/70 text-indigo-300 border-indigo-700/80"
        : "bg-orange-50 text-orange-700 border-orange-200",
      urgency: 2,
    };
  }
  return {
    label: `กำหนดส่ง ${dueDate}${timeSuffix}`,
    countdown: `อีก ${diffDays} วัน`,
    status: "upcoming" as const,
    badgeClass: isDark
      ? "bg-sky-950/60 text-sky-300 border-sky-800/70"
      : "bg-sky-50 text-[#0284C7] border-sky-200",
    urgency: 10 + diffDays,
  };
}

function getSubjectAbbr(title: string): string {
  const clean = title.trim();
  if (!clean) return "";
  const presetMap: Record<string, string> = {
    "English for Daily-life Communication": "ENG",
    "Thai Language Use in Contemporary Context": "THAI",
    "Anthropocene": "ANTHRO",
    "Information Science for Study and Research": "INFO",
    "Information Science for Study & Research": "INFO",
    "Sports and Physical Activity": "SPORT",
    "Mathematics for Science": "MATH",
    "Fundamentals of Programming": "PROG",
    "History and Development of Computer Technology": "COM-HIST",
    "History & Development of Computer Tech": "COM-HIST",
  };
  if (presetMap[clean]) return presetMap[clean];

  const stopWords = new Set(["for", "and", "of", "the", "in", "to", "a", "an", "&"]);
  const words = clean.split(/[\s-]+/).filter((w) => w && !stopWords.has(w.toLowerCase()));
  if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function computeStreakMetrics(activityMap: ActivityDayMap, todayKey: string) {
  let currentStreak = 0;
  let cursor = todayKey;
  if ((activityMap[cursor] || 0) <= 0) {
    const yesterday = addDaysToDateKey(todayKey, -1);
    if ((activityMap[yesterday] || 0) > 0) {
      cursor = yesterday;
    }
  }
  while ((activityMap[cursor] || 0) > 0) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  const activeDates = Object.keys(activityMap)
    .filter((k) => (activityMap[k] || 0) > 0)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  activeDates.forEach((dKey) => {
    if (prevDate && addDaysToDateKey(prevDate, 1) === dKey) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = dKey;
  });

  if (currentStreak > longestStreak) longestStreak = currentStreak;
  return { currentStreak, longestStreak, totalActiveDays: activeDates.length };
}

export default function PakinDevXWorkspace() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const isDark = theme === "dark";

  const [activeTab, setActiveTab] = useState<"overview" | "schedule" | "grades" | "studyhub">("overview");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const contentAnchorRef = useRef<HTMLDivElement | null>(null);
  const taskInputRef = useRef<HTMLInputElement | null>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [syncMessage, setSyncMessage] = useState<string>("");
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [sideScratchpad, setSideScratchpad] = useState<string>("// Quick Dev Scratchpad\n// จดโค้ดหรือไอเดียสั้นๆ\n");
  const [now, setNow] = useState<Date | null>(null);
  const [tipIndex, setTipIndex] = useState<number>(0);

  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const completionLockRef = useRef<boolean>(false);

  const [musicMode, setMusicMode] = useState<"ambient" | "youtube">("ambient");
  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [isPlayingMusic, setIsPlayingMusic] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(0.35);
  const [ytInput, setYtInput] = useState<string>("https://www.youtube.com/watch?v=jfKfPfyJRdk");
  const [showYtEmbed, setShowYtEmbed] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const chordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Feature 3: Multi-Semester & Cumulative GPAX
  const [semesters, setSemesters] = useState<string[]>(["1/2569", "2/2569"]);
  const [selectedSemester, setSelectedSemester] = useState<string>("1/2569");
  const [newSemesterName, setNewSemesterName] = useState<string>("");

  const [courses, setCourses] = useState<Course[]>([
    { id: "1", semester: "1/2569", code: "002101", name: "English for Daily-life Communication", credits: 3, grade: "B+" },
    { id: "2", semester: "1/2569", code: "002107", name: "Thai Language Use in Contemporary Context", credits: 3, grade: "B" },
    { id: "3", semester: "1/2569", code: "002206", name: "Anthropocene", credits: 3, grade: "A" },
    { id: "4", semester: "1/2569", code: "002301", name: "Information Science for Study and Research", credits: 3, grade: "A" },
    { id: "5", semester: "1/2569", code: "002408", name: "Sports and Physical Activity", credits: 1, grade: "S" },
    { id: "6", semester: "1/2569", code: "252113", name: "Mathematics for Science", credits: 3, grade: "C" },
    { id: "7", semester: "1/2569", code: "254171", name: "Fundamentals of Programming", credits: 3, grade: "A" },
    { id: "8", semester: "1/2569", code: "273100", name: "History and Development of Computer Technology", credits: 1, grade: "A" },
  ]);

  const [schedule, setSchedule] = useState<ScheduleItem[]>([
    { id: "s1", day: "Mon", time: "09:00 - 11:00", code: "254171", title: "Fundamentals of Programming", room: "SC1-302", tag: "Coding" },
    { id: "s2", day: "Mon", time: "13:00 - 15:00", code: "002301", title: "Information Science for Study & Research", room: "QS-204", tag: "Core" },
    { id: "s3", day: "Tue", time: "10:00 - 12:00", code: "252113", title: "Mathematics for Science", room: "SC2-101", tag: "Core" },
    { id: "s4", day: "Wed", time: "09:00 - 11:00", code: "002101", title: "English for Daily-life Communication", room: "HU-401", tag: "General" },
    { id: "s5", day: "Wed", time: "13:30 - 15:00", code: "002206", title: "Anthropocene", room: "EN-105", tag: "General" },
    { id: "s6", day: "Thu", time: "10:00 - 12:00", code: "002107", title: "Thai Language Use in Contemporary Context", room: "HU-202", tag: "General" },
    { id: "s7", day: "Fri", time: "09:00 - 10:30", code: "273100", title: "History & Development of Computer Tech", room: "CS-Lab1", tag: "Coding" },
    { id: "s8", day: "Fri", time: "15:00 - 16:30", code: "002408", title: "Sports and Physical Activity", room: "Gymnasium", tag: "General" },
  ]);

  const [tasks, setTasks] = useState<Task[]>(() => {
    const baseKey = getBangkokDateParts(new Date()).dateKey;
    return [
      { id: "101", title: "ทบทวนตรรกะและโครงสร้างโค้ด 254171", course: "254171", dueDate: baseKey, dueTime: "18:00", completed: false },
      { id: "102", title: "สรุปประเด็นสำคัญวิชา 002301", course: "002301", dueDate: addDaysToDateKey(baseKey, 1), dueTime: "23:59", completed: false },
      { id: "103", title: "ฝึกทำโจทย์คณิตศาสตร์ 252113", course: "252113", dueDate: addDaysToDateKey(baseKey, 4), dueTime: "17:00", completed: false },
    ];
  });

  // Feature 1 (New): Exam Countdown & Topic Checklist
  const [exams, setExams] = useState<ExamItem[]>(() => {
    const baseKey = getBangkokDateParts(new Date()).dateKey;
    return [
      {
        id: "ex_1",
        courseCode: "254171",
        courseName: "Fundamentals of Programming",
        examType: "Final",
        date: addDaysToDateKey(baseKey, 10),
        time: "09:00 - 12:00",
        room: "SC1-302 • แถว B12",
        topics: [
          { id: "tp_1", title: "Java OOP, Class & Object", done: true },
          { id: "tp_2", title: "Operator Precedence & Type Casting", done: false },
          { id: "tp_3", title: "Arrays & Loops Practice", done: false },
        ],
      },
      {
        id: "ex_2",
        courseCode: "252113",
        courseName: "Mathematics for Science",
        examType: "Final",
        date: addDaysToDateKey(baseKey, 12),
        time: "13:00 - 16:00",
        room: "QS-101 • แถว A08",
        topics: [
          { id: "tp_4", title: "Limits & Derivatives", done: false },
          { id: "tp_5", title: "Integration Techniques", done: false },
        ],
      },
    ];
  });
  const [examCourseCode, setExamCourseCode] = useState<string>("254171");
  const [examType, setExamType] = useState<ExamItem["examType"]>("Final");
  const [examDate, setExamDate] = useState<string>(() => addDaysToDateKey(getBangkokDateParts(new Date()).dateKey, 7));
  const [examTime, setExamTime] = useState<string>("09:00 - 12:00");
  const [examRoom, setExamRoom] = useState<string>("");
  const [newTopicDrafts, setNewTopicDrafts] = useState<Record<string, string>>({});

  // Feature 2 (New): Per-Course Notes & Code Snippet Vault
  const [studyHubCourse, setStudyHubCourse] = useState<string>("254171");
  const [courseNotesMap, setCourseNotesMap] = useState<Record<string, string>>({
    "254171": "- จำลำดับความสำคัญของตัวดำเนินการ (Operator Precedence)\n- ระวังการหารจำนวนเต็ม int / int จะตัดทศนิยมทิ้ง\n- Explicit Casting: (double) a / b",
    "002301": "- แยกความแตกต่างระหว่าง Primary Source กับ Secondary Source\n- ทบทวนรูปแบบการอ้างอิง APA 7th Edition",
  });
  const [snippets, setSnippets] = useState<CodeSnippetItem[]>([
    {
      id: "snip_1",
      courseCode: "254171",
      title: "Java Scanner & Type Casting Template",
      language: "Java",
      code: `import java.util.Scanner;\n\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int a = sc.nextInt();\n    int b = sc.nextInt();\n    double avg = (double) (a + b) / 2;\n    System.out.printf("Avg = %.2f%n", avg);\n  }\n}`,
    },
  ]);
  const [snipTitle, setSnipTitle] = useState<string>("");
  const [snipLang, setSnipLang] = useState<string>("Java");
  const [snipCode, setSnipCode] = useState<string>("");
  const [copiedSnippetId, setCopiedSnippetId] = useState<string | null>(null);

  // Feature 4 (New): Quick Flashcards / Active Recall
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([
    {
      id: "fc_1",
      courseCode: "254171",
      question: "ในภาษา Java ผลลัพธ์ของ (double)(5 / 2) กับ (double)5 / 2 ต่างกันอย่างไร?",
      answer: "(double)(5 / 2) ได้ 2.0 เพราะหาร int ก่อนแล้วค่อยแปลง ส่วน (double)5 / 2 ได้ 2.5",
      mastered: false,
    },
    {
      id: "fc_2",
      courseCode: "273100",
      question: "สถาปัตยกรรม Von Neumann ประกอบด้วยส่วนหลักอะไรบ้าง?",
      answer: "CPU (CU + ALU), Memory Unit, Input และ Output โดยเก็บโปรแกรมและข้อมูลในหน่วยความจำเดียวกัน",
      mastered: false,
    },
  ]);
  const [fcQuestion, setFcQuestion] = useState<string>("");
  const [fcAnswer, setFcAnswer] = useState<string>("");
  const [fcIndex, setFcIndex] = useState<number>(0);
  const [fcFlipped, setFcFlipped] = useState<boolean>(false);
  const [fcFilterMode, setFcFilterMode] = useState<"all" | "unmastered">("all");

  // What-if GPA & Course Score Calculator
  const [whatIfGrades, setWhatIfGrades] = useState<Record<string, string>>({});
  const [targetGpaInput, setTargetGpaInput] = useState<string>("3.50");
  const [selectedCalcCourseId, setSelectedCalcCourseId] = useState<string>("7");
  const [courseScoresMap, setCourseScoresMap] = useState<Record<string, ScoreCategory[]>>({});
  const [cutoffs, setCutoffs] = useState<Cutoffs>(DEFAULT_CUTOFFS);
  const [catName, setCatName] = useState<string>("");
  const [catWeight, setCatWeight] = useState<string>("20");
  const [catMaxScore, setCatMaxScore] = useState<string>("20");
  const [catEarnedScore, setCatEarnedScore] = useState<string>("");

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState<string>("");
  const [editTaskCourse, setEditTaskCourse] = useState<string>("");
  const [editTaskDueDate, setEditTaskDueDate] = useState<string>("");
  const [editTaskDueTime, setEditTaskDueTime] = useState<string>("");

  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [newCourseCode, setNewCourseCode] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseCredits, setNewCourseCredits] = useState(3);
  const [newCourseGrade, setNewCourseGrade] = useState("A");

  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schedDay, setSchedDay] = useState<ScheduleItem["day"]>("Mon");
  const [schedTime, setSchedTime] = useState("09:00 - 11:00");
  const [schedCode, setSchedCode] = useState("254171");
  const [schedTitle, setSchedTitle] = useState("");
  const [schedRoom, setSchedRoom] = useState("");
  const [schedTag, setSchedTag] = useState<ScheduleItem["tag"]>("Coding");

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskCourse, setNewTaskCourse] = useState("254171");
  const [newTaskDueDate, setNewTaskDueDate] = useState<string>(() => addDaysToDateKey(getBangkokDateParts(new Date()).dateKey, 1));
  const [newTaskDueTime, setNewTaskDueTime] = useState<string>("23:59");
  const [taskFilter, setTaskFilter] = useState<"all" | "urgent" | "active" | "completed">("all");
  const [sortByDue, setSortByDue] = useState<boolean>(true);
  const [taskCourseFilter, setTaskCourseFilter] = useState<string>("ALL");
  const [selectedDay, setSelectedDay] = useState<"ALL" | ScheduleItem["day"]>("ALL");
  const [dailyGoal, setDailyGoal] = useState("เก็บงานสำคัญและโฟกัสให้ครบตามเป้าวันนี้");
  const [quickNote, setQuickNote] = useState(
    "- โฟกัสวิชาสายโค้ดและโครงสร้างข้อมูล\n- สรุปหัวข้อสำคัญก่อนสอบ\n- บันทึกความคืบหน้าของ PakinDevX ทุกวัน"
  );
  const [copiedNote, setCopiedNote] = useState(false);

  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [focusMinutesToday, setFocusMinutesToday] = useState<number>(45);
  const [focusSessions, setFocusSessions] = useState<FocusSessionRecord[]>([]);
  const [activityMap, setActivityMap] = useState<ActivityDayMap>({});
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [weeklyMetric, setWeeklyMetric] = useState<"focus" | "tasks" | "classes">("focus");
  const [hoveredHeatDay, setHoveredHeatDay] = useState<{ dateKey: string; count: number } | null>(null);

  const recordActivity = (dateKey: string, weight = 1) => {
    setActivityMap((prev) => ({
      ...prev,
      [dateKey]: (prev[dateKey] || 0) + weight,
    }));
  };

  const stopAmbientAudio = () => {
    if (chordIntervalRef.current) {
      clearInterval(chordIntervalRef.current);
      chordIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      masterGainRef.current = null;
    }
  };

  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(musicVolume * 0.28, audioCtxRef.current.currentTime, 0.08);
    }
  }, [musicVolume]);

  useEffect(() => {
    stopAmbientAudio();
    if (!isPlayingMusic || musicMode !== "ambient") return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = musicVolume * 0.28;
    masterGain.connect(ctx.destination);

    audioCtxRef.current = ctx;
    masterGainRef.current = masterGain;

    const currentTrack = AMBIENT_TRACKS[trackIndex];

    if (currentTrack.id === "rain") {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= 2.4;
      }
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;

      whiteNoise.connect(filter);
      filter.connect(masterGain);
      whiteNoise.start();
    } else {
      const progressions =
        currentTrack.id === "lofi"
          ? [
              [261.63, 329.63, 392.0, 493.88],
              [220.0, 261.63, 329.63, 392.0],
              [174.61, 220.0, 261.63, 329.63],
              [196.0, 246.94, 293.66, 349.23],
            ]
          : [
              [146.83, 220.0, 261.63, 329.63],
              [130.81, 196.0, 246.94, 293.66],
              [110.0, 164.81, 196.0, 246.94],
              [164.81, 246.94, 293.66, 392.0],
            ];

      let step = 0;
      const playChord = () => {
        if (!audioCtxRef.current || !masterGainRef.current) return;
        const nowTime = audioCtxRef.current.currentTime;
        const freqs = progressions[step % progressions.length];
        step += 1;

        freqs.forEach((freq) => {
          if (!audioCtxRef.current || !masterGainRef.current) return;
          const osc = audioCtxRef.current.createOscillator();
          const noteGain = audioCtxRef.current.createGain();
          const filter = audioCtxRef.current.createBiquadFilter();

          osc.type = currentTrack.id === "lofi" ? "triangle" : "sine";
          osc.frequency.setValueAtTime(freq, nowTime);

          filter.type = "lowpass";
          filter.frequency.setValueAtTime(currentTrack.id === "lofi" ? 680 : 880, nowTime);

          noteGain.gain.setValueAtTime(0.0001, nowTime);
          noteGain.gain.exponentialRampToValueAtTime(0.22, nowTime + 0.6);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, nowTime + 3.4);

          osc.connect(filter);
          filter.connect(noteGain);
          noteGain.connect(masterGainRef.current);

          osc.start(nowTime);
          osc.stop(nowTime + 3.5);
        });
      };

      playChord();
      chordIntervalRef.current = setInterval(playChord, 3400);
    }

    return () => stopAmbientAudio();
  }, [isPlayingMusic, trackIndex, musicMode]);

  const courseOptions = useMemo<CourseOption[]>(() => {
    const map = new Map<string, string>();
    courses.forEach((c) => {
      const code = c.code.trim().toUpperCase();
      if (code && !map.has(code)) {
        const abbr = getSubjectAbbr(c.name);
        map.set(code, abbr ? `${code} (${abbr})` : code);
      }
    });
    schedule.forEach((s) => {
      const code = s.code.trim().toUpperCase();
      if (code && !map.has(code)) {
        const abbr = getSubjectAbbr(s.title);
        map.set(code, abbr ? `${code} (${abbr})` : code);
      }
    });
    return Array.from(map.entries()).map(([code, shortLabel]) => ({ code, shortLabel }));
  }, [courses, schedule]);

  const codeLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    courseOptions.forEach((opt) => {
      map[opt.code] = opt.shortLabel;
    });
    return map;
  }, [courseOptions]);

  const semesterCourses = useMemo(
    () => courses.filter((c) => (c.semester || "1/2569") === selectedSemester),
    [courses, selectedSemester]
  );

  useEffect(() => {
    setNow(new Date());
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 240);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (courseOptions.length === 0) {
      setNewTaskCourse("");
      return;
    }
    const exists = courseOptions.some((o) => o.code.toUpperCase() === newTaskCourse.toUpperCase());
    if (!exists) {
      setNewTaskCourse(courseOptions[courseOptions.length - 1].code);
    }
  }, [courseOptions, newTaskCourse]);

  useEffect(() => {
    if (taskCourseFilter !== "ALL" && !courseOptions.some((o) => o.code === taskCourseFilter)) {
      setTaskCourseFilter("ALL");
    }
  }, [courseOptions, taskCourseFilter]);

  useEffect(() => {
    if (semesterCourses.length > 0 && !semesterCourses.some((c) => c.id === selectedCalcCourseId)) {
      setSelectedCalcCourseId(semesterCourses[0].id);
    }
  }, [semesterCourses, selectedCalcCourseId]);

  useEffect(() => {
    if (courseOptions.length > 0 && !courseOptions.some((o) => o.code === studyHubCourse)) {
      setStudyHubCourse(courseOptions[0].code);
    }
  }, [courseOptions, studyHubCourse]);

  useEffect(() => {
    setWhatIfGrades((prev) => {
      const next: Record<string, string> = {};
      courses.forEach((c) => {
        if (isNonGpaGrade(c.grade)) return;
        const chosen = prev[c.id];
        if (chosen && WHATIF_GRADE_OPTIONS.includes(chosen as (typeof WHATIF_GRADE_OPTIONS)[number])) {
          next[c.id] = chosen;
        } else if (WHATIF_GRADE_OPTIONS.includes(c.grade as (typeof WHATIF_GRADE_OPTIONS)[number])) {
          next[c.id] = c.grade;
        } else {
          next[c.id] = "A";
        }
      });
      return next;
    });
  }, [courses]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("pakindevx_v2_theme");
      const savedSemesters = localStorage.getItem("pakindevx_v3_semesters");
      const savedSelectedSem = localStorage.getItem("pakindevx_v3_selected_sem");
      const savedCourses = localStorage.getItem("pakindevx_v2_courses");
      const savedSchedule = localStorage.getItem("pakindevx_v2_schedule");
      const savedTasks = localStorage.getItem("pakindevx_v2_tasks");
      const savedFocus = localStorage.getItem("pakindevx_v2_focus");
      const savedNote = localStorage.getItem("pakindevx_v2_note");
      const savedGoal = localStorage.getItem("pakindevx_v2_goal");
      const savedYt = localStorage.getItem("pakindevx_v2_yt");
      const savedSessions = localStorage.getItem("pakindevx_v2_focus_sessions");
      const savedActivity = localStorage.getItem("pakindevx_v2_activity_map");

      const savedWhatIf = localStorage.getItem("pakindevx_whatif_grades_v1");
      const savedTargetGpa = localStorage.getItem("pakindevx_whatif_target_v1");
      const savedScoreMap = localStorage.getItem("pakindevx_course_scores_v1");
      const savedCutoffs = localStorage.getItem("pakindevx_grade_cutoffs_v1");

      const savedExams = localStorage.getItem("pakindevx_v3_exams");
      const savedCourseNotes = localStorage.getItem("pakindevx_v3_course_notes");
      const savedSnippets = localStorage.getItem("pakindevx_v3_snippets");
      const savedFlashcards = localStorage.getItem("pakindevx_v3_flashcards");

      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      if (savedSemesters) setSemesters(JSON.parse(savedSemesters));
      if (savedSelectedSem) setSelectedSemester(savedSelectedSem);

      const bkkToday = getBangkokDateParts(new Date()).dateKey;

      if (savedCourses) {
        const parsedCourses: Course[] = JSON.parse(savedCourses);
        setCourses(parsedCourses.map((c) => ({ ...c, semester: c.semester || "1/2569" })));
      }
      if (savedSchedule) setSchedule(JSON.parse(savedSchedule));
      if (savedTasks) {
        const parsed: Task[] = JSON.parse(savedTasks);
        setTasks(
          parsed.map((t) => ({
            ...t,
            dueDate: t.dueDate ?? addDaysToDateKey(bkkToday, 1),
            dueTime: t.dueTime ?? "23:59",
          }))
        );
      }
      const initialFocusMins = savedFocus !== null ? Number(savedFocus) : 45;
      setFocusMinutesToday(initialFocusMins);

      if (savedNote !== null) setQuickNote(savedNote);
      if (savedGoal !== null) setDailyGoal(savedGoal);
      if (savedYt !== null) setYtInput(savedYt);

      if (savedWhatIf) setWhatIfGrades(JSON.parse(savedWhatIf));
      if (savedTargetGpa !== null) setTargetGpaInput(savedTargetGpa);
      if (savedScoreMap) setCourseScoresMap(JSON.parse(savedScoreMap));
      if (savedCutoffs) setCutoffs({ ...DEFAULT_CUTOFFS, ...JSON.parse(savedCutoffs) });

      if (savedExams) setExams(JSON.parse(savedExams));
      if (savedCourseNotes) setCourseNotesMap(JSON.parse(savedCourseNotes));
      if (savedSnippets) setSnippets(JSON.parse(savedSnippets));
      if (savedFlashcards) setFlashcards(JSON.parse(savedFlashcards));

      let parsedSessions: FocusSessionRecord[] = [];
      if (savedSessions) {
        parsedSessions = JSON.parse(savedSessions);
        setFocusSessions(parsedSessions);
      } else if (initialFocusMins > 0) {
        parsedSessions = [
          {
            id: "seed_session_1",
            minutes: initialFocusMins,
            completedAt: new Date().toISOString(),
            dateKey: bkkToday,
          },
        ];
        setFocusSessions(parsedSessions);
      }

      if (savedActivity) {
        setActivityMap(JSON.parse(savedActivity));
      } else {
        setActivityMap({ [bkkToday]: initialFocusMins > 0 ? 2 : 1 });
      }
    } catch {
      // ignore malformed storage values
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_theme", theme);
  }, [theme, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_semesters", JSON.stringify(semesters));
  }, [semesters, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_selected_sem", selectedSemester);
  }, [selectedSemester, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_courses", JSON.stringify(courses));
  }, [courses, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_schedule", JSON.stringify(schedule));
  }, [schedule, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_tasks", JSON.stringify(tasks));
  }, [tasks, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_focus", String(focusMinutesToday));
  }, [focusMinutesToday, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_note", quickNote);
  }, [quickNote, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_goal", dailyGoal);
  }, [dailyGoal, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_yt", ytInput);
  }, [ytInput, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_focus_sessions", JSON.stringify(focusSessions));
  }, [focusSessions, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v2_activity_map", JSON.stringify(activityMap));
  }, [activityMap, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_whatif_grades_v1", JSON.stringify(whatIfGrades));
  }, [whatIfGrades, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_whatif_target_v1", targetGpaInput);
  }, [targetGpaInput, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_course_scores_v1", JSON.stringify(courseScoresMap));
  }, [courseScoresMap, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_grade_cutoffs_v1", JSON.stringify(cutoffs));
  }, [cutoffs, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_exams", JSON.stringify(exams));
  }, [exams, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_course_notes", JSON.stringify(courseNotesMap));
  }, [courseNotesMap, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_snippets", JSON.stringify(snippets));
  }, [snippets, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem("pakindevx_v3_flashcards", JSON.stringify(flashcards));
  }, [flashcards, isLoaded]);

  useEffect(() => {
    if (!isRunning) return;
    completionLockRef.current = false;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!completionLockRef.current) {
            completionLockRef.current = true;
            const completedIso = new Date().toISOString();
            const bkkKey = getBangkokDateParts(new Date()).dateKey;
            setFocusMinutesToday((m) => m + selectedMinutes);
            setFocusSessions((sessions) => [
              ...sessions,
              {
                id: `fs_${Date.now()}`,
                minutes: selectedMinutes,
                completedAt: completedIso,
                dateKey: bkkKey,
              },
            ]);
            recordActivity(bkkKey, 2);
          }
          setIsRunning(false);
          return selectedMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isRunning, selectedMinutes]);

  const showNotice = (msg: string) => {
    setSyncMessage(msg);
    setTimeout(() => setSyncMessage(""), 2800);
  };

  const handleSwitchTab = (tab: "overview" | "schedule" | "grades" | "studyhub", smoothScroll = false) => {
    setActiveTab(tab);
    if (smoothScroll && contentAnchorRef.current) {
      contentAnchorRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToTopSmooth = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleExportBackup = () => {
    const payload = {
      owner: "PakinDevX",
      exportedAt: new Date().toISOString(),
      semesters,
      selectedSemester,
      courses,
      schedule,
      tasks,
      exams,
      courseNotesMap,
      snippets,
      flashcards,
      focusMinutesToday,
      focusSessions,
      activityMap,
      quickNote,
      dailyGoal,
      theme,
      whatIfGrades,
      targetGpaInput,
      courseScoresMap,
      cutoffs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pakindevx-backup-${getBangkokDateParts(new Date()).dateKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice("ดาวน์โหลดไฟล์สำรองข้อมูลแล้ว");
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(String(event.target?.result || "{}"));
        if (Array.isArray(data.semesters)) setSemesters(data.semesters);
        if (typeof data.selectedSemester === "string") setSelectedSemester(data.selectedSemester);
        if (Array.isArray(data.courses)) setCourses(data.courses);
        if (Array.isArray(data.schedule)) setSchedule(data.schedule);
        if (Array.isArray(data.tasks)) setTasks(data.tasks);
        if (Array.isArray(data.exams)) setExams(data.exams);
        if (data.courseNotesMap && typeof data.courseNotesMap === "object") setCourseNotesMap(data.courseNotesMap);
        if (Array.isArray(data.snippets)) setSnippets(data.snippets);
        if (Array.isArray(data.flashcards)) setFlashcards(data.flashcards);
        if (typeof data.focusMinutesToday === "number") setFocusMinutesToday(data.focusMinutesToday);
        if (Array.isArray(data.focusSessions)) setFocusSessions(data.focusSessions);
        if (data.activityMap && typeof data.activityMap === "object") setActivityMap(data.activityMap);
        if (typeof data.quickNote === "string") setQuickNote(data.quickNote);
        if (typeof data.dailyGoal === "string") setDailyGoal(data.dailyGoal);
        if (data.theme === "dark" || data.theme === "light") setTheme(data.theme);
        if (data.whatIfGrades && typeof data.whatIfGrades === "object") setWhatIfGrades(data.whatIfGrades);
        if (typeof data.targetGpaInput === "string") setTargetGpaInput(data.targetGpaInput);
        if (data.courseScoresMap && typeof data.courseScoresMap === "object") setCourseScoresMap(data.courseScoresMap);
        if (data.cutoffs && typeof data.cutoffs === "object") setCutoffs({ ...DEFAULT_CUTOFFS, ...data.cutoffs });
        showNotice("นำเข้าข้อมูลสำเร็จ");
      } catch {
        showNotice("ไฟล์ไม่ถูกต้อง");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const changeTimerPreset = (mins: number) => {
    completionLockRef.current = false;
    setIsRunning(false);
    setSelectedMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  // Multi-Semester Handlers
  const handleAddSemester = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSemesterName.trim();
    if (!clean) return;
    if (!semesters.includes(clean)) {
      setSemesters((prev) => [...prev, clean]);
    }
    setSelectedSemester(clean);
    setNewSemesterName("");
    showNotice(`เพิ่มและสลับไปภาคการศึกษา ${clean} แล้ว`);
  };

  const resetCourseForm = () => {
    setEditingCourseId(null);
    setNewCourseCode("");
    setNewCourseName("");
    setNewCourseCredits(3);
    setNewCourseGrade("A");
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseCode.trim() || !newCourseName.trim()) return;
    const cleanCode = newCourseCode.trim().toUpperCase();
    const cleanName = newCourseName.trim();

    if (editingCourseId) {
      const oldCourse = courses.find((c) => c.id === editingCourseId);
      const oldCode = oldCourse?.code.toUpperCase();

      setCourses((prev) =>
        prev.map((c) =>
          c.id === editingCourseId
            ? { ...c, code: cleanCode, name: cleanName, credits: newCourseCredits || 3, grade: newCourseGrade }
            : c
        )
      );

      if (oldCode) {
        setSchedule((prev) =>
          prev.map((s) => (s.code.toUpperCase() === oldCode ? { ...s, code: cleanCode, title: cleanName } : s))
        );
        setTasks((prev) =>
          prev.map((t) => (t.course.toUpperCase() === oldCode ? { ...t, course: cleanCode } : t))
        );
      }
      setNewTaskCourse(cleanCode);
      showNotice(`อัปเดต ${cleanCode} (${selectedSemester}) แล้ว`);
    } else {
      const newCourseItem: Course = {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        semester: selectedSemester,
        code: cleanCode,
        name: cleanName,
        credits: newCourseCredits || 3,
        grade: newCourseGrade,
      };
      setCourses((prev) => [...prev, newCourseItem]);

      setSchedule((prev) => {
        const alreadyExists = prev.some((s) => s.code.toUpperCase() === cleanCode);
        if (alreadyExists) {
          return prev.map((s) => (s.code.toUpperCase() === cleanCode ? { ...s, title: cleanName } : s));
        }
        return [
          ...prev,
          {
            id: "s_" + Date.now().toString(),
            day: "Mon",
            time: "09:00 - 11:00",
            code: cleanCode,
            title: cleanName,
            room: "TBD",
            tag: "Core",
          },
        ];
      });

      setNewTaskCourse(cleanCode);
      showNotice(`เพิ่ม ${cleanCode} ลงเทอม ${selectedSemester} และซิงก์ตารางแล้ว`);
    }

    resetCourseForm();
  };

  const startEditCourse = (course: Course) => {
    setEditingCourseId(course.id);
    setNewCourseCode(course.code);
    setNewCourseName(course.name);
    setNewCourseCredits(course.credits);
    setNewCourseGrade(course.grade);
  };

  const handleUpdateGrade = (id: string, grade: string) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, grade } : c)));
  };

  const handleDeleteCourse = (id: string) => {
    const target = courses.find((c) => c.id === id);
    const nextCourses = courses.filter((c) => c.id !== id);
    setCourses(nextCourses);
    if (target) {
      const targetCode = target.code.toUpperCase();
      const stillInOtherSem = nextCourses.some((c) => c.code.toUpperCase() === targetCode);
      if (!stillInOtherSem) {
        setSchedule((prev) => prev.filter((s) => s.code.toUpperCase() !== targetCode));
        setTasks((prev) => prev.filter((t) => t.course.toUpperCase() !== targetCode));
      }
      showNotice(`ลบวิชา ${targetCode} ออกจากเทอม ${target.semester || selectedSemester} แล้ว`);
    }
    if (editingCourseId === id) resetCourseForm();
  };

  const resetScheduleForm = () => {
    setEditingScheduleId(null);
    setSchedDay("Mon");
    setSchedTime("09:00 - 11:00");
    setSchedCode(courseOptions[0]?.code || "");
    setSchedTitle("");
    setSchedRoom("");
    setSchedTag("Coding");
  };

  const handleSelectCourseForSchedule = (code: string) => {
    const upper = code.toUpperCase();
    setSchedCode(upper);
    const found = courses.find((c) => c.code.toUpperCase() === upper);
    if (found) setSchedTitle(found.name);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = schedCode.trim().toUpperCase();
    const matched = courses.find((c) => c.code.toUpperCase() === cleanCode);
    const finalTitle = schedTitle.trim() || matched?.name || "";
    if (!cleanCode || !finalTitle || !schedTime.trim()) return;

    if (editingScheduleId) {
      const oldItem = schedule.find((s) => s.id === editingScheduleId);
      const oldCode = oldItem?.code.toUpperCase();

      setSchedule((prev) =>
        prev.map((item) =>
          item.id === editingScheduleId
            ? {
                ...item,
                day: schedDay,
                time: schedTime.trim(),
                code: cleanCode,
                title: finalTitle,
                room: schedRoom.trim() || "TBD",
                tag: schedTag,
              }
            : item
        )
      );

      if (oldCode && oldCode !== cleanCode) {
        setTasks((prev) => prev.map((t) => (t.course.toUpperCase() === oldCode ? { ...t, course: cleanCode } : t)));
      }
      setCourses((prev) => {
        const exists = prev.some((c) => c.code.toUpperCase() === cleanCode);
        if (exists) {
          return prev.map((c) => (c.code.toUpperCase() === cleanCode ? { ...c, name: finalTitle } : c));
        }
        return [
          ...prev,
          { id: "c_" + Date.now().toString(), semester: selectedSemester, code: cleanCode, name: finalTitle, credits: 3, grade: "A" },
        ];
      });

      setNewTaskCourse(cleanCode);
      showNotice(`อัปเดต ${cleanCode} ในตาราง รายวิชา และงานแล้ว`);
    } else {
      setSchedule((prev) => [
        ...prev,
        {
          id: "s_" + Date.now().toString(),
          day: schedDay,
          time: schedTime.trim(),
          code: cleanCode,
          title: finalTitle,
          room: schedRoom.trim() || "TBD",
          tag: schedTag,
        },
      ]);

      setCourses((prev) => {
        const exists = prev.some((c) => c.code.toUpperCase() === cleanCode);
        if (exists) return prev;
        return [
          ...prev,
          { id: "c_" + Date.now().toString(), semester: selectedSemester, code: cleanCode, name: finalTitle, credits: 3, grade: "A" },
        ];
      });

      setNewTaskCourse(cleanCode);
      showNotice(`เพิ่ม ${cleanCode} ลงตาราง รายวิชา และ Dropdown งานแล้ว`);
    }

    resetScheduleForm();
  };

  const startEditSchedule = (item: ScheduleItem) => {
    setEditingScheduleId(item.id);
    setSchedDay(item.day);
    setSchedTime(item.time);
    setSchedCode(item.code);
    setSchedTitle(item.title);
    setSchedRoom(item.room);
    setSchedTag(item.tag);
  };

  const handleDeleteSchedule = (id: string) => {
    const target = schedule.find((item) => item.id === id);
    const nextSchedule = schedule.filter((item) => item.id !== id);
    setSchedule(nextSchedule);
    if (editingScheduleId === id) resetScheduleForm();

    if (target) {
      const targetCode = target.code.toUpperCase();
      const stillInSchedule = nextSchedule.some((s) => s.code.toUpperCase() === targetCode);
      if (!stillInSchedule) {
        setTasks((prev) => prev.filter((t) => t.course.toUpperCase() !== targetCode));
        setCourses((prev) => prev.filter((c) => c.code.toUpperCase() !== targetCode));
        showNotice(`ลบวิชา ${targetCode} ออกจากตาราง งาน และรายวิชาแล้ว`);
      } else {
        showNotice(`ลบคาบเรียน ${targetCode} (ยังมีคาบอื่นของวิชานี้อยู่)`);
      }
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const bkkKey = getBangkokDateParts(new Date()).dateKey;
    const chosenCourse = (newTaskCourse || courseOptions[0]?.code || "GEN").toUpperCase();

    const newItem: Task = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: newTaskTitle.trim(),
      course: chosenCourse,
      dueDate: newTaskDueDate || addDaysToDateKey(bkkKey, 1),
      dueTime: newTaskDueTime || "23:59",
      completed: false,
    };

    setTasks((prev) => [...prev, newItem]);
    recordActivity(bkkKey, 1);

    setTaskFilter("all");
    if (taskCourseFilter !== "ALL" && taskCourseFilter.toUpperCase() !== chosenCourse) {
      setTaskCourseFilter("ALL");
    }

    setNewTaskTitle("");
    showNotice("เพิ่มงานใหม่เรียบร้อยแล้ว");
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTaskTitle(task.title);
    setEditTaskCourse(task.course);
    setEditTaskDueDate(task.dueDate || "");
    setEditTaskDueTime(task.dueTime || "23:59");
  };

  const handleSaveTaskEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTaskId || !editTaskTitle.trim()) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === editingTaskId
          ? {
              ...t,
              title: editTaskTitle.trim(),
              course: editTaskCourse || t.course,
              dueDate: editTaskDueDate,
              dueTime: editTaskDueTime,
            }
          : t
      )
    );
    setEditingTaskId(null);
    showNotice("บันทึกการแก้ไขงานแล้ว");
  };

  const updateTaskDueDate = (id: string, dueDate: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, dueDate } : t)));
  };

  const toggleTask = (id: string) => {
    const bkkKey = getBangkokDateParts(new Date()).dateKey;
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.completed;
        if (nextCompleted) {
          recordActivity(bkkKey, 2);
        }
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
        };
      })
    );
  };

  const deleteTask = (id: string) => {
    if (editingTaskId === id) setEditingTaskId(null);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // Exam Countdown & Topic Checklist Handlers
  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = examCourseCode.trim().toUpperCase();
    if (!cleanCode || !examDate) return;
    const found = courses.find((c) => c.code.toUpperCase() === cleanCode);
    const newExam: ExamItem = {
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      courseCode: cleanCode,
      courseName: found?.name || cleanCode,
      examType,
      date: examDate,
      time: examTime.trim() || "09:00 - 12:00",
      room: examRoom.trim() || "TBD",
      topics: [],
    };
    setExams((prev) => [...prev, newExam].sort((a, b) => a.date.localeCompare(b.date)));
    setExamRoom("");
    showNotice(`เพิ่มตารางสอบ ${cleanCode} (${examType}) แล้ว`);
  };

  const handleDeleteExam = (examId: string) => {
    setExams((prev) => prev.filter((ex) => ex.id !== examId));
  };

  const handleAddExamTopic = (examId: string) => {
    const text = (newTopicDrafts[examId] || "").trim();
    if (!text) return;
    setExams((prev) =>
      prev.map((ex) =>
        ex.id === examId
          ? {
              ...ex,
              topics: [...ex.topics, { id: `tp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, title: text, done: false }],
            }
          : ex
      )
    );
    setNewTopicDrafts((prev) => ({ ...prev, [examId]: "" }));
  };

  const handleToggleExamTopic = (examId: string, topicId: string) => {
    const bkkKey = getBangkokDateParts(new Date()).dateKey;
    setExams((prev) =>
      prev.map((ex) => {
        if (ex.id !== examId) return ex;
        return {
          ...ex,
          topics: ex.topics.map((tp) => {
            if (tp.id !== topicId) return tp;
            if (!tp.done) recordActivity(bkkKey, 1);
            return { ...tp, done: !tp.done };
          }),
        };
      })
    );
  };

  const handleDeleteExamTopic = (examId: string, topicId: string) => {
    setExams((prev) =>
      prev.map((ex) => (ex.id === examId ? { ...ex, topics: ex.topics.filter((tp) => tp.id !== topicId) } : ex))
    );
  };

  // Per-Course Code Snippet Handlers
  const handleAddSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!snipTitle.trim() || !snipCode.trim()) return;
    const item: CodeSnippetItem = {
      id: `snip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      courseCode: studyHubCourse,
      title: snipTitle.trim(),
      language: snipLang.trim() || "Code",
      code: snipCode,
    };
    setSnippets((prev) => [item, ...prev]);
    setSnipTitle("");
    setSnipCode("");
    showNotice(`บันทึก Code Snippet ในวิชา ${studyHubCourse} แล้ว`);
  };

  const handleCopySnippet = async (id: string, codeText: string) => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedSnippetId(id);
      setTimeout(() => setCopiedSnippetId(null), 1800);
    } catch {
      setCopiedSnippetId(null);
    }
  };

  const handleDeleteSnippet = (id: string) => {
    setSnippets((prev) => prev.filter((s) => s.id !== id));
  };

  // Flashcards / Active Recall Handlers
  const courseFlashcards = useMemo(() => {
    return flashcards.filter((fc) => {
      if (fc.courseCode !== studyHubCourse) return false;
      if (fcFilterMode === "unmastered" && fc.mastered) return false;
      return true;
    });
  }, [flashcards, studyHubCourse, fcFilterMode]);

  useEffect(() => {
    setFcIndex(0);
    setFcFlipped(false);
  }, [studyHubCourse, fcFilterMode]);

  const handleAddFlashcard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fcQuestion.trim() || !fcAnswer.trim()) return;
    const card: FlashcardItem = {
      id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      courseCode: studyHubCourse,
      question: fcQuestion.trim(),
      answer: fcAnswer.trim(),
      mastered: false,
    };
    setFlashcards((prev) => [...prev, card]);
    setFcQuestion("");
    setFcAnswer("");
    showNotice(`เพิ่ม Flashcard ในวิชา ${studyHubCourse} แล้ว`);
  };

  const handleMarkFlashcard = (id: string, mastered: boolean) => {
    const bkkKey = getBangkokDateParts(new Date()).dateKey;
    setFlashcards((prev) => prev.map((c) => (c.id === id ? { ...c, mastered } : c)));
    if (mastered) recordActivity(bkkKey, 1);
    setFcFlipped(false);
    setFcIndex((idx) => (courseFlashcards.length > 0 ? (idx + 1) % courseFlashcards.length : 0));
  };

  const handleDeleteFlashcard = (id: string) => {
    setFlashcards((prev) => prev.filter((c) => c.id !== id));
    setFcIndex(0);
    setFcFlipped(false);
  };

  const handleCopyNote = async () => {
    try {
      await navigator.clipboard.writeText(quickNote);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 1800);
    } catch {
      setCopiedNote(false);
    }
  };

  const handleQuickAddAssignment = () => {
    setActiveTab("overview");
    setTimeout(() => {
      taskInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      taskInputRef.current?.focus();
    }, 120);
  };

  const handleQuickStartFocus = () => {
    setActiveTab("overview");
    setIsRunning(true);
    showNotice(`เริ่ม Focus Session (${selectedMinutes} นาที) แล้ว`);
  };

  const handleQuickAddNote = () => {
    setActiveTab("overview");
    setTimeout(() => {
      const bkkTime = now
        ? now.toLocaleTimeString("th-TH", { timeZone: BKK_TIMEZONE, hour: "2-digit", minute: "2-digit" })
        : "";
      setQuickNote((prev) => `${prev.trimEnd()}\n- [${bkkTime || "Note"}] `);
      noteTextareaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      noteTextareaRef.current?.focus();
    }, 120);
  };

  // Cumulative GPAX + Current Semester What-if GPA Summary
  const whatIfSummary = useMemo(() => {
    let otherSemPoints = 0;
    let otherSemCredits = 0;
    courses.forEach((c) => {
      if ((c.semester || "1/2569") === selectedSemester) return;
      if (isNonGpaGrade(c.grade)) return;
      const pt = GRADE_POINTS[c.grade];
      if (pt === null || pt === undefined) return;
      otherSemPoints += pt * c.credits;
      otherSemCredits += c.credits;
    });

    let termActualPoints = 0;
    let termActualCredits = 0;
    let termSimPoints = 0;
    let termSimCredits = 0;

    semesterCourses.forEach((c) => {
      if (isNonGpaGrade(c.grade)) return;
      const actualPt = GRADE_POINTS[c.grade];
      if (actualPt === null || actualPt === undefined) return;

      termActualPoints += actualPt * c.credits;
      termActualCredits += c.credits;

      const simGrade = whatIfGrades[c.id] || c.grade;
      const simPt = GRADE_POINTS[simGrade];
      if (simPt !== null && simPt !== undefined) {
        termSimPoints += simPt * c.credits;
        termSimCredits += c.credits;
      }
    });

    const termCurrentGpa = termActualCredits > 0 ? termActualPoints / termActualCredits : 0;
    const termProjectedGpa = termSimCredits > 0 ? termSimPoints / termSimCredits : 0;

    const totalActualCredits = otherSemCredits + termActualCredits;
    const totalSimCredits = otherSemCredits + termSimCredits;

    const currentGpax = totalActualCredits > 0 ? (otherSemPoints + termActualPoints) / totalActualCredits : 0;
    const projectedGpax = totalSimCredits > 0 ? (otherSemPoints + termSimPoints) / totalSimCredits : 0;
    const diffGpax = projectedGpax - currentGpax;

    const targetNum = parseFloat(targetGpaInput);
    let targetMessage = "กรอก GPAX เป้าหมาย (0.00 - 4.00)";
    let targetImpossible = false;

    if (!Number.isNaN(targetNum)) {
      if (targetNum > 4.0) {
        targetImpossible = true;
        targetMessage = "เป็นไปไม่ได้ (GPAX สูงสุดได้ไม่เกิน 4.00)";
      } else if (targetNum < 0) {
        targetImpossible = true;
        targetMessage = "เป็นไปไม่ได้ (GPAX ต้องไม่ต่ำกว่า 0.00)";
      } else if (termSimCredits <= 0) {
        targetImpossible = true;
        targetMessage = "เทอมนี้ไม่มีหน่วยกิตที่คำนวณ GPA ได้";
      } else {
        const neededTermAvg = (targetNum * totalSimCredits - otherSemPoints) / termSimCredits;
        if (neededTermAvg > 4.0) {
          targetImpossible = true;
          targetMessage = `เป็นไปไม่ได้ (เทอม ${selectedSemester} ต้องได้เฉลี่ย ${neededTermAvg.toFixed(2)} ซึ่งเกิน 4.00)`;
        } else if (neededTermAvg <= 0) {
          targetMessage = `บรรลุเป้าหมายแล้ว (เทอม ${selectedSemester} ต้องการขั้นต่ำ 0.00)`;
        } else {
          targetMessage = `เทอม ${selectedSemester} ต้องได้เฉลี่ย ${neededTermAvg.toFixed(2)} (จาก ${termSimCredits} นก.)`;
        }
      }
    }

    return {
      termCurrentGpaStr: termActualCredits > 0 ? termCurrentGpa.toFixed(2) : "0.00",
      termProjectedGpaStr: termSimCredits > 0 ? termProjectedGpa.toFixed(2) : "0.00",
      currentGpaxStr: totalActualCredits > 0 ? currentGpax.toFixed(2) : "0.00",
      projectedGpaxStr: totalSimCredits > 0 ? projectedGpax.toFixed(2) : "0.00",
      diffGpaxStr: `${diffGpax >= 0 ? "+" : ""}${diffGpax.toFixed(2)}`,
      isPositiveDiff: diffGpax >= 0,
      simCredits: termSimCredits,
      targetMessage,
      targetImpossible,
    };
  }, [courses, semesterCourses, selectedSemester, whatIfGrades, targetGpaInput]);

  const handleResetWhatIf = () => {
    const resetMap: Record<string, string> = {};
    courses.forEach((c) => {
      if (isNonGpaGrade(c.grade)) return;
      resetMap[c.id] = WHATIF_GRADE_OPTIONS.includes(c.grade as (typeof WHATIF_GRADE_OPTIONS)[number]) ? c.grade : "A";
    });
    setWhatIfGrades(resetMap);
    showNotice("รีเซ็ตเกรดสมมติกลับเป็นเกรดจริงแล้ว");
  };

  // Course Score & Grade Target Calculator
  const activeCalcCategories = useMemo<ScoreCategory[]>(() => {
    if (!selectedCalcCourseId) return [];
    return courseScoresMap[selectedCalcCourseId] || [];
  }, [courseScoresMap, selectedCalcCourseId]);

  const handleAddScoreCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCalcCourseId || !catName.trim()) return;
    const weightNum = Number(catWeight);
    const maxNum = Number(catMaxScore);
    if (Number.isNaN(weightNum) || weightNum <= 0 || Number.isNaN(maxNum) || maxNum <= 0) return;

    const parsedEarned =
      catEarnedScore.trim() === "" || Number.isNaN(Number(catEarnedScore)) ? null : Number(catEarnedScore);

    const newCat: ScoreCategory = {
      id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: catName.trim(),
      weight: weightNum,
      maxScore: maxNum,
      earnedScore: parsedEarned,
    };

    setCourseScoresMap((prev) => ({
      ...prev,
      [selectedCalcCourseId]: [...(prev[selectedCalcCourseId] || []), newCat],
    }));

    setCatName("");
    setCatEarnedScore("");
    showNotice("เพิ่มหมวดคะแนนเรียบร้อยแล้ว");
  };

  const handleUpdateEarnedScore = (catId: string, rawVal: string) => {
    const nextEarned = rawVal.trim() === "" || Number.isNaN(Number(rawVal)) ? null : Number(rawVal);
    setCourseScoresMap((prev) => ({
      ...prev,
      [selectedCalcCourseId]: (prev[selectedCalcCourseId] || []).map((item) =>
        item.id === catId ? { ...item, earnedScore: nextEarned } : item
      ),
    }));
  };

  const handleDeleteScoreCategory = (catId: string) => {
    setCourseScoresMap((prev) => ({
      ...prev,
      [selectedCalcCourseId]: (prev[selectedCalcCourseId] || []).filter((item) => item.id !== catId),
    }));
  };

  const scoreCalcResult = useMemo(() => {
    const totalWeight = activeCalcCategories.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

    let accumulatedPct = 0;
    let remainingWeight = 0;
    let remainingRawMax = 0;

    activeCalcCategories.forEach((c) => {
      const safeMax = c.maxScore > 0 ? c.maxScore : 1;
      if (c.earnedScore !== null && c.earnedScore !== undefined && !Number.isNaN(c.earnedScore)) {
        const ratio = Math.max(0, Math.min(1, c.earnedScore / safeMax));
        accumulatedPct += ratio * c.weight;
      } else {
        remainingWeight += c.weight;
        remainingRawMax += safeMax;
      }
    });

    const currentProjectedGrade = getGradeFromPercent(accumulatedPct, cutoffs);

    const gradeRows = TARGET_GRADE_ORDER.map((gradeKey) => {
      const thresholdPct = cutoffs[gradeKey];
      const neededPct = thresholdPct - accumulatedPct;

      if (neededPct <= 0) {
        return {
          grade: gradeKey,
          thresholdPct,
          neededPointsText: "ผ่านแล้ว",
          statusType: "passed" as const,
        };
      }

      if (remainingWeight <= 0 || remainingRawMax <= 0) {
        return {
          grade: gradeKey,
          thresholdPct,
          neededPointsText: "เป็นไปไม่ได้",
          statusType: "impossible" as const,
        };
      }

      const requiredRatio = neededPct / remainingWeight;
      const neededRawScore = requiredRatio * remainingRawMax;

      if (requiredRatio > 1 || neededRawScore > remainingRawMax) {
        return {
          grade: gradeKey,
          thresholdPct,
          neededPointsText: "เป็นไปไม่ได้",
          statusType: "impossible" as const,
        };
      }

      return {
        grade: gradeKey,
        thresholdPct,
        neededPointsText: `${neededRawScore.toFixed(1)} / ${remainingRawMax.toFixed(1)} คะแนน`,
        statusType: "achievable" as const,
      };
    });

    return {
      totalWeight,
      isWeight100: Math.abs(totalWeight - 100) < 0.01,
      accumulatedPct: Number(accumulatedPct.toFixed(2)),
      remainingWeight: Number(remainingWeight.toFixed(2)),
      remainingRawMax: Number(remainingRawMax.toFixed(2)),
      currentProjectedGrade,
      gradeRows,
    };
  }, [activeCalcCategories, cutoffs]);

  const handleSendCalculatedGradeToWhatIf = () => {
    if (!selectedCalcCourseId) return;
    const targetCourse = courses.find((c) => c.id === selectedCalcCourseId);
    if (!targetCourse || isNonGpaGrade(targetCourse.grade)) {
      showNotice("วิชานี้เป็น S/U/W ไม่สามารถส่งเข้า What-if GPA ได้");
      return;
    }
    const g = scoreCalcResult.currentProjectedGrade;
    const mapped = WHATIF_GRADE_OPTIONS.includes(g as (typeof WHATIF_GRADE_OPTIONS)[number]) ? g : "F";
    setWhatIfGrades((prev) => ({ ...prev, [selectedCalcCourseId]: mapped }));
    showNotice(`ส่งเกรดสมมติ ${mapped} ของ ${targetCourse.code} ไปที่ What-if GPA แล้ว`);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const currentDateObj = useMemo(() => now || new Date(), [now]);
  const bkkParts = useMemo(() => getBangkokDateParts(currentDateObj), [currentDateObj]);
  const todayKey = bkkParts.dateKey;
  const todayCode: ScheduleItem["day"] = JS_DAY_MAP[bkkParts.utcDay];
  const currentMinutesOfDay = bkkParts.hour * 60 + bkkParts.minute;

  const formattedThaiDate = useMemo(() => {
    return new Intl.DateTimeFormat("th-TH", {
      timeZone: BKK_TIMEZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(currentDateObj);
  }, [currentDateObj]);

  const totalTasksCount = tasks.length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const pendingTasksCount = totalTasksCount - completedCount;
  const productivityPercent = totalTasksCount === 0 ? 0 : Math.round((completedCount / totalTasksCount) * 100);

  const urgentTasksCount = useMemo(
    () =>
      tasks.filter((t) => {
        if (t.completed) return false;
        const meta = getDueMeta(t.dueDate, t.dueTime, t.completed, currentDateObj, todayKey, isDark);
        return meta.urgency <= 2;
      }).length,
    [tasks, currentDateObj, todayKey, isDark]
  );

  const timerProgress = Math.round(((selectedMinutes * 60 - secondsLeft) / (selectedMinutes * 60)) * 100);

  const gradedSummary = semesterCourses.reduce(
    (acc, c) => {
      const pt = GRADE_POINTS[c.grade];
      if (pt !== null && pt !== undefined) {
        acc.points += pt * c.credits;
        acc.ca += c.credits;
      }
      return acc;
    },
    { points: 0, ca: 0 }
  );
  const calculatedGpa = gradedSummary.ca === 0 ? "0.00" : (gradedSummary.points / gradedSummary.ca).toFixed(2);

  const cumulativeSummary = courses.reduce(
    (acc, c) => {
      const pt = GRADE_POINTS[c.grade];
      if (pt !== null && pt !== undefined) {
        acc.points += pt * c.credits;
        acc.ca += c.credits;
      }
      return acc;
    },
    { points: 0, ca: 0 }
  );
  const calculatedGpax =
    cumulativeSummary.ca === 0 ? "0.00" : (cumulativeSummary.points / cumulativeSummary.ca).toFixed(2);

  const todayScheduleItems = useMemo(() => {
    return schedule
      .filter((s) => s.day === todayCode)
      .map((item) => {
        const { startMin, endMin } = parseTimeRangeToMinutes(item.time);
        let status: "Upcoming" | "In Progress" | "Completed" = "Upcoming";
        if (startMin !== null && endMin !== null) {
          if (currentMinutesOfDay >= endMin) {
            status = "Completed";
          } else if (currentMinutesOfDay >= startMin && currentMinutesOfDay < endMin) {
            status = "In Progress";
          } else {
            status = "Upcoming";
          }
        }
        return { ...item, startMin, endMin, status };
      });
  }, [schedule, todayCode, currentMinutesOfDay]);

  const nextUpcomingClass = useMemo(() => {
    return todayScheduleItems.find(
      (item) => item.status === "Upcoming" && item.startMin !== null && item.startMin > currentMinutesOfDay
    );
  }, [todayScheduleItems, currentMinutesOfDay]);

  const countdownToNextClass = useMemo(() => {
    if (!nextUpcomingClass || nextUpcomingClass.startMin === null) return null;
    const diffMins = nextUpcomingClass.startMin - currentMinutesOfDay;
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return hrs > 0 ? `${hrs} ชม. ${mins} นาที` : `${mins} นาที`;
  }, [nextUpcomingClass, currentMinutesOfDay]);

  const todayFocusMinutes = useMemo(() => {
    const sessionMinsToday = focusSessions
      .filter((s) => s.dateKey === todayKey)
      .reduce((acc, s) => acc + s.minutes, 0);
    return Math.max(focusMinutesToday, sessionMinsToday);
  }, [focusSessions, todayKey, focusMinutesToday]);

  const totalFocusMinutes = useMemo(() => {
    const sumFromSessions = focusSessions.reduce((acc, s) => acc + s.minutes, 0);
    return Math.max(todayFocusMinutes, sumFromSessions);
  }, [focusSessions, todayFocusMinutes]);

  const completedSessionsCount = useMemo(() => {
    if (focusSessions.length > 0) return focusSessions.length;
    return todayFocusMinutes > 0 ? Math.max(1, Math.round(todayFocusMinutes / 25)) : 0;
  }, [focusSessions, todayFocusMinutes]);

  const averageFocusMinutes = useMemo(() => {
    if (completedSessionsCount === 0) return 0;
    return Math.round(totalFocusMinutes / completedSessionsCount);
  }, [totalFocusMinutes, completedSessionsCount]);

  const weeklyFocusTotalMinutes = useMemo(() => {
    const startKey = addDaysToDateKey(todayKey, -6);
    return focusSessions
      .filter((s) => s.dateKey >= startKey && s.dateKey <= todayKey)
      .reduce((acc, s) => acc + s.minutes, 0);
  }, [focusSessions, todayKey]);

  const streakStats = useMemo(() => computeStreakMetrics(activityMap, todayKey), [activityMap, todayKey]);

  const heatmapDays = useMemo(() => {
    const totalDays = 84;
    const startKey = addDaysToDateKey(todayKey, -(totalDays - 1));
    const list: { dateKey: string; count: number }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const key = addDaysToDateKey(startKey, i);
      list.push({ dateKey: key, count: activityMap[key] || 0 });
    }
    return list;
  }, [activityMap, todayKey]);

  const weeklyComparison = useMemo(() => {
    const dayOffsetFromMon = (bkkParts.utcDay + 6) % 7;
    const currentWeekMon = addDaysToDateKey(todayKey, -dayOffsetFromMon - weekOffset * 7);
    const prevWeekMon = addDaysToDateKey(currentWeekMon, -7);

    const dayLabels: ScheduleItem["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const currentSeries = dayLabels.map((dLabel, idx) => {
      const dKey = addDaysToDateKey(currentWeekMon, idx);
      const focusMins = focusSessions
        .filter((s) => s.dateKey === dKey)
        .reduce((acc, s) => acc + s.minutes, 0);
      const completedTasks = tasks.filter(
        (t) => t.completed && t.completedAt && getBangkokDateParts(new Date(t.completedAt)).dateKey === dKey
      ).length;
      const classHours = schedule
        .filter((sc) => sc.day === dLabel)
        .reduce((acc, sc) => acc + getScheduleDurationHours(sc.time), 0);

      return { dateKey: dKey, dayLabel: dLabel, focusMins, completedTasks, classHours };
    });

    const prevSeries = dayLabels.map((dLabel, idx) => {
      const dKey = addDaysToDateKey(prevWeekMon, idx);
      const focusMins = focusSessions
        .filter((s) => s.dateKey === dKey)
        .reduce((acc, s) => acc + s.minutes, 0);
      const completedTasks = tasks.filter(
        (t) => t.completed && t.completedAt && getBangkokDateParts(new Date(t.completedAt)).dateKey === dKey
      ).length;
      const classHours = schedule
        .filter((sc) => sc.day === dLabel)
        .reduce((acc, sc) => acc + getScheduleDurationHours(sc.time), 0);

      return { dateKey: dKey, dayLabel: dLabel, focusMins, completedTasks, classHours };
    });

    const getVal = (row: (typeof currentSeries)[number]) =>
      weeklyMetric === "focus" ? row.focusMins : weeklyMetric === "tasks" ? row.completedTasks : row.classHours;

    const currentSum = currentSeries.reduce((s, r) => s + getVal(r), 0);
    const prevSum = prevSeries.reduce((s, r) => s + getVal(r), 0);
    const diffVal = Number((currentSum - prevSum).toFixed(1));
    const maxBarVal = Math.max(
      1,
      ...currentSeries.map((r) => getVal(r)),
      ...prevSeries.map((r) => getVal(r))
    );

    return {
      currentSeries,
      prevSeries,
      currentSum: Number(currentSum.toFixed(1)),
      prevSum: Number(prevSum.toFixed(1)),
      diffVal,
      maxBarVal,
      rangeLabel: `${currentWeekMon} → ${addDaysToDateKey(currentWeekMon, 6)}`,
    };
  }, [bkkParts.utcDay, todayKey, weekOffset, focusSessions, tasks, schedule, weeklyMetric]);

  const upcomingTasks = useMemo(() => {
    const list = tasks.filter((t) => {
      if (taskCourseFilter !== "ALL" && t.course !== taskCourseFilter) return false;
      if (taskFilter === "completed") return t.completed;
      if (taskFilter === "active") return !t.completed;
      if (taskFilter === "urgent") {
        if (t.completed) return false;
        const m = getDueMeta(t.dueDate, t.dueTime, t.completed, currentDateObj, todayKey, isDark);
        return m.urgency <= 2;
      }
      return true;
    });

    if (!sortByDue) return list;
    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const ma = getDueMeta(a.dueDate, a.dueTime, a.completed, currentDateObj, todayKey, isDark);
      const mb = getDueMeta(b.dueDate, b.dueTime, b.completed, currentDateObj, todayKey, isDark);
      if (ma.urgency !== mb.urgency) return ma.urgency - mb.urgency;
      return getTaskDueTimestamp(a.dueDate, a.dueTime) - getTaskDueTimestamp(b.dueDate, b.dueTime);
    });
  }, [tasks, taskCourseFilter, taskFilter, sortByDue, currentDateObj, todayKey, isDark]);

  const nearestExam = useMemo(() => {
    const upcomingExams = exams
      .map((ex) => ({ ...ex, daysLeft: getDaysDiffFromToday(ex.date, todayKey) }))
      .filter((ex) => ex.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return upcomingExams[0] || null;
  }, [exams, todayKey]);

  const smartSuggestions = useMemo(() => {
    const suggestions: { id: string; badge: string; text: string; actionLabel?: string; onAction?: () => void }[] = [];

    if (nearestExam && nearestExam.daysLeft <= 14) {
      const doneTopics = nearestExam.topics.filter((t) => t.done).length;
      suggestions.push({
        id: "sug_exam",
        badge: "EXAM",
        text: `สอบ ${nearestExam.examType} วิชา ${nearestExam.courseCode} ในอีก ${nearestExam.daysLeft} วัน (ทบทวนหัวข้อแล้ว ${doneTopics}/${nearestExam.topics.length})`,
        actionLabel: "เช็กหัวข้อสอบ",
        onAction: () => handleSwitchTab("schedule", true),
      });
    }

    const overdueOrToday = tasks.filter((t) => {
      if (t.completed) return false;
      const m = getDueMeta(t.dueDate, t.dueTime, t.completed, currentDateObj, todayKey, isDark);
      return m.status === "overdue" || m.status === "due_today";
    });
    if (overdueOrToday.length > 0) {
      suggestions.push({
        id: "sug_urgent_tasks",
        badge: "URGENT",
        text: `มีงานที่เลยกำหนดหรือครบกำหนดวันนี้ ${overdueOrToday.length} รายการ — ควรเคลียร์ "${overdueOrToday[0].title}" เป็นลำดับแรก`,
        actionLabel: "ดูงานเร่งด่วน",
        onAction: () => setTaskFilter("urgent"),
      });
    }

    if (nextUpcomingClass && nextUpcomingClass.startMin !== null) {
      const minsLeft = nextUpcomingClass.startMin - currentMinutesOfDay;
      if (minsLeft > 0 && minsLeft <= 90) {
        suggestions.push({
          id: "sug_next_class",
          badge: "CLASS",
          text: `อีก ${minsLeft} นาทีจะถึงคาบ ${nextUpcomingClass.code} (${nextUpcomingClass.title}) ห้อง ${nextUpcomingClass.room}`,
          actionLabel: "เปิดตาราง",
          onAction: () => handleSwitchTab("schedule", true),
        });
      }
    }

    if (todayFocusMinutes === 0 && pendingTasksCount > 0) {
      suggestions.push({
        id: "sug_start_focus",
        badge: "FOCUS",
        text: "วันนี้ยังไม่ได้เริ่ม Focus Session — ลองจับเวลา 25 นาทีเพื่อเริ่มงานค้างแรกของวัน",
        actionLabel: "เริ่ม 25m",
        onAction: handleQuickStartFocus,
      });
    }

    const lowerGradeCourses = semesterCourses.filter((c) => ["C+", "C", "D+", "D", "F"].includes(c.grade));
    if (lowerGradeCourses.length > 0) {
      const target = lowerGradeCourses[0];
      suggestions.push({
        id: "sug_review_course",
        badge: "REVIEW",
        text: `แนะนำให้ทบทวนวิชา ${target.code} (${target.name}) ซึ่งปัจจุบันได้เกรด ${target.grade} เพื่อดึง GPA`,
        actionLabel: "ดูเกรด",
        onAction: () => handleSwitchTab("grades", true),
      });
    }

    return suggestions.slice(0, 4);
  }, [nearestExam, tasks, currentDateObj, todayKey, isDark, nextUpcomingClass, currentMinutesOfDay, todayFocusMinutes, pendingTasksCount, semesterCourses]);

  const filteredSchedule = selectedDay === "ALL" ? schedule : schedule.filter((s) => s.day === selectedDay);
  const tabIndex = activeTab === "overview" ? 0 : activeTab === "schedule" ? 1 : activeTab === "grades" ? 2 : 3;
  const activeTrack = AMBIENT_TRACKS[trackIndex];
  const ytEmbedUrl = useMemo(() => extractYouTubeEmbedUrl(ytInput), [ytInput]);

  const courseSnippets = useMemo(
    () => snippets.filter((s) => s.courseCode === studyHubCourse),
    [snippets, studyHubCourse]
  );

  const activeFlashcard = courseFlashcards.length > 0 ? courseFlashcards[fcIndex % courseFlashcards.length] : null;
  const masteredFcCount = useMemo(
    () => flashcards.filter((c) => c.courseCode === studyHubCourse && c.mastered).length,
    [flashcards, studyHubCourse]
  );
  const totalFcCount = useMemo(
    () => flashcards.filter((c) => c.courseCode === studyHubCourse).length,
    [flashcards, studyHubCourse]
  );

  const pageBgClass = isDark
    ? "bg-[#0D1117] text-[#F0F6FC] selection:bg-indigo-500/30 selection:text-white"
    : "bg-[#EEF2F6] text-[#0F172A] selection:bg-[#38BDF8]/30 selection:text-[#0F172A]";
  const dotPatternColor = isDark ? "rgba(139, 148, 158, 0.14)" : "rgba(15, 23, 42, 0.08)";
  const headerClass = isDark
    ? "border-b border-[#30363D] bg-[#0D1117]/90"
    : "border-b border-slate-300/85 bg-white/90 shadow-2xs";
  const cardClass = isDark
    ? "bg-[#161B22] border border-[#30363D] text-[#F0F6FC]"
    : "bg-white/95 border border-slate-300/85 text-[#0F172A] shadow-xs";
  const innerSurfaceClass = isDark
    ? "bg-[#0D1117] border border-[#30363D] text-[#F0F6FC]"
    : "bg-slate-50 border border-slate-300/75 text-[#0F172A]";
  const mutedTextClass = isDark ? "text-[#8B949E]" : "text-slate-600";
  const accentTextClass = isDark ? "text-indigo-400" : "text-[#0284C7]";
  const accentBtnClass = isDark
    ? "bg-indigo-600 hover:bg-indigo-500 text-white"
    : "bg-[#0F172A] hover:bg-[#0284C7] text-white";
  const pillActiveClass = isDark ? "bg-indigo-600 text-white" : "bg-[#0F172A] text-white";

  return (
    <div
      className={`min-h-screen font-sans flex flex-col relative overflow-x-clip transition-colors duration-200 ${pageBgClass}`}
      style={{
        backgroundImage: `radial-gradient(${dotPatternColor} 1px, transparent 1px)`,
        backgroundSize: "20px 20px",
      }}
    >
      {/* Ambient Pro Glow ขอบซ้าย-ขวา */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className={`absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl transition-opacity duration-500 ${
            isDark ? "bg-indigo-600/15" : "bg-sky-400/20"
          }`}
        />
        <div
          className={`absolute top-1/3 -right-28 w-[420px] h-[420px] rounded-full blur-3xl transition-opacity duration-500 ${
            isDark ? "bg-sky-500/10" : "bg-indigo-400/15"
          }`}
        />
      </div>

      <style>{`
        html { scroll-behavior: smooth; }
        @keyframes tabFadeSlide {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes toastSlide {
          0% { opacity: 0; transform: translateY(-6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes eqBounce {
          0%, 100% { transform: scaleY(0.35); }
          50% { transform: scaleY(1); }
        }
        .animate-tab-panel {
          animation: tabFadeSlide 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .animate-toast {
          animation: toastSlide 0.22s ease-out forwards;
        }
        .eq-bar-1 { animation: eqBounce 0.75s ease-in-out infinite; }
        .eq-bar-2 { animation: eqBounce 0.55s ease-in-out infinite 0.15s; }
        .eq-bar-3 { animation: eqBounce 0.85s ease-in-out infinite 0.3s; }
        .eq-bar-4 { animation: eqBounce 0.65s ease-in-out infinite 0.1s; }
      `}</style>

      {/* Navbar */}
      <header className={`backdrop-blur-md sticky top-0 z-30 transition-colors ${headerClass}`}>
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={scrollToTopSmooth}
            className="flex items-center gap-2.5 group cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#38BDF8] flex items-center justify-center font-mono font-bold text-sm border border-slate-700 group-hover:scale-105 transition">
              &lt;P/&gt;
            </div>
            <span className="text-lg sm:text-xl font-extrabold tracking-tight">
              Pakin<span className={accentTextClass}>DevX</span>
            </span>
            <span
              className={`hidden md:inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                isDark
                  ? "bg-indigo-950/70 text-indigo-300 border-indigo-800/70"
                  : "bg-sky-50 text-[#0284C7] border-sky-200"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SmartStudy • BKK
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZenMode((z) => !z)}
              className={`hidden 2xl:inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                zenMode
                  ? pillActiveClass
                  : isDark
                  ? "bg-[#161B22] hover:bg-[#1c232d] text-[#8B949E] border-[#30363D]"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
              }`}
              title="เปิด/ปิดแถบข้าง (Zen Focus Mode)"
            >
              <span>{zenMode ? "◫ Show Rails" : "⛶ Zen Mode"}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                isDark
                  ? "bg-[#161B22] hover:bg-[#1c232d] text-amber-300 border-[#30363D]"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
              }`}
              title="สลับธีม Light / Dark"
            >
              {isDark ? "☀ Light" : "☾ Dark"}
            </button>

            {isPlayingMusic && musicMode === "ambient" && (
              <button
                type="button"
                onClick={() => setIsPlayingMusic(false)}
                title="กำลังเล่น Study Beats (คลิกเพื่อหยุด)"
                className="hidden md:flex items-center gap-2 bg-[#0F172A] text-[#38BDF8] px-3 py-1.5 rounded-xl font-mono text-xs font-bold cursor-pointer hover:bg-[#0284C7] hover:text-white transition"
              >
                <span className="flex items-end gap-0.5 h-3">
                  <span className="w-0.5 h-3 bg-current origin-bottom eq-bar-1" />
                  <span className="w-0.5 h-3 bg-current origin-bottom eq-bar-2" />
                  <span className="w-0.5 h-3 bg-current origin-bottom eq-bar-3" />
                </span>
                <span>BEATS ON</span>
              </button>
            )}

            {now && (
              <div
                className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl font-mono text-xs border ${
                  isDark ? "bg-[#161B22] border-[#30363D] text-[#8B949E]" : "bg-slate-100 border-slate-300/75 text-slate-700"
                }`}
              >
                <span className={`font-bold ${accentTextClass}`}>{todayCode}</span>
                <span className="opacity-40">|</span>
                <span className="tabular-nums font-semibold">
                  {now.toLocaleTimeString("th-TH", {
                    timeZone: BKK_TIMEZONE,
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
            )}

            <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleImportBackup} className="hidden" />
            <button
              type="button"
              onClick={handleExportBackup}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                isDark
                  ? "bg-[#161B22] hover:bg-indigo-950/60 text-indigo-300 border-[#30363D]"
                  : "bg-sky-50 hover:bg-sky-100 text-[#0284C7] border-sky-200"
              }`}
            >
              Export
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer ${accentBtnClass}`}
            >
              Import
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notice */}
      {syncMessage && (
        <div className="relative z-20 max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-3 animate-toast">
          <div
            className={`text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-2 border ${
              isDark
                ? "bg-emerald-950/80 border-emerald-700/80 text-emerald-200"
                : "bg-emerald-50 border-emerald-300 text-emerald-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>{syncMessage}</span>
          </div>
        </div>
      )}

      {/* Main Container with Pro Left & Right Rails */}
      <div className="relative z-10 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex items-start justify-center gap-6">
        {/* LEFT RAIL: Command & Telemetry */}
        {!zenMode && (
          <aside className="hidden 2xl:flex flex-col gap-4 w-56 shrink-0 sticky top-22">
            <div className={`rounded-2xl p-4 space-y-3 ${cardClass}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold tracking-wider uppercase opacity-70">
                  SYS // STATUS
                </span>
                <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>

              <div className={`rounded-xl p-3 space-y-2 font-mono text-xs ${innerSurfaceClass}`}>
                <div className="flex justify-between">
                  <span className={mutedTextClass}>GPAX</span>
                  <span className="font-bold text-emerald-500">{calculatedGpax}</span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedTextClass}>STREAK</span>
                  <span className="font-bold">{streakStats.currentStreak}d</span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedTextClass}>FOCUS</span>
                  <span className={`font-bold ${accentTextClass}`}>{todayFocusMinutes}m</span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedTextClass}>PENDING</span>
                  <span className="font-bold">{pendingTasksCount}</span>
                </div>
              </div>
            </div>

            <div className={`rounded-2xl p-4 space-y-2.5 ${cardClass}`}>
              <span className="text-[11px] font-mono font-bold tracking-wider uppercase opacity-70 block">
                NAV // JUMP
              </span>
              {(
                [
                  { id: "overview", label: "01. Overview", badge: `${productivityPercent}%` },
                  { id: "schedule", label: "02. Timetable", badge: `${todayScheduleItems.length}` },
                  { id: "grades", label: "03. Grades", badge: calculatedGpa },
                  { id: "studyhub", label: "04. Study Hub", badge: `${snippets.length}` },
                ] as const
              ).map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => handleSwitchTab(nav.id, true)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                    activeTab === nav.id ? pillActiveClass : `${innerSurfaceClass} hover:opacity-90`
                  }`}
                >
                  <span>{nav.label}</span>
                  <span className="text-[10px] opacity-80">{nav.badge}</span>
                </button>
              ))}
            </div>

            <div className={`rounded-2xl p-4 space-y-2.5 ${cardClass}`}>
              <span className="text-[11px] font-mono font-bold tracking-wider uppercase opacity-70 block">
                QUICK // LAUNCH
              </span>
              <button
                type="button"
                onClick={handleQuickAddAssignment}
                className={`w-full text-left text-xs font-mono font-bold px-3 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
              >
                + New Task
              </button>
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className={`w-full text-left text-xs font-mono font-bold px-3 py-2 rounded-xl transition cursor-pointer ${innerSurfaceClass}`}
              >
                {isRunning ? `⏸ Pause (${formatTime(secondsLeft)})` : `▶ Focus (${selectedMinutes}m)`}
              </button>
            </div>
          </aside>
        )}

        {/* CENTER WORKSPACE */}
        <main className="max-w-7xl w-full flex-1 min-w-0 space-y-6">
          {/* Top Navigation Switcher (4 Tabs) */}
          <section className={`rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardClass}`}>
            <div ref={contentAnchorRef} className="scroll-mt-20">
              <div
                className={`relative grid grid-cols-4 p-1 rounded-xl border w-full sm:w-[460px] ${
                  isDark ? "bg-[#0D1117] border-[#30363D]" : "bg-slate-100 border-slate-300/80"
                }`}
              >
                <div
                  className={`absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-lg transition-transform duration-300 ease-out ${pillActiveClass}`}
                  style={{ transform: `translateX(${tabIndex * 100}%)` }}
                />
                {(
                  [
                    { id: "overview", label: "Overview" },
                    { id: "schedule", label: "Timetable & Exam" },
                    { id: "grades", label: "Grades & GPA" },
                    { id: "studyhub", label: "Study Hub" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSwitchTab(tab.id)}
                    className={`relative z-10 py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer truncate ${
                      activeTab === tab.id ? "text-white" : `${mutedTextClass} hover:opacity-90`
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`flex flex-wrap items-center gap-2 text-xs font-mono ${mutedTextClass}`}>
              <span className={`px-2.5 py-1 rounded-lg ${innerSurfaceClass}`}>
                Sem: <strong>{selectedSemester}</strong>
              </span>
              <span className={`px-2.5 py-1 rounded-lg ${innerSurfaceClass}`}>
                GPA: <strong className={accentTextClass}>{calculatedGpa}</strong>
              </span>
              <span className={`px-2.5 py-1 rounded-lg ${innerSurfaceClass}`}>
                GPAX: <strong className="text-emerald-500">{calculatedGpax}</strong>
              </span>
              {nearestExam && (
                <span className={`px-2.5 py-1 rounded-lg ${innerSurfaceClass}`}>
                  Next Exam: <strong className="text-amber-500">{nearestExam.courseCode} ({nearestExam.daysLeft}d)</strong>
                </span>
              )}
            </div>
          </section>

          {/* ================= SMART OVERVIEW TAB ================= */}
          {activeTab === "overview" && (
            <div key="overview" className="space-y-6 animate-tab-panel">
              <section className={`rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div
                      className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full border ${
                        isDark
                          ? "bg-indigo-950/60 text-indigo-300 border-indigo-800/70"
                          : "bg-sky-50 text-[#0284C7] border-sky-200"
                      }`}
                    >
                      <span>Smart Student Dashboard</span>
                      <span>•</span>
                      <span className="font-mono">{formattedThaiDate}</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      ยินดีต้อนรับกลับสู่ SmartStudy, PakinDevX
                    </h1>
                    <p className={`text-sm ${mutedTextClass}`}>{DAILY_MOTIVATIONS[todayCode]}</p>
                  </div>

                  <div className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 lg:min-w-[320px] ${innerSurfaceClass}`}>
                    <span className={`text-xs font-mono font-bold shrink-0 ${accentTextClass}`}>GOAL</span>
                    <input
                      type="text"
                      value={dailyGoal}
                      onChange={(e) => setDailyGoal(e.target.value)}
                      aria-label="เป้าหมายประจำวัน"
                      className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className={`rounded-2xl p-5 space-y-3 transition ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${mutedTextClass}`}>Daily Productivity</span>
                    <span className={`text-sm font-mono font-extrabold tabular-nums ${accentTextClass}`}>
                      {productivityPercent}%
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold tabular-nums">
                      {completedCount}/{totalTasksCount}
                    </span>
                    <span className={`text-xs tabular-nums ${mutedTextClass}`}>ค้าง {pendingTasksCount} งาน</span>
                  </div>
                  <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? "bg-[#0D1117]" : "bg-slate-200"}`}>
                    <div
                      className="h-full bg-gradient-to-r from-[#0284C7] to-indigo-400 rounded-full transition-all duration-500"
                      style={{ width: `${productivityPercent}%` }}
                    />
                  </div>
                </div>

                <div className={`rounded-2xl p-5 space-y-2 transition ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${mutedTextClass}`}>Focus Time Today</span>
                    <span className={`text-[11px] font-mono ${accentTextClass}`}>{completedSessionsCount} sessions</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold tabular-nums">{todayFocusMinutes}m</span>
                    <span className={`text-xs tabular-nums ${mutedTextClass}`}>รวม {totalFocusMinutes}m</span>
                  </div>
                  <p className={`text-xs tabular-nums ${mutedTextClass}`}>
                    เฉลี่ย {averageFocusMinutes}m / session • 7 วัน {weeklyFocusTotalMinutes}m
                  </p>
                </div>

                <div className={`rounded-2xl p-5 space-y-2 transition ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${mutedTextClass}`}>Study Streak</span>
                    <span className="text-[11px] font-mono text-emerald-500 font-bold">
                      Best {streakStats.longestStreak}d
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold text-emerald-500 tabular-nums">
                      {streakStats.currentStreak} วัน
                    </span>
                    <span className={`text-xs tabular-nums ${mutedTextClass}`}>รวม {streakStats.totalActiveDays} วัน</span>
                  </div>
                  <p className={`text-xs ${mutedTextClass}`}>นับจากกิจกรรมจริง (เสร็จงาน / จบ Focus / ทบทวนสอบ)</p>
                </div>

                <div className={`rounded-2xl p-5 space-y-2 transition ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${mutedTextClass}`}>Exam Countdown</span>
                    <span className="text-[11px] font-mono text-amber-500 font-bold">
                      {nearestExam ? nearestExam.examType : "No Exam"}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold text-amber-500 tabular-nums">
                      {nearestExam ? `${nearestExam.daysLeft} วัน` : "—"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab("schedule", true)}
                      className={`text-xs font-semibold hover:underline cursor-pointer ${accentTextClass}`}
                    >
                      ดูตารางสอบ →
                    </button>
                  </div>
                  <p className={`text-xs truncate ${mutedTextClass}`}>
                    {nearestExam ? `${nearestExam.courseCode} • ${nearestExam.date}` : "ยังไม่มีกำหนดสอบที่บันทึกไว้"}
                  </p>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className={`lg:col-span-5 rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold">Today&apos;s Schedule</h2>
                      <p className={`text-xs font-mono ${mutedTextClass}`}>
                        {todayCode} • {todayScheduleItems.length} คาบเรียนวันนี้
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab("schedule", true)}
                      className={`text-xs font-semibold hover:underline cursor-pointer ${accentTextClass}`}
                    >
                      จัดการตาราง →
                    </button>
                  </div>

                  {countdownToNextClass && nextUpcomingClass && (
                    <div
                      className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs border ${
                        isDark
                          ? "bg-indigo-950/50 border-indigo-700/60 text-indigo-200"
                          : "bg-sky-50 border-sky-200 text-[#0F172A]"
                      }`}
                    >
                      <span>
                        คาบถัดไป: <strong className="font-mono">{nextUpcomingClass.code}</strong> ({nextUpcomingClass.room})
                      </span>
                      <span className={`font-mono font-bold shrink-0 ${accentTextClass}`}>อีก {countdownToNextClass}</span>
                    </div>
                  )}

                  {todayScheduleItems.length === 0 ? (
                    <div className={`border border-dashed rounded-xl p-6 text-center space-y-2 ${innerSurfaceClass}`}>
                      <p className="text-sm font-semibold">วันนี้ ({todayCode}) ไม่มีคาบเรียน</p>
                      <p className={`text-xs ${mutedTextClass}`}>ใช้เวลานี้ทบทวน Flashcards เคลียร์การบ้าน หรือทำ Focus Session ได้เลย</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {todayScheduleItems.map((item) => {
                        const isActive = item.status === "In Progress";
                        const isDone = item.status === "Completed";
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl p-3.5 border transition ${
                              isActive
                                ? isDark
                                  ? "bg-indigo-950/45 border-indigo-500"
                                  : "bg-sky-50/90 border-[#0284C7]"
                                : isDone
                                ? `${innerSurfaceClass} opacity-70`
                                : innerSurfaceClass
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-xs font-mono font-bold ${accentTextClass}`}>{item.time}</span>
                              <span
                                className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                                  isActive
                                    ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/40"
                                    : isDone
                                    ? `${innerSurfaceClass} ${mutedTextClass}`
                                    : isDark
                                    ? "bg-sky-950/70 text-sky-300 border-sky-800"
                                    : "bg-sky-50 text-[#0284C7] border-sky-200"
                                }`}
                              >
                                {item.status}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <p className="text-sm font-bold truncate">
                                {item.code} ({getSubjectAbbr(item.title)}) — {item.title}
                              </p>
                              <span className={`text-xs font-mono px-2 py-0.5 rounded shrink-0 ${innerSurfaceClass}`}>
                                {item.room}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={`lg:col-span-7 rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">Upcoming Tasks &amp; Assignments</h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSortByDue((s) => !s)}
                        className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                          sortByDue
                            ? isDark
                              ? "bg-indigo-950/70 text-indigo-300 border-indigo-700"
                              : "bg-sky-50 text-[#0284C7] border-sky-200"
                            : innerSurfaceClass
                        }`}
                      >
                        Deadline {sortByDue ? "↑" : "—"}
                      </button>

                      <select
                        value={taskCourseFilter}
                        onChange={(e) => setTaskCourseFilter(e.target.value)}
                        aria-label="กรองตามรายวิชา"
                        className={`text-xs font-mono font-bold rounded-lg px-2.5 py-1 focus:outline-none ${innerSurfaceClass}`}
                      >
                        <option value="ALL">ALL</option>
                        {courseOptions.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.shortLabel}
                          </option>
                        ))}
                      </select>

                      {(
                        [
                          { key: "all", label: "ทั้งหมด" },
                          { key: "urgent", label: `ใกล้ส่ง (${urgentTasksCount})` },
                          { key: "active", label: "ค้าง" },
                          { key: "completed", label: "เสร็จ" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setTaskFilter(f.key)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                            taskFilter === f.key ? `${pillActiveClass} border-transparent` : `${innerSurfaceClass} ${mutedTextClass}`
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleAddTask} className={`rounded-xl p-3 space-y-2.5 ${innerSurfaceClass}`}>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        ref={taskInputRef}
                        type="text"
                        placeholder="เพิ่มการบ้านหรือรายการงานใหม่..."
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        className={`flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none ${
                          isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                        }`}
                      />
                      <select
                        value={newTaskCourse}
                        onChange={(e) => setNewTaskCourse(e.target.value)}
                        disabled={courseOptions.length === 0}
                        className={`sm:w-40 rounded-lg px-3 py-2 text-xs font-mono font-bold focus:outline-none ${
                          isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                        }`}
                      >
                        {courseOptions.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="date"
                          value={newTaskDueDate}
                          onChange={(e) => setNewTaskDueDate(e.target.value)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-mono focus:outline-none ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                        <input
                          type="time"
                          value={newTaskDueTime}
                          onChange={(e) => setNewTaskDueTime(e.target.value)}
                          className={`rounded-lg px-2 py-1 text-xs font-mono focus:outline-none ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                        {[
                          { label: "วันนี้", offset: 0 },
                          { label: "พรุ่งนี้", offset: 1 },
                          { label: "+3 วัน", offset: 3 },
                        ].map((q) => (
                          <button
                            key={q.label}
                            type="button"
                            onClick={() => setNewTaskDueDate(addDaysToDateKey(todayKey, q.offset))}
                            className={`text-[11px] font-bold px-2 py-1 rounded-lg border transition cursor-pointer ${
                              isDark
                                ? "bg-[#161B22] hover:bg-indigo-950/60 text-[#8B949E] hover:text-indigo-300 border-[#30363D]"
                                : "bg-white hover:bg-sky-50 text-slate-600 hover:text-[#0284C7] border-slate-200"
                            }`}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        className={`font-semibold text-xs px-4 py-1.5 rounded-lg transition cursor-pointer ${accentBtnClass}`}
                      >
                        + เพิ่มงาน
                      </button>
                    </div>
                  </form>

                  {editingTaskId && (
                    <form onSubmit={handleSaveTaskEdit} className={`rounded-xl p-3.5 space-y-2.5 border ${innerSurfaceClass}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${accentTextClass}`}>แก้ไขรายละเอียดงาน</span>
                        <button
                          type="button"
                          onClick={() => setEditingTaskId(null)}
                          className={`text-xs cursor-pointer ${mutedTextClass}`}
                        >
                          ปิด
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={editTaskTitle}
                          onChange={(e) => setEditTaskTitle(e.target.value)}
                          className={`sm:col-span-5 rounded-lg px-3 py-1.5 text-xs ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                        <select
                          value={editTaskCourse}
                          onChange={(e) => setEditTaskCourse(e.target.value)}
                          className={`sm:col-span-3 rounded-lg px-2 py-1.5 text-xs font-mono ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        >
                          {courseOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.shortLabel}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={editTaskDueDate}
                          onChange={(e) => setEditTaskDueDate(e.target.value)}
                          className={`sm:col-span-2 rounded-lg px-2 py-1.5 text-xs font-mono ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                        <input
                          type="time"
                          value={editTaskDueTime}
                          onChange={(e) => setEditTaskDueTime(e.target.value)}
                          className={`sm:col-span-2 rounded-lg px-2 py-1.5 text-xs font-mono ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className={`text-xs font-bold px-3.5 py-1.5 rounded-lg cursor-pointer ${accentBtnClass}`}
                        >
                          บันทึกการแก้ไข
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {upcomingTasks.length === 0 ? (
                      <div className={`text-sm text-center py-6 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                        ไม่มีรายการงานในหมวดที่เลือก
                      </div>
                    ) : (
                      upcomingTasks.map((task) => {
                        const meta = getDueMeta(task.dueDate, task.dueTime, task.completed, currentDateObj, todayKey, isDark);
                        return (
                          <div
                            key={task.id}
                            className={`rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                              task.completed ? `${innerSurfaceClass} opacity-65` : innerSurfaceClass
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                onChange={() => toggleTask(task.id)}
                                aria-label={`Mark ${task.title} as complete`}
                                className="w-4 h-4 accent-[#0284C7] cursor-pointer mt-1 shrink-0"
                              />
                              <button
                                type="button"
                                onClick={() => openEditTaskModal(task)}
                                className="text-left min-w-0 flex-1 cursor-pointer group"
                              >
                                <p
                                  className={`text-sm font-semibold truncate transition ${
                                    task.completed ? `line-through ${mutedTextClass}` : ""
                                  }`}
                                >
                                  {task.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span
                                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
                                      isDark
                                        ? "text-indigo-300 bg-indigo-950/70 border-indigo-800/70"
                                        : "text-[#0284C7] bg-sky-50 border-sky-200"
                                    }`}
                                  >
                                    {codeLabelMap[task.course] || task.course}
                                  </span>
                                  <span className={`text-[11px] font-mono font-bold border px-2 py-0.5 rounded ${meta.badgeClass}`}>
                                    {meta.countdown} • {meta.label}
                                  </span>
                                </div>
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                              <input
                                type="date"
                                value={task.dueDate || ""}
                                onChange={(e) => updateTaskDueDate(task.id, e.target.value)}
                                aria-label="เปลี่ยนวันกำหนดส่ง"
                                className={`rounded-lg px-2 py-1 text-[11px] font-mono ${
                                  isDark ? "bg-[#161B22] border border-[#30363D] text-[#8B949E]" : "bg-white border border-slate-200 text-slate-600"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => openEditTaskModal(task)}
                                className={`text-xs px-2 py-1 rounded-lg transition cursor-pointer ${mutedTextClass}`}
                              >
                                แก้
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteTask(task.id)}
                                className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg transition cursor-pointer"
                              >
                                ลบ
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className={`lg:col-span-7 rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold">Weekly Overview</h2>
                      <p className={`text-xs font-mono ${mutedTextClass}`}>{weeklyComparison.rangeLabel}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: "focus", label: "Focus (นาที)" },
                          { id: "tasks", label: "งานเสร็จ" },
                          { id: "classes", label: "ชั่วโมงเรียน" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setWeeklyMetric(m.id)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                            weeklyMetric === m.id ? `${pillActiveClass} border-transparent` : `${innerSurfaceClass} ${mutedTextClass}`
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs ${innerSurfaceClass}`}>
                    <div className="flex flex-wrap items-center gap-3 font-mono">
                      <span className="font-bold">สัปดาห์นี้: {weeklyComparison.currentSum}</span>
                      <span className={mutedTextClass}>สัปดาห์ก่อน: {weeklyComparison.prevSum}</span>
                      <span className={weeklyComparison.diffVal >= 0 ? "text-emerald-500 font-bold" : "text-rose-500 font-bold"}>
                        {weeklyComparison.diffVal >= 0 ? `+${weeklyComparison.diffVal}` : weeklyComparison.diffVal}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setWeekOffset((w) => w + 1)}
                        className={`px-2 py-0.5 rounded border text-xs cursor-pointer ${
                          isDark ? "bg-[#161B22] border-[#30363D] text-[#8B949E]" : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        ← สัปดาห์ก่อน
                      </button>
                      <button
                        type="button"
                        disabled={weekOffset === 0}
                        onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                        className={`px-2 py-0.5 rounded border text-xs disabled:opacity-40 cursor-pointer ${
                          isDark ? "bg-[#161B22] border-[#30363D] text-[#8B949E]" : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        ถัดไป →
                      </button>
                    </div>
                  </div>

                  <div className={`grid grid-cols-7 gap-2 pt-2 items-end h-40 rounded-xl p-3 ${innerSurfaceClass}`}>
                    {weeklyComparison.currentSeries.map((row, idx) => {
                      const prevRow = weeklyComparison.prevSeries[idx];
                      const curVal =
                        weeklyMetric === "focus" ? row.focusMins : weeklyMetric === "tasks" ? row.completedTasks : row.classHours;
                      const prevVal =
                        weeklyMetric === "focus"
                          ? prevRow.focusMins
                          : weeklyMetric === "tasks"
                          ? prevRow.completedTasks
                          : prevRow.classHours;
                      const curHeightPct = Math.max(8, Math.round((curVal / weeklyComparison.maxBarVal) * 100));
                      const prevHeightPct = Math.max(6, Math.round((prevVal / weeklyComparison.maxBarVal) * 100));

                      return (
                        <div
                          key={row.dayLabel}
                          title={`${row.dayLabel} (${row.dateKey}) • ปัจจุบัน: ${curVal} • สัปดาห์ก่อน: ${prevVal}`}
                          className="flex flex-col items-center h-full justify-end gap-1 group"
                        >
                          <span className={`text-[10px] font-mono tabular-nums ${mutedTextClass}`}>{curVal}</span>
                          <div className="w-full flex items-end justify-center gap-1 h-20">
                            <div
                              className={`w-2 rounded-t transition-all duration-300 ${isDark ? "bg-[#30363D]" : "bg-slate-300"}`}
                              style={{ height: `${prevHeightPct}%` }}
                            />
                            <div
                              className={`w-2.5 rounded-t transition-all duration-300 ${
                                isDark ? "bg-indigo-500 group-hover:bg-sky-400" : "bg-[#0284C7] group-hover:bg-[#0369A1]"
                              }`}
                              style={{ height: `${curHeightPct}%` }}
                            />
                          </div>
                          <span className={`text-[11px] font-mono font-bold ${mutedTextClass}`}>{row.dayLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={`lg:col-span-5 rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">Study Heatmap</h2>
                      <p className={`text-xs ${mutedTextClass}`}>12 สัปดาห์ย้อนหลัง</p>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-500">
                      Streak {streakStats.currentStreak}d
                    </span>
                  </div>

                  <div className={`rounded-xl p-3.5 space-y-3 ${innerSurfaceClass}`}>
                    <div
                      className="grid gap-1.5"
                      style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}
                    >
                      {heatmapDays.map((d) => {
                        const levelClass =
                          d.count <= 0
                            ? isDark
                              ? "bg-[#161B22] border-[#30363D]/60"
                              : "bg-slate-200/80 border-slate-300/70"
                            : d.count === 1
                            ? isDark
                              ? "bg-indigo-950 border-indigo-700"
                              : "bg-sky-200 border-sky-300"
                            : d.count <= 3
                            ? isDark
                              ? "bg-indigo-600 border-indigo-400"
                              : "bg-[#0284C7] border-[#0369A1]"
                            : "bg-emerald-500 border-emerald-400";

                        return (
                          <button
                            key={d.dateKey}
                            type="button"
                            onMouseEnter={() => setHoveredHeatDay(d)}
                            onFocus={() => setHoveredHeatDay(d)}
                            onClick={() => setHoveredHeatDay(d)}
                            aria-label={`${d.dateKey}: ${d.count} activities`}
                            className={`h-4 w-full rounded-[4px] border transition hover:scale-105 cursor-pointer ${levelClass}`}
                          />
                        );
                      })}
                    </div>

                    <div className={`flex items-center justify-between text-[11px] font-mono ${mutedTextClass}`}>
                      <span className="truncate">
                        {hoveredHeatDay
                          ? `${hoveredHeatDay.dateKey}: ${hoveredHeatDay.count} กิจกรรม`
                          : "Hover ช่องเพื่อดูรายละเอียดวัน"}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span>Less</span>
                        <span className={`w-2.5 h-2.5 rounded-[2px] border ${isDark ? "bg-[#161B22] border-[#30363D]" : "bg-slate-200 border-slate-300"}`} />
                        <span className={`w-2.5 h-2.5 rounded-[2px] border ${isDark ? "bg-indigo-950 border-indigo-700" : "bg-sky-200 border-sky-300"}`} />
                        <span className={`w-2.5 h-2.5 rounded-[2px] border ${isDark ? "bg-indigo-600 border-indigo-400" : "bg-[#0284C7] border-[#0369A1]"}`} />
                        <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500 border border-emerald-400" />
                        <span>More</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 space-y-6">
                  <div className={`rounded-2xl p-5 sm:p-6 space-y-3.5 ${cardClass}`}>
                    <h2 className="text-lg font-bold">Smart Suggestions</h2>
                    {smartSuggestions.length === 0 ? (
                      <p className={`text-xs rounded-xl p-3.5 ${innerSurfaceClass} ${mutedTextClass}`}>
                        ยอดเยี่ยม — ไม่มีงานค้างเร่งด่วนหรือคาบเรียนใกล้ตัวในขณะนี้
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {smartSuggestions.map((sug) => (
                          <div key={sug.id} className={`rounded-xl p-3.5 flex items-center justify-between gap-3 ${innerSurfaceClass}`}>
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 mt-0.5 ${
                                  isDark
                                    ? "bg-indigo-950 text-indigo-300 border-indigo-800"
                                    : "bg-sky-50 text-[#0284C7] border-sky-200"
                                }`}
                              >
                                {sug.badge}
                              </span>
                              <p className="text-xs sm:text-sm leading-relaxed">{sug.text}</p>
                            </div>
                            {sug.onAction && sug.actionLabel && (
                              <button
                                type="button"
                                onClick={sug.onAction}
                                className={`text-xs font-bold px-2.5 py-1 rounded-lg transition shrink-0 cursor-pointer ${accentBtnClass}`}
                              >
                                {sug.actionLabel}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={`rounded-2xl p-5 sm:p-6 space-y-3.5 ${cardClass}`}>
                    <h2 className="text-lg font-bold">Quick Actions</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={handleQuickAddAssignment}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                      >
                        + Add Assignment
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickStartFocus}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${innerSurfaceClass} ${accentTextClass}`}
                      >
                        ▶ Start Focus
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchTab("studyhub", true)}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${innerSurfaceClass}`}
                      >
                        Flashcards &amp; Code
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchTab("schedule", true)}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${innerSurfaceClass}`}
                      >
                        Exam &amp; Timetable
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchTab("grades", true)}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${innerSurfaceClass}`}
                      >
                        What-if GPAX
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickAddNote}
                        className={`text-xs font-bold py-2.5 px-3 rounded-xl transition cursor-pointer ${innerSurfaceClass}`}
                      >
                        + Quick Note
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-6">
                  <div className={`rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold">Focus Timer</h2>
                      <div className={`flex gap-1 p-1 rounded-xl border ${innerSurfaceClass}`}>
                        {[25, 50].map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => changeTimerPreset(mins)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                              selectedMinutes === mins ? pillActiveClass : `${mutedTextClass}`
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className={`rounded-xl py-4 px-4 text-center ${innerSurfaceClass}`}>
                      <div className="text-4xl sm:text-5xl font-mono font-extrabold tracking-wider tabular-nums">
                        {formatTime(secondsLeft)}
                      </div>
                      <p className={`text-xs font-semibold mt-1.5 ${accentTextClass}`}>
                        {isRunning ? "กำลังโฟกัส... จบรอบแล้วอัปเดตสถิติอัตโนมัติ" : "พร้อมเริ่ม Session"}
                      </p>
                      <div className={`mt-3 w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-[#161B22]" : "bg-slate-200"}`}>
                        <div
                          className={`h-full transition-all duration-500 ${isDark ? "bg-indigo-500" : "bg-[#0284C7]"}`}
                          style={{ width: `${timerProgress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsRunning(!isRunning)}
                        className={`flex-1 font-semibold py-2 rounded-xl text-xs sm:text-sm transition cursor-pointer ${
                          isDark ? "bg-indigo-600 hover:bg-indigo-500 text-white" : "bg-[#0284C7] hover:bg-[#0369A1] text-white"
                        }`}
                      >
                        {isRunning ? "หยุดชั่วคราว" : "เริ่มโฟกัส"}
                      </button>
                      <button
                        type="button"
                        onClick={() => changeTimerPreset(selectedMinutes)}
                        className={`px-4 py-2 font-semibold rounded-xl text-xs sm:text-sm transition cursor-pointer ${innerSurfaceClass} ${mutedTextClass}`}
                      >
                        รีเซ็ต
                      </button>
                    </div>
                  </div>

                  <div className={`rounded-2xl p-5 space-y-3.5 ${cardClass}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#0F172A] text-[#38BDF8]">
                          AUDIO
                        </span>
                        <h3 className="text-base font-bold">Study Beats Player</h3>
                      </div>

                      <div className={`flex gap-1 p-1 rounded-xl border ${innerSurfaceClass}`}>
                        <button
                          type="button"
                          onClick={() => setMusicMode("ambient")}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                            musicMode === "ambient" ? pillActiveClass : mutedTextClass
                          }`}
                        >
                          Synth Beats
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlayingMusic(false);
                            setMusicMode("youtube");
                          }}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                            musicMode === "youtube" ? pillActiveClass : mutedTextClass
                          }`}
                        >
                          YouTube
                        </button>
                      </div>
                    </div>

                    {musicMode === "ambient" ? (
                      <div className="space-y-3">
                        <div className="bg-[#0F172A] text-white rounded-xl p-3 border border-slate-800 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-[#38BDF8]">
                              {activeTrack.bpmLabel}
                            </span>
                            <p className="text-sm font-bold text-white truncate mt-1">{activeTrack.title}</p>
                            <p className="text-[11px] text-slate-300 truncate">{activeTrack.subtitle}</p>
                          </div>
                          <div className="flex items-end gap-1 h-6 shrink-0">
                            {[1, 2, 3, 4].map((bar) => (
                              <span
                                key={bar}
                                className={`w-1 rounded-full bg-[#38BDF8] origin-bottom ${
                                  isPlayingMusic ? `h-6 eq-bar-${bar}` : "h-2 opacity-35"
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setTrackIndex((i) => (i - 1 + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${innerSurfaceClass}`}
                            >
                              ⏮
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsPlayingMusic((p) => !p)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                isDark ? "bg-indigo-600 hover:bg-indigo-500 text-white" : "bg-[#0284C7] hover:bg-[#0369A1] text-white"
                              }`}
                            >
                              {isPlayingMusic ? "⏸ หยุด" : "▶ เล่น"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTrackIndex((i) => (i + 1) % AMBIENT_TRACKS.length)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${innerSurfaceClass}`}
                            >
                              ⏭
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className={`text-[11px] font-mono ${mutedTextClass}`}>VOL</span>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={musicVolume}
                              onChange={(e) => setMusicVolume(Number(e.target.value))}
                              className="w-20 accent-[#0284C7] cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="วางลิงก์เพลงหรือไลฟ์ YouTube..."
                            value={ytInput}
                            onChange={(e) => setYtInput(e.target.value)}
                            className={`flex-1 rounded-xl px-3 py-1.5 text-xs focus:outline-none ${innerSurfaceClass}`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowYtEmbed((v) => !v)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${accentBtnClass}`}
                          >
                            {showYtEmbed ? "ซ่อน" : "เปิดเล่น"}
                          </button>
                        </div>
                        {showYtEmbed &&
                          (ytEmbedUrl ? (
                            <div className="rounded-xl overflow-hidden border border-slate-300 aspect-video bg-black">
                              <iframe
                                src={ytEmbedUrl}
                                title="SmartStudy YouTube Player"
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          ) : (
                            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                              ลิงก์ YouTube ไม่ถูกต้อง
                            </p>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className={`rounded-2xl p-5 space-y-3 ${cardClass}`}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">Quick Notes</h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setTipIndex((i) => (i + 1) % DEV_TIPS.length)}
                          className={`text-xs hover:underline cursor-pointer ${mutedTextClass}`}
                        >
                          สุ่มทิป ↻
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyNote}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border cursor-pointer ${
                            isDark
                              ? "text-indigo-300 bg-indigo-950/60 border-indigo-800"
                              : "text-[#0284C7] bg-sky-50 border-sky-200"
                          }`}
                        >
                          {copiedNote ? "ก๊อปแล้ว ✓" : "ก๊อป"}
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={noteTextareaRef}
                      rows={4}
                      value={quickNote}
                      onChange={(e) => setQuickNote(e.target.value)}
                      className={`w-full rounded-xl p-3 text-sm leading-relaxed focus:outline-none ${innerSurfaceClass}`}
                    />
                    <p className={`text-xs rounded-xl px-3 py-2 ${innerSurfaceClass} ${mutedTextClass}`}>
                      <span className={`font-mono font-bold ${accentTextClass}`}>&gt; </span>
                      {DEV_TIPS[tipIndex]}
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ================= TIMETABLE & EXAM COUNTDOWN TAB ================= */}
          {activeTab === "schedule" && (
            <div key="schedule" className="space-y-6 animate-tab-panel">
              {/* Timetable */}
              <div className={`rounded-2xl p-6 space-y-5 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold">Timetable</h2>
                  <div className={`flex flex-wrap gap-1 p-1 rounded-xl border ${innerSurfaceClass}`}>
                    {(["ALL", ...DAYS_LIST] as const).map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                          selectedDay === day ? pillActiveClass : mutedTextClass
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSaveSchedule} className={`rounded-2xl p-4 space-y-3 ${innerSurfaceClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${accentTextClass}`}>
                      {editingScheduleId ? "แก้ไขคาบเรียน" : "+ เพิ่มคาบเรียน"}
                    </span>
                    {editingScheduleId && (
                      <button type="button" onClick={resetScheduleForm} className={`text-xs font-semibold cursor-pointer ${mutedTextClass}`}>
                        ยกเลิก
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <select
                      value={schedDay}
                      onChange={(e) => setSchedDay(e.target.value as ScheduleItem["day"])}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm font-bold ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    >
                      {DAYS_LIST.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="09:00 - 11:00"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="text"
                      list="course-codes-list"
                      placeholder="รหัสวิชา"
                      value={schedCode}
                      onChange={(e) => handleSelectCourseForSchedule(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <datalist id="course-codes-list">
                      {courses.map((c) => (
                        <option key={c.id} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </datalist>
                    <input
                      type="text"
                      placeholder="ชื่อวิชา"
                      value={schedTitle}
                      onChange={(e) => setSchedTitle(e.target.value)}
                      className={`sm:col-span-3 rounded-xl px-3 py-2 text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="ห้อง"
                      value={schedRoom}
                      onChange={(e) => setSchedRoom(e.target.value)}
                      className={`sm:col-span-1 rounded-xl px-2.5 py-2 text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <select
                      value={schedTag}
                      onChange={(e) => setSchedTag(e.target.value as ScheduleItem["tag"])}
                      className={`sm:col-span-2 rounded-xl px-2.5 py-2 text-sm font-semibold ${accentTextClass} ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    >
                      <option value="Coding">Coding</option>
                      <option value="Core">Core</option>
                      <option value="General">General</option>
                    </select>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className={`font-semibold text-xs sm:text-sm px-5 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                    >
                      {editingScheduleId ? "บันทึก" : "+ เพิ่ม"}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredSchedule.map((item) => (
                    <div key={item.id} className={`rounded-xl p-4 flex items-start justify-between gap-3 transition ${innerSurfaceClass}`}>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold bg-[#0F172A] text-white px-2 py-0.5 rounded">{item.day}</span>
                          <span className={`text-xs font-mono font-semibold ${accentTextClass}`}>{item.time}</span>
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded border border-slate-300/60">
                            {item.code} ({getSubjectAbbr(item.title)})
                          </span>
                          {item.room && <span className={`text-[11px] ${mutedTextClass}`}>{item.room}</span>}
                        </div>
                        <h3 className="text-sm font-bold">{item.title}</h3>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            isDark
                              ? "bg-indigo-950/70 text-indigo-300 border-indigo-800"
                              : "bg-sky-50 text-[#0284C7] border-sky-200"
                          }`}
                        >
                          {item.tag}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditSchedule(item)}
                            className={`text-xs font-medium px-2 py-1 rounded-lg cursor-pointer ${mutedTextClass}`}
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(item.id)}
                            className="text-xs font-medium text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg cursor-pointer"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Feature 1 (New): Exam Countdown & Topic Checklist */}
              <div className={`rounded-2xl p-6 space-y-5 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Exam Countdown &amp; Topic Checklist</h2>
                    <p className={`text-xs ${mutedTextClass}`}>
                      นับถอยหลังวันสอบ พร้อมเช็กลิสต์หัวข้อบทเรียนที่อ่านทบทวนแล้ว
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddExam} className={`rounded-2xl p-4 space-y-3 ${innerSurfaceClass}`}>
                  <div className={`text-xs font-bold ${accentTextClass}`}>+ เพิ่มกำหนดสอบ</div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <select
                      value={examCourseCode}
                      onChange={(e) => setExamCourseCode(e.target.value)}
                      className={`sm:col-span-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono font-bold ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    >
                      {courseOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.shortLabel}
                        </option>
                      ))}
                    </select>

                    <select
                      value={examType}
                      onChange={(e) => setExamType(e.target.value as ExamItem["examType"])}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    >
                      <option value="Midterm">Midterm</option>
                      <option value="Final">Final</option>
                      <option value="Quiz">Quiz</option>
                    </select>

                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />

                    <input
                      type="text"
                      placeholder="เวลา เช่น 09:00 - 12:00"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />

                    <input
                      type="text"
                      placeholder="ห้องสอบ / เลขที่นั่ง"
                      value={examRoom}
                      onChange={(e) => setExamRoom(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />

                    <button
                      type="submit"
                      className={`sm:col-span-1 font-semibold text-xs px-3 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                    >
                      + เพิ่ม
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {exams.length === 0 ? (
                    <p className={`md:col-span-2 text-xs text-center py-6 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                      ยังไม่มีรายการสอบ — เพิ่มตารางสอบด้านบนได้เลย
                    </p>
                  ) : (
                    exams.map((ex) => {
                      const daysLeft = getDaysDiffFromToday(ex.date, todayKey);
                      const doneCount = ex.topics.filter((t) => t.done).length;
                      const progressPct = ex.topics.length === 0 ? 0 : Math.round((doneCount / ex.topics.length) * 100);

                      return (
                        <div key={ex.id} className={`rounded-xl p-4 space-y-3 ${innerSurfaceClass}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`text-xs font-mono font-bold ${accentTextClass}`}>{ex.courseCode}</span>
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F172A] text-[#38BDF8]">
                                  {ex.examType}
                                </span>
                                <span
                                  className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${
                                    daysLeft < 0
                                      ? "bg-slate-200 text-slate-600"
                                      : daysLeft <= 3
                                      ? "bg-rose-500/15 text-rose-500"
                                      : "bg-amber-500/15 text-amber-500"
                                  }`}
                                >
                                  {daysLeft < 0 ? "สอบผ่านไปแล้ว" : daysLeft === 0 ? "สอบวันนี้!" : `อีก ${daysLeft} วัน`}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold mt-1">{ex.courseName}</h3>
                              <p className={`text-xs font-mono mt-0.5 ${mutedTextClass}`}>
                                {ex.date} • {ex.time} • {ex.room}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteExam(ex.id)}
                              className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 rounded cursor-pointer"
                            >
                              ลบ
                            </button>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-mono">
                              <span className={mutedTextClass}>ความคืบหน้าหัวข้อสอบ</span>
                              <span className="font-bold">
                                {doneCount}/{ex.topics.length} ({progressPct}%)
                              </span>
                            </div>
                            <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-[#161B22]" : "bg-slate-200"}`}>
                              <div
                                className="h-full bg-emerald-500 transition-all duration-300"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            {ex.topics.map((tp) => (
                              <div key={tp.id} className="flex items-center justify-between gap-2 text-xs">
                                <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                                  <input
                                    type="checkbox"
                                    checked={tp.done}
                                    onChange={() => handleToggleExamTopic(ex.id, tp.id)}
                                    className="accent-emerald-500 cursor-pointer"
                                  />
                                  <span className={`truncate ${tp.done ? `line-through ${mutedTextClass}` : ""}`}>
                                    {tp.title}
                                  </span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteExamTopic(ex.id, tp.id)}
                                  className="text-slate-400 hover:text-rose-500 px-1 cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>

                          <div className="flex gap-1.5 pt-1">
                            <input
                              type="text"
                              placeholder="เพิ่มหัวข้อที่ออกสอบ..."
                              value={newTopicDrafts[ex.id] || ""}
                              onChange={(e) => setNewTopicDrafts((prev) => ({ ...prev, [ex.id]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddExamTopic(ex.id);
                                }
                              }}
                              className={`flex-1 rounded-lg px-2.5 py-1 text-xs ${
                                isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddExamTopic(ex.id)}
                              className={`text-xs font-bold px-3 py-1 rounded-lg cursor-pointer ${accentBtnClass}`}
                            >
                              + หัวข้อ
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= GRADES, MULTI-SEMESTER & WHAT-IF GPAX TAB ================= */}
          {activeTab === "grades" && (
            <div key="grades" className="space-y-6 animate-tab-panel">
              {/* Multi-Semester Selector Bar */}
              <div className={`rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 ${cardClass}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold">ภาคการศึกษา:</span>
                  {semesters.map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setSelectedSemester(sem)}
                      className={`text-xs font-mono font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                        selectedSemester === sem ? `${pillActiveClass} border-transparent` : `${innerSurfaceClass} ${mutedTextClass}`
                      }`}
                    >
                      {sem}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAddSemester} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="เพิ่มเทอม เช่น 1/2570"
                    value={newSemesterName}
                    onChange={(e) => setNewSemesterName(e.target.value)}
                    className={`w-36 rounded-xl px-3 py-1.5 text-xs font-mono ${innerSurfaceClass}`}
                  />
                  <button
                    type="submit"
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer ${accentBtnClass}`}
                  >
                    + เทอม
                  </button>
                </form>
              </div>

              {/* Course List & Term GPA + Cumulative GPAX */}
              <div className={`rounded-2xl p-6 space-y-5 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Grades &amp; GPA ({selectedSemester})</h2>
                    <p className={`text-xs ${mutedTextClass}`}>จัดการเกรดแยกตามเทอม พร้อมคำนวณ GPAX สะสมรวมทุกเทอม</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className={`px-4 py-2 rounded-xl text-right ${innerSurfaceClass}`}>
                      <div className={`text-[11px] font-semibold ${mutedTextClass}`}>GPA เทอม {selectedSemester}</div>
                      <div className={`text-xl font-extrabold tabular-nums ${accentTextClass}`}>{calculatedGpa}</div>
                    </div>
                    <div className={`px-4 py-2 rounded-xl text-right ${innerSurfaceClass}`}>
                      <div className={`text-[11px] font-semibold ${mutedTextClass}`}>GPAX สะสม ({cumulativeSummary.ca} นก.)</div>
                      <div className="text-xl font-extrabold tabular-nums text-emerald-500">{calculatedGpax}</div>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveCourse} className={`rounded-2xl p-4 space-y-3 ${innerSurfaceClass}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${accentTextClass}`}>
                      {editingCourseId ? "แก้ไขรายวิชา" : `+ เพิ่มรายวิชาในเทอม ${selectedSemester}`}
                    </span>
                    {editingCourseId && (
                      <button type="button" onClick={resetCourseForm} className={`text-xs font-semibold cursor-pointer ${mutedTextClass}`}>
                        ยกเลิก
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      placeholder="รหัสวิชา"
                      value={newCourseCode}
                      onChange={(e) => setNewCourseCode(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="ชื่อรายวิชา"
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      className={`sm:col-span-5 rounded-xl px-3 py-2 text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={newCourseCredits}
                      onChange={(e) => setNewCourseCredits(Number(e.target.value))}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <select
                      value={newCourseGrade}
                      onChange={(e) => setNewCourseGrade(e.target.value)}
                      className={`sm:col-span-1 rounded-xl px-2 py-2 text-sm font-bold ${accentTextClass} ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    >
                      {Object.keys(GRADE_POINTS).map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className={`sm:col-span-2 font-semibold text-xs sm:text-sm px-4 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                    >
                      {editingCourseId ? "บันทึก" : "+ เพิ่ม"}
                    </button>
                  </div>
                </form>

                {semesterCourses.length === 0 ? (
                  <div className={`text-sm text-center py-6 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                    ยังไม่มีรายวิชาในเทอม {selectedSemester} — เพิ่มรายวิชาด้านบนได้เลย
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {semesterCourses.map((course) => (
                      <div key={course.id} className={`rounded-xl p-4 flex items-center justify-between gap-3 transition ${innerSurfaceClass}`}>
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                                isDark
                                  ? "text-indigo-300 bg-indigo-950/70 border-indigo-800"
                                  : "text-[#0284C7] bg-sky-100/80 border-sky-200"
                              }`}
                            >
                              {course.code} ({getSubjectAbbr(course.name)})
                            </span>
                            <span className={`text-xs font-semibold ${mutedTextClass}`}>{course.credits} นก.</span>
                          </div>
                          <h3 className="text-sm font-bold mt-1.5">{course.name}</h3>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={course.grade}
                            onChange={(e) => handleUpdateGrade(course.id, e.target.value)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${accentTextClass} ${
                              isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                            }`}
                          >
                            {Object.keys(GRADE_POINTS).map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => startEditCourse(course)}
                            className={`text-xs font-medium px-2 py-1 rounded-lg cursor-pointer ${mutedTextClass}`}
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCourse(course.id)}
                            className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg cursor-pointer"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* What-if GPA & Cumulative GPAX */}
              <div className={`rounded-2xl p-6 space-y-5 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">What-if GPA &amp; GPAX Simulator ({selectedSemester})</h2>
                    <p className={`text-xs ${mutedTextClass}`}>
                      เลือกเกรดสมมติโดยไม่เขียนทับเกรดจริง • คำนวณทั้ง GPA เทอม {selectedSemester} และ GPAX สะสมรวมทุกเทอม
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetWhatIf}
                    className={`text-xs font-bold px-3.5 py-1.5 rounded-xl border transition cursor-pointer ${innerSurfaceClass}`}
                  >
                    รีเซ็ต
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>GPAX ปัจจุบัน</div>
                    <div className="text-2xl font-extrabold tabular-nums mt-1">{whatIfSummary.currentGpaxStr}</div>
                    <div className={`text-[11px] font-mono mt-0.5 ${mutedTextClass}`}>
                      เทอมนี้: {whatIfSummary.termCurrentGpaStr}
                    </div>
                  </div>

                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>GPAX ที่คาดการณ์</div>
                    <div className={`text-2xl font-extrabold tabular-nums mt-1 ${accentTextClass}`}>
                      {whatIfSummary.projectedGpaxStr}
                    </div>
                    <div className={`text-[11px] font-mono mt-0.5 ${mutedTextClass}`}>
                      เทอมนี้คาดการณ์: {whatIfSummary.termProjectedGpaStr}
                    </div>
                  </div>

                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>ส่วนต่าง GPAX (Diff)</div>
                    <div
                      className={`text-2xl font-extrabold tabular-nums mt-1 ${
                        whatIfSummary.isPositiveDiff ? "text-emerald-500" : "text-rose-500"
                      }`}
                    >
                      {whatIfSummary.diffGpaxStr}
                    </div>
                  </div>

                  <div className={`rounded-xl p-4 space-y-1.5 ${innerSurfaceClass}`}>
                    <label htmlFor="whatif-target-gpa" className={`text-xs font-semibold block ${mutedTextClass}`}>
                      GPAX เป้าหมาย
                    </label>
                    <input
                      id="whatif-target-gpa"
                      type="number"
                      step="0.01"
                      min="0"
                      max="5"
                      value={targetGpaInput}
                      onChange={(e) => setTargetGpaInput(e.target.value)}
                      className={`w-full rounded-lg px-2.5 py-1 text-sm font-mono font-bold ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <p
                      className={`text-[11px] font-semibold ${
                        whatIfSummary.targetImpossible ? "text-rose-500" : accentTextClass
                      }`}
                    >
                      {whatIfSummary.targetMessage}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {semesterCourses.map((c) => {
                    const nonGpa = isNonGpaGrade(c.grade);
                    return (
                      <div
                        key={`whatif_${c.id}`}
                        className={`rounded-xl p-3.5 flex items-center justify-between gap-3 ${innerSurfaceClass}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-mono font-bold ${accentTextClass}`}>{c.code}</span>
                            <span className={`text-xs ${mutedTextClass}`}>{c.credits} นก.</span>
                            <span className={`text-xs ${mutedTextClass}`}>• จริง: {c.grade}</span>
                          </div>
                          <p className="text-sm font-bold truncate mt-0.5">{c.name}</p>
                        </div>

                        {nonGpa ? (
                          <span className={`text-xs font-mono px-2.5 py-1 rounded-lg border shrink-0 ${mutedTextClass}`}>
                            ข้าม ({c.grade})
                          </span>
                        ) : (
                          <select
                            value={whatIfGrades[c.id] || c.grade}
                            onChange={(e) =>
                              setWhatIfGrades((prev) => ({
                                ...prev,
                                [c.id]: e.target.value,
                              }))
                            }
                            aria-label={`เกรดสมมติวิชา ${c.code}`}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold cursor-pointer shrink-0 ${accentTextClass} ${
                              isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                            }`}
                          >
                            {WHATIF_GRADE_OPTIONS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Course Score & Grade Target Calculator */}
              <div className={`rounded-2xl p-6 space-y-5 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">ตัวคำนวณคะแนนในวิชา</h2>
                    <p className={`text-xs ${mutedTextClass}`}>
                      บันทึกแยกตามรายวิชา • เว้นว่างคะแนนที่ได้ได้ถ้ายังไม่สอบ
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedCalcCourseId}
                      onChange={(e) => setSelectedCalcCourseId(e.target.value)}
                      aria-label="เลือกรายวิชาเพื่อคำนวณคะแนน"
                      className={`rounded-xl px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                        isDark ? "bg-[#0D1117] border border-[#30363D]" : "bg-slate-50 border border-slate-300"
                      }`}
                    >
                      {semesterCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleSendCalculatedGradeToWhatIf}
                      className={`text-xs font-bold px-3.5 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                    >
                      ส่งเกรด ({scoreCalcResult.currentProjectedGrade}) ไป What-if GPA
                    </button>
                  </div>
                </div>

                {!scoreCalcResult.isWeight100 && (
                  <div className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                    แจ้งเตือน: น้ำหนักรวมของหมวดคะแนนปัจจุบันอยู่ที่ <strong>{scoreCalcResult.totalWeight}%</strong> (ควรรวมกันให้ได้ 100%)
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>คะแนนสะสมปัจจุบัน</div>
                    <div className={`text-2xl font-extrabold tabular-nums mt-1 ${accentTextClass}`}>
                      {scoreCalcResult.accumulatedPct}%
                    </div>
                  </div>
                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>น้ำหนักรวม</div>
                    <div className="text-2xl font-extrabold tabular-nums mt-1">{scoreCalcResult.totalWeight}%</div>
                  </div>
                  <div className={`rounded-xl p-4 ${innerSurfaceClass}`}>
                    <div className={`text-xs font-semibold ${mutedTextClass}`}>เกรดเบื้องต้น</div>
                    <div className="text-2xl font-extrabold tabular-nums mt-1">{scoreCalcResult.currentProjectedGrade}</div>
                  </div>
                </div>

                <form onSubmit={handleAddScoreCategory} className={`rounded-xl p-4 space-y-3 ${innerSurfaceClass}`}>
                  <div className={`text-xs font-bold ${accentTextClass}`}>+ เพิ่มหมวดคะแนน</div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      placeholder="ชื่อหมวด (เช่น Quiz, Midterm, Final)"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      className={`sm:col-span-4 rounded-xl px-3 py-2 text-xs sm:text-sm ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="น้ำหนัก %"
                      value={catWeight}
                      onChange={(e) => setCatWeight(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="คะแนนเต็ม"
                      value={catMaxScore}
                      onChange={(e) => setCatMaxScore(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="คะแนนที่ได้ (เว้นว่างได้)"
                      value={catEarnedScore}
                      onChange={(e) => setCatEarnedScore(e.target.value)}
                      className={`sm:col-span-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono ${
                        isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                      }`}
                    />
                    <button
                      type="submit"
                      className={`sm:col-span-2 font-semibold text-xs sm:text-sm px-4 py-2 rounded-xl transition cursor-pointer ${accentBtnClass}`}
                    >
                      + เพิ่มหมวด
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {activeCalcCategories.length === 0 ? (
                    <p className={`text-xs text-center py-4 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                      ยังไม่มีหมวดคะแนนในวิชานี้ — เพิ่มหมวดคะแนนด้านบนได้เลย
                    </p>
                  ) : (
                    activeCalcCategories.map((cat) => (
                      <div
                        key={cat.id}
                        className={`rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${innerSurfaceClass}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-bold">{cat.name}</span>
                          <span className={`text-xs font-mono ${mutedTextClass}`}>
                            ({cat.weight}% • เต็ม {cat.maxScore})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            placeholder="ยังไม่สอบ"
                            value={cat.earnedScore === null ? "" : String(cat.earnedScore)}
                            onChange={(e) => handleUpdateEarnedScore(cat.id, e.target.value)}
                            aria-label={`คะแนนที่ได้ของ ${cat.name}`}
                            className={`w-28 rounded-lg px-2.5 py-1 text-xs font-mono font-bold ${
                              isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteScoreCategory(cat.id)}
                            className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg cursor-pointer"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className={`rounded-xl p-4 space-y-2.5 ${innerSurfaceClass}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">เกณฑ์ตัดเกรด (แก้ไขได้)</span>
                    <button
                      type="button"
                      onClick={() => setCutoffs(DEFAULT_CUTOFFS)}
                      className={`text-xs hover:underline cursor-pointer ${accentTextClass}`}
                    >
                      คืนค่าเริ่มต้น
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {TARGET_GRADE_ORDER.map((gKey) => (
                      <div key={gKey} className="space-y-1">
                        <label className={`text-[11px] font-mono font-bold block ${mutedTextClass}`}>{gKey} ≥</label>
                        <input
                          type="number"
                          value={cutoffs[gKey]}
                          onChange={(e) =>
                            setCutoffs((prev) => ({
                              ...prev,
                              [gKey]: Number(e.target.value) || 0,
                            }))
                          }
                          className={`w-full rounded-lg px-2 py-1 text-xs font-mono font-bold ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className={`border-b ${isDark ? "border-[#30363D] text-[#8B949E]" : "border-slate-200 text-slate-600"}`}>
                        <th className="py-2 px-3">เกรด</th>
                        <th className="py-2 px-3">เกณฑ์ขั้นต่ำ</th>
                        <th className="py-2 px-3">คะแนนที่ต้องทำเพิ่มในหมวดที่เหลือ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scoreCalcResult.gradeRows.map((row) => (
                        <tr
                          key={row.grade}
                          className={`border-b last:border-b-0 ${isDark ? "border-[#30363D]/60" : "border-slate-100"}`}
                        >
                          <td className="py-2.5 px-3 font-mono font-extrabold">{row.grade}</td>
                          <td className="py-2.5 px-3 font-mono">{row.thresholdPct}%</td>
                          <td className="py-2.5 px-3 font-semibold">
                            {row.statusType === "passed" && (
                              <span className="text-emerald-500 font-bold">ผ่านแล้ว</span>
                            )}
                            {row.statusType === "impossible" && (
                              <span className="text-rose-500 font-bold">เป็นไปไม่ได้</span>
                            )}
                            {row.statusType === "achievable" && (
                              <span className={accentTextClass}>{row.neededPointsText}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= STUDY HUB TAB (NOTES, CODE SNIPPETS & FLASHCARDS) ================= */}
          {activeTab === "studyhub" && (
            <div key="studyhub" className="space-y-6 animate-tab-panel">
              {/* Course Selector for Study Hub */}
              <div className={`rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 ${cardClass}`}>
                <div>
                  <h2 className="text-lg font-bold">Study Hub — คลังสรุป โค้ด และแฟลชการ์ดแยกวิชา</h2>
                  <p className={`text-xs ${mutedTextClass}`}>เลือกวิชาเพื่อจดโน้ต เก็บโค้ดตัวอย่าง และทบทวนก่อนสอบ</p>
                </div>

                <select
                  value={studyHubCourse}
                  onChange={(e) => setStudyHubCourse(e.target.value)}
                  aria-label="เลือกวิชาใน Study Hub"
                  className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-mono font-bold cursor-pointer ${
                    isDark ? "bg-[#0D1117] border border-[#30363D]" : "bg-slate-50 border border-slate-300"
                  }`}
                >
                  {courseOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Feature 2: Per-Course Notes & Code Snippet Vault */}
                <div className="lg:col-span-7 space-y-6">
                  <div className={`rounded-2xl p-5 sm:p-6 space-y-3 ${cardClass}`}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">
                        สรุปบทเรียนประจำวิชา <span className={accentTextClass}>{studyHubCourse}</span>
                      </h3>
                      <span className={`text-[11px] font-mono ${mutedTextClass}`}>Auto-saved</span>
                    </div>
                    <textarea
                      rows={5}
                      placeholder={`จดสรุปเนื้อหาสำคัญของวิชา ${studyHubCourse} ที่นี่...`}
                      value={courseNotesMap[studyHubCourse] || ""}
                      onChange={(e) =>
                        setCourseNotesMap((prev) => ({
                          ...prev,
                          [studyHubCourse]: e.target.value,
                        }))
                      }
                      className={`w-full rounded-xl p-3.5 text-sm leading-relaxed focus:outline-none ${innerSurfaceClass}`}
                    />
                  </div>

                  {/* Code Snippet Vault */}
                  <div className={`rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                    <h3 className="text-base font-bold">
                      Code Snippet Vault <span className={`text-xs font-mono ${accentTextClass}`}>({studyHubCourse})</span>
                    </h3>

                    <form onSubmit={handleAddSnippet} className={`rounded-xl p-4 space-y-2.5 ${innerSurfaceClass}`}>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          placeholder="ชื่อโค้ด เช่น Java OOP Class, HTML Form"
                          value={snipTitle}
                          onChange={(e) => setSnipTitle(e.target.value)}
                          className={`sm:col-span-7 rounded-lg px-3 py-1.5 text-xs ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        />
                        <select
                          value={snipLang}
                          onChange={(e) => setSnipLang(e.target.value)}
                          className={`sm:col-span-3 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold ${
                            isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                          }`}
                        >
                          <option value="Java">Java</option>
                          <option value="HTML/CSS">HTML/CSS</option>
                          <option value="JS/TS">JS/TS</option>
                          <option value="SQL">SQL</option>
                          <option value="CLI">CLI</option>
                        </select>
                        <button
                          type="submit"
                          className={`sm:col-span-2 text-xs font-bold py-1.5 px-3 rounded-lg cursor-pointer ${accentBtnClass}`}
                        >
                          + เก็บโค้ด
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        placeholder="วางโค้ดตัวอย่างที่ต้องการเก็บไว้ทบทวน..."
                        value={snipCode}
                        onChange={(e) => setSnipCode(e.target.value)}
                        className={`w-full rounded-lg p-3 font-mono text-xs focus:outline-none ${
                          isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                        }`}
                      />
                    </form>

                    <div className="space-y-3">
                      {courseSnippets.length === 0 ? (
                        <p className={`text-xs text-center py-5 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                          ยังไม่มี Code Snippet ในวิชา {studyHubCourse}
                        </p>
                      ) : (
                        courseSnippets.map((snip) => (
                          <div key={snip.id} className="rounded-xl overflow-hidden border border-slate-700 bg-[#0F172A] text-slate-100">
                            <div className="px-3.5 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-[#38BDF8]">
                                  {snip.language}
                                </span>
                                <span className="text-xs font-bold truncate">{snip.title}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleCopySnippet(snip.id, snip.code)}
                                  className="text-[11px] font-mono font-bold px-2.5 py-1 rounded bg-[#0284C7] hover:bg-sky-500 text-white cursor-pointer"
                                >
                                  {copiedSnippetId === snip.id ? "Copied ✓" : "Copy"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSnippet(snip.id)}
                                  className="text-xs text-slate-400 hover:text-rose-400 px-1.5 cursor-pointer"
                                >
                                  ลบ
                                </button>
                              </div>
                            </div>
                            <pre className="p-3.5 text-xs font-mono overflow-x-auto leading-relaxed text-sky-100">
                              <code>{snip.code}</code>
                            </pre>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Feature 4: Quick Flashcards / Active Recall */}
                <div className="lg:col-span-5 space-y-6">
                  <div className={`rounded-2xl p-5 sm:p-6 space-y-4 ${cardClass}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">Flashcards / Active Recall</h3>
                        <p className={`text-xs ${mutedTextClass}`}>
                          จำได้แล้ว {masteredFcCount}/{totalFcCount} ใบ ({studyHubCourse})
                        </p>
                      </div>
                      <div className={`flex gap-1 p-1 rounded-xl border ${innerSurfaceClass}`}>
                        <button
                          type="button"
                          onClick={() => setFcFilterMode("all")}
                          className={`text-[11px] font-bold px-2 py-1 rounded-lg cursor-pointer ${
                            fcFilterMode === "all" ? pillActiveClass : mutedTextClass
                          }`}
                        >
                          ทั้งหมด
                        </button>
                        <button
                          type="button"
                          onClick={() => setFcFilterMode("unmastered")}
                          className={`text-[11px] font-bold px-2 py-1 rounded-lg cursor-pointer ${
                            fcFilterMode === "unmastered" ? pillActiveClass : mutedTextClass
                          }`}
                        >
                          ยังไม่แม่น
                        </button>
                      </div>
                    </div>

                    {activeFlashcard ? (
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => setFcFlipped((f) => !f)}
                          className={`w-full min-h-[170px] rounded-2xl p-5 text-left flex flex-col justify-between transition cursor-pointer border ${
                            fcFlipped
                              ? isDark
                                ? "bg-indigo-950/50 border-indigo-600"
                                : "bg-sky-50 border-[#0284C7]"
                              : innerSurfaceClass
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className={`text-[11px] font-mono font-bold ${accentTextClass}`}>
                              {fcFlipped ? "ANSWER (คลิกเพื่อพลิกกลับ)" : "QUESTION (คลิกเพื่อดูเฉลย)"}
                            </span>
                            <span className={`text-[11px] font-mono ${mutedTextClass}`}>
                              {(fcIndex % courseFlashcards.length) + 1}/{courseFlashcards.length}
                            </span>
                          </div>

                          <p className="text-sm sm:text-base font-bold leading-relaxed my-3">
                            {fcFlipped ? activeFlashcard.answer : activeFlashcard.question}
                          </p>

                          <div className="flex items-center justify-between w-full text-[11px]">
                            <span className={activeFlashcard.mastered ? "text-emerald-500 font-bold" : mutedTextClass}>
                              {activeFlashcard.mastered ? "✓ จำได้แล้ว" : "• กำลังทบทวน"}
                            </span>
                            <span className={mutedTextClass}>Tap to flip</span>
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleMarkFlashcard(activeFlashcard.id, false)}
                              className={`text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer ${innerSurfaceClass}`}
                            >
                              ทบทวนซ้ำ
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkFlashcard(activeFlashcard.id, true)}
                              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                            >
                              ✓ จำได้แล้ว
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setFcFlipped(false);
                                setFcIndex((i) => (i - 1 + courseFlashcards.length) % courseFlashcards.length);
                              }}
                              className={`text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer ${innerSurfaceClass}`}
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFcFlipped(false);
                                setFcIndex((i) => (i + 1) % courseFlashcards.length);
                              }}
                              className={`text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer ${innerSurfaceClass}`}
                            >
                              →
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFlashcard(activeFlashcard.id)}
                              className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1.5 cursor-pointer"
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className={`text-xs text-center py-8 rounded-xl border border-dashed ${innerSurfaceClass} ${mutedTextClass}`}>
                        ไม่มีการ์ดคำถามในหมวดนี้ — เพิ่มการ์ดใหม่ด้านล่างได้เลย
                      </div>
                    )}

                    <form onSubmit={handleAddFlashcard} className={`rounded-xl p-3.5 space-y-2.5 ${innerSurfaceClass}`}>
                      <div className={`text-xs font-bold ${accentTextClass}`}>+ สร้าง Flashcard ใหม่ ({studyHubCourse})</div>
                      <input
                        type="text"
                        placeholder="คำถาม / คำศัพท์ / โจทย์สั้น..."
                        value={fcQuestion}
                        onChange={(e) => setFcQuestion(e.target.value)}
                        className={`w-full rounded-lg px-3 py-1.5 text-xs ${
                          isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                        }`}
                      />
                      <textarea
                        rows={2}
                        placeholder="คำตอบ / เฉลย..."
                        value={fcAnswer}
                        onChange={(e) => setFcAnswer(e.target.value)}
                        className={`w-full rounded-lg px-3 py-1.5 text-xs ${
                          isDark ? "bg-[#161B22] border border-[#30363D]" : "bg-white border border-slate-300"
                        }`}
                      />
                      <button
                        type="submit"
                        className={`w-full text-xs font-bold py-2 rounded-lg cursor-pointer ${accentBtnClass}`}
                      >
                        + เพิ่ม Flashcard
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT RAIL: Dev Scratchpad & Beats Mini Control */}
        {!zenMode && (
          <aside className="hidden 2xl:flex flex-col gap-4 w-60 shrink-0 sticky top-22">
            <div className={`rounded-2xl p-4 space-y-2.5 ${cardClass}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold tracking-wider uppercase opacity-70">
                  DEV // SCRATCHPAD
                </span>
                <button
                  type="button"
                  onClick={() => setSideScratchpad("")}
                  className={`text-[10px] font-mono hover:underline cursor-pointer ${mutedTextClass}`}
                >
                  Clear
                </button>
              </div>
              <textarea
                rows={8}
                value={sideScratchpad}
                onChange={(e) => setSideScratchpad(e.target.value)}
                placeholder="// จดโค้ดหรือไอเดียสั้นๆ..."
                className={`w-full rounded-xl p-2.5 font-mono text-xs leading-relaxed focus:outline-none resize-none ${innerSurfaceClass}`}
              />
            </div>

            <div className={`rounded-2xl p-4 space-y-3 ${cardClass}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold tracking-wider uppercase opacity-70">
                  AUDIO // DECK
                </span>
                <span className="text-[10px] font-mono text-[#0284C7] font-bold">{activeTrack.bpmLabel}</span>
              </div>
              <p className="text-xs font-bold truncate">{activeTrack.title}</p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMusicMode("ambient");
                    setIsPlayingMusic((p) => !p);
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer ${accentBtnClass}`}
                >
                  {isPlayingMusic ? "⏸ STOP" : "▶ PLAY"}
                </button>
                <button
                  type="button"
                  onClick={() => setTrackIndex((i) => (i + 1) % AMBIENT_TRACKS.length)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer ${innerSurfaceClass}`}
                >
                  ⏭
                </button>
              </div>
            </div>

            {nearestExam && (
              <div className={`rounded-2xl p-4 space-y-1.5 ${cardClass}`}>
                <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-amber-500 block">
                  NEXT // EXAM
                </span>
                <p className="text-sm font-extrabold font-mono">{nearestExam.courseCode}</p>
                <p className={`text-xs truncate ${mutedTextClass}`}>{nearestExam.courseName}</p>
                <div className="pt-1 flex items-center justify-between font-mono text-xs">
                  <span>{nearestExam.date}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 font-bold">
                    T-{nearestExam.daysLeft}d
                  </span>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Scroll-to-Top Button */}
      <button
        type="button"
        onClick={scrollToTopSmooth}
        aria-label="เลื่อนกลับขึ้นด้านบน"
        className={`fixed bottom-6 right-6 z-30 bg-[#0F172A] hover:bg-[#0284C7] text-[#38BDF8] hover:text-white border border-slate-700 shadow-lg rounded-2xl px-3.5 py-2.5 font-mono text-xs font-bold transition-all duration-300 cursor-pointer ${
          showScrollTop ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        ↑ TOP
      </button>

      {/* Footer */}
      <footer className={`py-5 mt-8 transition-colors ${headerClass}`}>
        <div className={`max-w-[1600px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between text-xs gap-2 ${mutedTextClass}`}>
          <div>
            © 2026 <strong>SmartStudy • PakinDevX</strong>
          </div>
          <div className="font-mono text-[11px]">
            Theme: {isDark ? "Dark" : "Light"} • Asia/Bangkok
          </div>
        </div>
      </footer>
    </div>
  );
}