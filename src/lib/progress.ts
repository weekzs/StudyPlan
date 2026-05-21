import type {
  AppData,
  Book,
  BookStats,
  DailyPlan,
  ExamCountdown,
  MutationResult,
  ProgressEntry,
} from "../types";
import { addDays, todayString } from "./date";

export const BOOK_COLORS = [
  { name: "青绿", solid: "#159A74", soft: "#E4F7EF", text: "#0D6F54", border: "#8CD8BE" },
  { name: "珊瑚", solid: "#E45B44", soft: "#FDEAE5", text: "#A83927", border: "#F3A493" },
  { name: "海蓝", solid: "#3678D6", soft: "#E7F0FF", text: "#2459A5", border: "#9CBEEE" },
  { name: "葡萄", solid: "#7E5AC8", soft: "#EFEAFC", text: "#5A3C9B", border: "#B7A4E6" },
  { name: "金杏", solid: "#C88A12", soft: "#FFF4D7", text: "#8A5D0A", border: "#EACB78" },
  { name: "莓红", solid: "#C74572", soft: "#FBE7EF", text: "#913051", border: "#EDA6BF" },
  { name: "松绿", solid: "#4B8B3B", soft: "#EAF6E7", text: "#326626", border: "#A4D296" },
  { name: "靛蓝", solid: "#5667D8", soft: "#EAEDFF", text: "#3C49A6", border: "#A8B1F0" },
];

export function createEmptyData(): AppData {
  return {
    version: 3,
    books: [],
    entries: [],
    examCountdown: createDefaultExamCountdown(),
    dailyPlans: [],
  };
}

export function createDefaultExamCountdown(): ExamCountdown {
  return {
    title: "2027 考研初试",
    targetDate: "2026-12-19",
    updatedAt: new Date().toISOString(),
  };
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }

  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function normalizePage(value: number): number {
  return Math.max(0, Math.floor(value));
}

export function getBookColor(book: Book) {
  return BOOK_COLORS[book.colorIndex % BOOK_COLORS.length];
}

export function getBookEntries(entries: ProgressEntry[], bookId: string): ProgressEntry[] {
  return entries
    .filter((entry) => entry.bookId === bookId)
    .slice()
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function getPreviousEntry(
  entries: ProgressEntry[],
  bookId: string,
  date: string,
): ProgressEntry | null {
  const previous = getBookEntries(entries, bookId).filter((entry) => entry.date < date);
  return previous.at(-1) ?? null;
}

export function getNextEntry(
  entries: ProgressEntry[],
  bookId: string,
  date: string,
): ProgressEntry | null {
  return getBookEntries(entries, bookId).find((entry) => entry.date > date) ?? null;
}

export function getLatestEntry(entries: ProgressEntry[], bookId: string): ProgressEntry | null {
  return getBookEntries(entries, bookId).at(-1) ?? null;
}

function getFirstCompletionDate(book: Book, entries: ProgressEntry[]): string | null {
  return (
    getBookEntries(entries, book.id).find((entry) => entry.page >= book.totalPages)?.date ?? null
  );
}

export function getBookStats(
  book: Book,
  entries: ProgressEntry[],
  today = todayString(),
): BookStats {
  const bookEntries = getBookEntries(entries, book.id);
  const latestEntry = bookEntries.at(-1) ?? null;
  const todayEntry = bookEntries.find((entry) => entry.date === today) ?? null;
  const currentPage = Math.min(latestEntry?.page ?? 0, book.totalPages);
  const remainingPages = Math.max(book.totalPages - currentPage, 0);
  const isComplete = remainingPages === 0;
  const actualCompletionDate = isComplete ? getFirstCompletionDate(book, entries) ?? today : null;
  const todayPages = todayEntry?.dailyPages ?? 0;
  const projectedDays =
    !isComplete && todayPages > 0 ? Math.ceil(remainingPages / todayPages) : null;
  const completionDate = isComplete
    ? actualCompletionDate
    : projectedDays !== null
      ? addDays(today, projectedDays)
      : null;
  const activeDays = bookEntries.filter((entry) => entry.dailyPages > 0).length;
  const totalPagesRead = bookEntries.reduce((sum, entry) => sum + Math.max(entry.dailyPages, 0), 0);

  return {
    book,
    currentPage,
    progressPercent: book.totalPages > 0 ? Math.round((currentPage / book.totalPages) * 100) : 0,
    remainingPages,
    todayPages,
    todayEntry,
    latestEntry,
    isComplete,
    projectedDays,
    completionDate,
    completionKind: isComplete ? "actual" : completionDate ? "projected" : null,
    averageDailyPages: activeDays > 0 ? Math.round(totalPagesRead / activeDays) : 0,
  };
}

export function addBook(data: AppData, title: string, totalPages: number): MutationResult {
  const trimmedTitle = title.trim();
  const normalizedTotalPages = normalizePage(totalPages);

  if (!trimmedTitle) {
    return { ok: false, message: "请输入书名或科目名。" };
  }

  if (normalizedTotalPages <= 0) {
    return { ok: false, message: "总页数必须大于 0。" };
  }

  const now = new Date().toISOString();
  const book: Book = {
    id: createId("book"),
    title: trimmedTitle,
    totalPages: normalizedTotalPages,
    colorIndex: data.books.length % BOOK_COLORS.length,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      books: [...data.books, book],
    },
  };
}

