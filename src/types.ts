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
  createdAt: string;
  updatedAt: string;
};

export type ExamCountdown = {
  title: string;
  targetDate: string;
  updatedAt: string;
};

export type AppData = {
  version: 1;
  books: Book[];
  entries: ProgressEntry[];
  examCountdown: ExamCountdown;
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
