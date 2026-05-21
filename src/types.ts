export type Book = {
  id: string;
  title: string;
  totalPages: number;
  colorIndex: number;
  createdAt: string;
  updatedAt: string;
};

export type ProgressEntry = {
  id: string;
  bookId: string;
  date: string;
  page: number;
  dailyPages: number;
  dailyPagesMode: "auto" | "manual";
  manualDailyPages?: number;
  baselinePage?: number;
  createdAt: string;
  updatedAt: string;
};

export type ExamCountdown = {
  title: string;
  targetDate: string;
  updatedAt: string;
};

export type DailyPlan = {
  id: string;
  date: string;
  title: string;
  bookId: string | null;
  isDone: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RecurringPlan = {
  id: string;
  title: string;
  bookId: string | null;
  isActive: boolean;
  startDate: string;
  endedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RecurringPlanLog = {
  id: string;
  recurringPlanId: string;
  date: string;
  isDone: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StudyNote = {
  id: string;
  title: string;
  body: string;
  colorIndex: number;
  createdAt: string;
  updatedAt: string;
};

export type AppData = {
  version: 4;
  books: Book[];
  entries: ProgressEntry[];
  examCountdown: ExamCountdown;
  dailyPlans: DailyPlan[];
  recurringPlans: RecurringPlan[];
  recurringPlanLogs: RecurringPlanLog[];
  notes: StudyNote[];
};

export type BookStats = {
  book: Book;
  currentPage: number;
  progressPercent: number;
  remainingPages: number;
  todayPages: number;
  todayEntry: ProgressEntry | null;
  latestEntry: ProgressEntry | null;
  isComplete: boolean;
  projectedDays: number | null;
  completionDate: string | null;
  completionKind: "actual" | "projected" | null;
  averageDailyPages: number;
};

export type MutationResult =
  | { ok: true; data: AppData }
  | { ok: false; message: string };