export function updateBook(
  data: AppData,
  bookId: string,
  title: string,
  totalPages: number,
): MutationResult {
  const book = data.books.find((item) => item.id === bookId);

  if (!book) {
    return { ok: false, message: "没有找到这本书。" };
  }

  const trimmedTitle = title.trim();
  const normalizedTotalPages = normalizePage(totalPages);
  const currentPage = getLatestEntry(data.entries, bookId)?.page ?? 0;

  if (!trimmedTitle) {
    return { ok: false, message: "请输入书名或科目名。" };
  }

  if (normalizedTotalPages <= 0) {
    return { ok: false, message: "总页数必须大于 0。" };
  }

  if (normalizedTotalPages < currentPage) {
    return { ok: false, message: `总页数不能小于当前已读页 ${currentPage}。` };
  }

  return {
    ok: true,
    data: {
      ...data,
      books: data.books.map((item) =>
        item.id === bookId
          ? {
              ...item,
              title: trimmedTitle,
              totalPages: normalizedTotalPages,
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    },
  };
}

export function deleteBook(data: AppData, bookId: string): AppData {
  return {
    ...data,
    books: data.books.filter((book) => book.id !== bookId),
    entries: data.entries.filter((entry) => entry.bookId !== bookId),
    dailyPlans: data.dailyPlans.map((plan) =>
      plan.bookId === bookId
        ? {
            ...plan,
            bookId: null,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
  };
}

export function getPlansForDate(plans: DailyPlan[], date: string): DailyPlan[] {
  return plans
    .filter((plan) => plan.date === date)
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

function normalizePlanBookId(data: AppData, bookId: string | null): string | null {
  if (!bookId) {
    return null;
  }

  return data.books.some((book) => book.id === bookId) ? bookId : null;
}

export function addDailyPlan(
  data: AppData,
  date: string,
  title: string,
  bookId: string | null,
): MutationResult {
  const trimmedTitle = title.trim();

  if (!date) {
    return { ok: false, message: "请选择计划日期。" };
  }

  if (!trimmedTitle) {
    return { ok: false, message: "请输入计划内容。" };
  }

  const now = new Date().toISOString();
  const plan: DailyPlan = {
    id: createId("plan"),
    date,
    title: trimmedTitle,
    bookId: normalizePlanBookId(data, bookId),
    isDone: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      dailyPlans: [...data.dailyPlans, plan],
    },
  };
}

export function updateDailyPlan(
  data: AppData,
  planId: string,
  title: string,
  bookId: string | null,
): MutationResult {
  const trimmedTitle = title.trim();

  if (!data.dailyPlans.some((plan) => plan.id === planId)) {
    return { ok: false, message: "没有找到这条计划。" };
  }

  if (!trimmedTitle) {
    return { ok: false, message: "请输入计划内容。" };
  }

  return {
    ok: true,
    data: {
      ...data,
      dailyPlans: data.dailyPlans.map((plan) =>
        plan.id === planId
          ? {
              ...plan,
              title: trimmedTitle,
              bookId: normalizePlanBookId(data, bookId),
              updatedAt: new Date().toISOString(),
            }
          : plan,
      ),
    },
  };
}

export function toggleDailyPlan(data: AppData, planId: string): AppData {
  return {
    ...data,
    dailyPlans: data.dailyPlans.map((plan) =>
      plan.id === planId
        ? {
            ...plan,
            isDone: !plan.isDone,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
  };
}

export function deleteDailyPlan(data: AppData, planId: string): AppData {
  return {
    ...data,
    dailyPlans: data.dailyPlans.filter((plan) => plan.id !== planId),
  };
}

export function upsertProgressEntry(
  data: AppData,
  bookId: string,
  date: string,
  page: number,
  manualDailyPages?: number | null,
): MutationResult {
  const book = data.books.find((item) => item.id === bookId);

  if (!book) {
    return { ok: false, message: "没有找到这本书。" };
  }

  const normalizedPage = normalizePage(page);
  const previousEntry = getPreviousEntry(data.entries, bookId, date);
  const nextEntry = getNextEntry(data.entries, bookId, date);
  const previousPage = previousEntry?.page ?? 0;
  const hasManualDailyPages =
    manualDailyPages !== null &&
    manualDailyPages !== undefined &&
    Number.isFinite(manualDailyPages);
  const normalizedManualDailyPages = hasManualDailyPages
    ? normalizePage(manualDailyPages as number)
    : null;

  if (!date) {
    return { ok: false, message: "请选择记录日期。" };
  }

  if (normalizedPage > book.totalPages) {
    return { ok: false, message: `当前页不能超过总页数 ${book.totalPages}。` };
  }

  if (normalizedPage < previousPage) {
    return {
      ok: false,
      message: `当前页不能低于上一次记录的 ${previousPage} 页。`,
    };
  }

  if (nextEntry && normalizedPage > nextEntry.page) {
    return {
      ok: false,
      message: `当前页不能高于下一次记录的 ${nextEntry.page} 页。`,
    };
  }

  if (hasManualDailyPages && (manualDailyPages as number) < 0) {
    return {
      ok: false,
      message: "今天实际新增不能小于 0。",
    };
  }

  if (normalizedManualDailyPages !== null && normalizedManualDailyPages > normalizedPage) {
    return {
      ok: false,
      message: "今天实际新增不能大于当前页码。",
    };
  }

  const now = new Date().toISOString();
  const existingEntry = data.entries.find((entry) => entry.bookId === bookId && entry.date === date);
  const dailyPages =
    normalizedManualDailyPages !== null ? normalizedManualDailyPages : normalizedPage - previousPage;
  const nextEntryValue: ProgressEntry = {
    id: existingEntry?.id ?? createId("entry"),
    bookId,
    date,
    page: normalizedPage,
    dailyPages,
    dailyPagesMode: normalizedManualDailyPages !== null ? "manual" : "auto",
    manualDailyPages: normalizedManualDailyPages ?? undefined,
    baselinePage:
      normalizedManualDailyPages !== null
        ? Math.max(normalizedPage - normalizedManualDailyPages, 0)
        : previousPage,
    createdAt: existingEntry?.createdAt ?? now,
    updatedAt: now,
  };

  const entriesWithoutCurrent = data.entries.filter(
    (entry) => !(entry.bookId === bookId && entry.date === date),
  );

  const nextEntries = recomputeBookDailyPages([...entriesWithoutCurrent, nextEntryValue], bookId);

  return {
    ok: true,
    data: {
      ...data,
      entries: nextEntries,
      books: data.books.map((item) =>
        item.id === bookId ? { ...item, updatedAt: now } : item,
      ),
    },
  };
}

export function deleteProgressEntry(data: AppData, entryId: string): AppData {
  const entry = data.entries.find((item) => item.id === entryId);
  if (!entry) {
    return data;
  }

  return {
    ...data,
    entries: recomputeBookDailyPages(
      data.entries.filter((item) => item.id !== entryId),
      entry.bookId,
    ),
  };
}

function recomputeBookDailyPages(entries: ProgressEntry[], bookId: string): ProgressEntry[] {
  const targetEntries = getBookEntries(entries, bookId);
  let previousPage = 0;

  const recomputed = targetEntries.map((entry) => {
    const isManual = entry.dailyPagesMode === "manual";
    const dailyPages = isManual
      ? normalizePage(entry.manualDailyPages ?? entry.dailyPages)
      : entry.page - previousPage;
    const baselinePage = isManual ? Math.max(entry.page - dailyPages, 0) : previousPage;
    const dailyPagesMode: ProgressEntry["dailyPagesMode"] = isManual ? "manual" : "auto";
    previousPage = entry.page;
    return {
      ...entry,
      dailyPages,
      dailyPagesMode,
      manualDailyPages: isManual ? dailyPages : undefined,
      baselinePage,
    };
  });

  const recomputedById = new Map(recomputed.map((entry) => [entry.id, entry]));

  return entries
    .map((entry) => recomputedById.get(entry.id) ?? entry)
    .sort((left, right) => left.date.localeCompare(right.date));
}
