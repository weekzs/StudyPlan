import type {
  AppData,
  Book,
  BookRound,
  BookPeriodRange,
  BookPeriodStats,
  BookStats,
  DailyPlan,
  ExamCountdown,
  MutationResult,
  ProgressEntry,
  RecurringPlan,
  RecurringPlanLog,
  RoundGoal,
  StudyAsset,
  StudyDay,
  StudyNote,
  StudyRecord,
  StudySummary,
} from "../types";
import { addDays, daysBetween, daysUntil, startOfMonth, startOfWeek, todayString } from "./date";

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

export const NOTE_COLORS = [
  { name: "薄荷", bg: "#F0FDF4", border: "#BBF7D0", dot: "#16A34A" },
  { name: "湖蓝", bg: "#EFF6FF", border: "#BFDBFE", dot: "#2563EB" },
  { name: "暖杏", bg: "#FFF7ED", border: "#FED7AA", dot: "#EA580C" },
  { name: "淡紫", bg: "#F5F3FF", border: "#DDD6FE", dot: "#7C3AED" },
];

export function createEmptyData(): AppData {
  return {
    version: 10,
    revision: 0,
    books: [],
    entries: [],
    examCountdown: createDefaultExamCountdown(),
    dailyPlans: [],
    recurringPlans: [],
    recurringPlanLogs: [],
    notes: [],
    roundGoals: [],
    studyAssets: [],
    studyRecords: [],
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
    .sort((left, right) => {
      // 先按轮次升序，同轮按日期升序
      if (left.round !== right.round) return left.round - right.round;
      return left.date.localeCompare(right.date);
    });
}

/** 取该书指定轮次的全部记录，按日期升序。 */
export function getBookRoundEntries(
  entries: ProgressEntry[],
  bookId: string,
  round: number,
): ProgressEntry[] {
  return entries
    .filter((entry) => entry.bookId === bookId && entry.round === round)
    .slice()
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function getPreviousEntry(
  entries: ProgressEntry[],
  bookId: string,
  date: string,
  round: number,
): ProgressEntry | null {
  const previous = getBookRoundEntries(entries, bookId, round).filter(
    (entry) => entry.date < date,
  );
  return previous.at(-1) ?? null;
}

export function getNextEntry(
  entries: ProgressEntry[],
  bookId: string,
  date: string,
  round: number,
): ProgressEntry | null {
  return (
    getBookRoundEntries(entries, bookId, round).find((entry) => entry.date > date) ?? null
  );
}

export function getLatestEntry(entries: ProgressEntry[], bookId: string): ProgressEntry | null {
  return getBookEntries(entries, bookId).at(-1) ?? null;
}

/** 取当前轮次的最后一条记录（用于显示"当前页"）。 */
export function getLatestEntryForRound(
  entries: ProgressEntry[],
  bookId: string,
  round: number,
): ProgressEntry | null {
  return getBookRoundEntries(entries, bookId, round).at(-1) ?? null;
}

function getFirstCompletionDate(
  book: Book,
  entries: ProgressEntry[],
  round: number,
): string | null {
  return (
    getBookRoundEntries(entries, book.id, round).find(
      (entry) => entry.page >= book.totalPages,
    )?.date ?? null
  );
}

/** 汇总每一轮的开始日、结束日、是否完成、活跃天数。 */
export function summarizeBookRounds(book: Book, entries: ProgressEntry[]): BookRound[] {
  const all = getBookEntries(entries, book.id);
  if (all.length === 0) {
    return [
      {
        round: book.currentRound,
        startDate: null,
        endDate: null,
        isComplete: false,
        maxPage: 0,
        activeDays: 0,
      },
    ];
  }

  const byRound = new Map<number, ProgressEntry[]>();
  for (const entry of all) {
    const list = byRound.get(entry.round) ?? [];
    list.push(entry);
    byRound.set(entry.round, list);
  }

  // 包含从未记录但已开启的轮次
  const maxRound = Math.max(book.currentRound, ...byRound.keys());
  const summaries: BookRound[] = [];
  for (let round = 1; round <= maxRound; round += 1) {
    const list = byRound.get(round) ?? [];
    const sorted = list.slice().sort((a, b) => a.date.localeCompare(b.date));
    const maxPage = sorted.reduce((acc, e) => Math.max(acc, e.page), 0);
    const isComplete = maxPage >= book.totalPages;
    const completionEntry = sorted.find((e) => e.page >= book.totalPages);
    const activeDays = sorted.filter((e) => e.dailyPages > 0).length;
    summaries.push({
      round,
      startDate: sorted[0]?.date ?? null,
      endDate: isComplete
        ? completionEntry?.date ?? sorted.at(-1)?.date ?? null
        : sorted.at(-1)?.date ?? null,
      isComplete,
      maxPage,
      activeDays,
    });
  }

  return summaries;
}

/** 把所有数据按日期聚合成"每日学习快照"，按日期升序。
 *  注意：只统计有"学习量"的记录（dailyPages > 0），录入但没看的（首次添加书的初始页码）不算学习日。 */
export function getStudyDays(data: AppData): StudyDay[] {
  // 收集所有出现过的日期（有阅读量、计划、或习惯活动的日期）
  const dateSet = new Set<string>();
  for (const entry of data.entries) {
    if (entry.dailyPages > 0) dateSet.add(entry.date);
  }
  for (const plan of data.dailyPlans) dateSet.add(plan.date);
  for (const log of data.recurringPlanLogs) dateSet.add(log.date);

  const dates = Array.from(dateSet).sort();

  return dates.map((date) => {
    // 当日的"有效阅读记录"：仅 dailyPages > 0 的
    const entries = data.entries
      .filter((e) => e.date === date && e.dailyPages > 0)
      .slice()
      .sort((a, b) => a.bookId.localeCompare(b.bookId));
    const totalPages = entries.reduce((acc, e) => acc + Math.max(e.dailyPages, 0), 0);
    const bookCount = new Set(entries.map((e) => e.bookId)).size;

    const dayPlans = data.dailyPlans.filter((p) => p.date === date);
    const doneDailyPlans = dayPlans.filter((p) => p.isDone).length;

    const recurringActive = getActiveRecurringPlansForDate(data.recurringPlans, date);
    const doneRecurring = recurringActive.filter(
      (plan) => getRecurringPlanLog(data.recurringPlanLogs, plan.id, date)?.isDone,
    ).length;

    const hasActivity =
      totalPages > 0 || doneDailyPlans > 0 || doneRecurring > 0 || dayPlans.some((p) => p.isDone);

    return {
      date,
      entries,
      totalPages,
      bookCount,
      doneDailyPlans,
      totalDailyPlans: dayPlans.length,
      doneRecurring,
      totalRecurring: recurringActive.length,
      hasActivity,
    };
  });
}

/** 计算整体学习概览（连续天数、累计天数、累计页数等）。 */
export function getStudySummary(data: AppData, today = todayString()): StudySummary {
  const days = getStudyDays(data);
  const activeDays = days.filter((d) => d.hasActivity);

  const totalDays = activeDays.length;
  const totalPages = activeDays.reduce((acc, d) => acc + d.totalPages, 0);
  const avgPagesPerActiveDay = totalDays > 0 ? Math.round(totalPages / totalDays) : 0;
  const firstDate = activeDays[0]?.date ?? null;
  const lastDate = activeDays.at(-1)?.date ?? null;

  // 连续学习天数：从今天（或最近活跃日）往前数连续的活跃日
  const activeDateSet = new Set(activeDays.map((d) => d.date));

  // 当前连续天数：如果今天活跃，从今天起数；否则从昨天起数（避免跨晚 12 点就清零）
  let currentStreak = 0;
  let cursor = activeDateSet.has(today) ? today : addDays(today, -1);
  if (activeDateSet.has(cursor)) {
    while (activeDateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  // 最长连续天数
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDate: string | null = null;
  for (const day of activeDays) {
    if (prevDate && addDays(prevDate, 1) === day.date) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > longestStreak) longestStreak = runningStreak;
    prevDate = day.date;
  }

  let totalRoundsCompleted = 0;
  for (const book of data.books) {
    totalRoundsCompleted += summarizeBookRounds(book, data.entries).filter(
      (r) => r.isComplete,
    ).length;
  }

  return {
    totalDays,
    currentStreak,
    longestStreak,
    totalPages,
    avgPagesPerActiveDay,
    firstDate,
    lastDate,
    totalRoundsCompleted,
  };
}

export function getBookStats(
  book: Book,
  entries: ProgressEntry[],
  today = todayString(),
  roundGoals: RoundGoal[] = [],
): BookStats {
  const currentRound = Math.max(1, book.currentRound);
  const roundEntries = getBookRoundEntries(entries, book.id, currentRound);
  const latestEntry = roundEntries.at(-1) ?? null;
  const todayEntry = roundEntries.find((entry) => entry.date === today) ?? null;
  const currentPage = Math.min(latestEntry?.page ?? 0, book.totalPages);
  const remainingPages = Math.max(book.totalPages - currentPage, 0);
  const isComplete = remainingPages === 0 && latestEntry !== null;
  const actualCompletionDate = isComplete
    ? getFirstCompletionDate(book, entries, currentRound) ?? today
    : null;
  const todayPages = todayEntry?.dailyPages ?? 0;
  const projectedDays =
    !isComplete && !book.predictionPaused && todayPages > 0
      ? Math.ceil(remainingPages / todayPages)
      : null;
  const completionDate = isComplete
    ? actualCompletionDate
    : projectedDays !== null
      ? addDays(today, projectedDays)
      : null;
  const activeDays = roundEntries.filter((entry) => entry.dailyPages > 0).length;
  const totalPagesRead = roundEntries.reduce(
    (sum, entry) => sum + Math.max(entry.dailyPages, 0),
    0,
  );

  const rounds = summarizeBookRounds(book, entries);
  const completedRounds = rounds.filter((r) => r.isComplete).length;
  const roundGoal =
    roundGoals.find((goal) => goal.bookId === book.id && goal.round === currentRound) ?? null;
  const roundDeadline = roundGoal?.deadline ?? null;
  const daysToDeadline = roundDeadline ? daysUntil(today, roundDeadline) : null;
  const dailyRequiredPages =
    roundDeadline && !isComplete
      ? daysToDeadline !== null && daysToDeadline > 0
        ? Math.ceil(remainingPages / daysToDeadline)
        : remainingPages
      : null;
  const deadlineStatus: BookStats["deadlineStatus"] = isComplete
    ? "complete"
    : !roundDeadline
      ? "none"
      : daysToDeadline === 0
        ? "due-today"
        : daysToDeadline !== null && daysToDeadline < 0
          ? "overdue"
          : "active";

  return {
    book,
    currentPage,
    progressPercent: book.totalPages > 0 ? Math.round((currentPage / book.totalPages) * 100) : 0,
    remainingPages,
    todayPages,
    todayEntry,
    latestEntry,
    isComplete,
    predictionPaused: Boolean(book.predictionPaused),
    projectedDays,
    completionDate,
    completionKind: isComplete ? "actual" : completionDate ? "projected" : null,
    averageDailyPages: activeDays > 0 ? Math.round(totalPagesRead / activeDays) : 0,
    currentRound,
    completedRounds,
    rounds,
    roundDeadline,
    daysToDeadline,
    dailyRequiredPages,
    deadlineStatus,
  };
}

export function getBookPeriodStats(
  data: AppData,
  bookId: string,
  range: BookPeriodRange,
  today = todayString(),
): BookPeriodStats {
  const book = data.books.find((item) => item.id === bookId);
  const endDate = today;
  const startDate =
    range === "week"
      ? startOfWeek(today)
      : range === "month"
        ? startOfMonth(today)
        : addDays(today, range === "7d" ? -6 : -29);
  const dayCount = daysBetween(startDate, endDate) + 1;
  const dates = Array.from({ length: dayCount }, (_, index) => addDays(startDate, index));
  const currentRound = Math.max(1, book?.currentRound ?? 1);
  const entriesByDate = new Map<string, ProgressEntry[]>();
  for (const entry of data.entries) {
    if (entry.bookId !== bookId || entry.round !== currentRound) continue;
    if (entry.date < startDate || entry.date > endDate) continue;
    const list = entriesByDate.get(entry.date) ?? [];
    list.push(entry);
    entriesByDate.set(entry.date, list);
  }

  const dailyPlansByDate = new Map<string, DailyPlan[]>();
  for (const plan of data.dailyPlans) {
    if (plan.bookId !== bookId) continue;
    if (plan.date < startDate || plan.date > endDate) continue;
    const list = dailyPlansByDate.get(plan.date) ?? [];
    list.push(plan);
    dailyPlansByDate.set(plan.date, list);
  }

  const recordCountByDate = new Map<string, number>();
  for (const record of data.studyRecords) {
    if (record.bookId !== bookId) continue;
    if (record.date < startDate || record.date > endDate) continue;
    recordCountByDate.set(record.date, (recordCountByDate.get(record.date) ?? 0) + 1);
  }

  const days = dates.map((date) => {
    const entries = entriesByDate.get(date) ?? [];
    const dailyPlans = dailyPlansByDate.get(date) ?? [];
    const recurringPlans = getActiveRecurringPlansForDate(data.recurringPlans, date).filter(
      (plan) => plan.bookId === bookId,
    );
    const doneDailyPlans = dailyPlans.filter((plan) => plan.isDone).length;
    const doneRecurringPlans = recurringPlans.filter(
      (plan) => getRecurringPlanLog(data.recurringPlanLogs, plan.id, date)?.isDone,
    ).length;
    const pages = entries.reduce((sum, entry) => sum + Math.max(entry.dailyPages, 0), 0);

    return {
      date,
      pages,
      hasReading: pages > 0,
      donePlans: doneDailyPlans + doneRecurringPlans,
      totalPlans: dailyPlans.length + recurringPlans.length,
      recordCount: recordCountByDate.get(date) ?? 0,
    };
  });

  const totalPages = days.reduce((sum, day) => sum + day.pages, 0);
  const activeDays = days.filter((day) => day.hasReading).length;
  const donePlans = days.reduce((sum, day) => sum + day.donePlans, 0);
  const totalPlans = days.reduce((sum, day) => sum + day.totalPlans, 0);
  const recordCount = days.reduce((sum, day) => sum + day.recordCount, 0);

  return {
    range,
    startDate,
    endDate,
    days,
    totalPages,
    activeDays,
    averagePagesPerDay: dayCount > 0 ? Math.round(totalPages / dayCount) : 0,
    averagePagesPerActiveDay: activeDays > 0 ? Math.round(totalPages / activeDays) : 0,
    donePlans,
    totalPlans,
    planCompletionPercent:
      totalPlans > 0 ? Math.round((donePlans / totalPlans) * 100) : null,
    recordCount,
  };
}

export function addBook(
  data: AppData,
  title: string,
  totalPages: number,
  category: string | null = null,
  deadline: string | null = null,
): MutationResult {
  const trimmedTitle = title.trim();
  const normalizedTotalPages = normalizePage(totalPages);
  const trimmedCategory = category && category.trim() ? category.trim() : null;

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
    currentRound: 1,
    category: trimmedCategory,
    predictionPaused: false,
    timelineHidden: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      books: [...data.books, book],
      roundGoals: deadline
        ? [
            ...data.roundGoals,
            {
              id: createId("goal"),
              bookId: book.id,
              round: 1,
              deadline,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : data.roundGoals,
    },
  };
}

export function updateBook(
  data: AppData,
  bookId: string,
  title: string,
  totalPages: number,
  category: string | null = null,
  deadline: string | null = null,
  predictionPaused?: boolean,
  timelineHidden?: boolean,
): MutationResult {
  const book = data.books.find((item) => item.id === bookId);

  if (!book) {
    return { ok: false, message: "没有找到这本书。" };
  }

  const trimmedTitle = title.trim();
  const normalizedTotalPages = normalizePage(totalPages);
  const trimmedCategory = category && category.trim() ? category.trim() : null;
  const currentRoundLatest = getLatestEntryForRound(data.entries, bookId, book.currentRound);
  const currentPage = currentRoundLatest?.page ?? 0;

  if (!trimmedTitle) {
    return { ok: false, message: "请输入书名或科目名。" };
  }

  if (normalizedTotalPages <= 0) {
    return { ok: false, message: "总页数必须大于 0。" };
  }

  if (normalizedTotalPages < currentPage) {
    return { ok: false, message: `总页数不能小于当前已读页 ${currentPage}。` };
  }

  const now = new Date().toISOString();
  const existingGoal = data.roundGoals.find(
    (goal) => goal.bookId === bookId && goal.round === book.currentRound,
  );
  const nextRoundGoals = deadline
    ? existingGoal
      ? data.roundGoals.map((goal) =>
          goal.id === existingGoal.id ? { ...goal, deadline, updatedAt: now } : goal,
        )
      : [
          ...data.roundGoals,
          {
            id: createId("goal"),
            bookId,
            round: book.currentRound,
            deadline,
            createdAt: now,
            updatedAt: now,
          },
        ]
    : data.roundGoals.filter(
        (goal) => !(goal.bookId === bookId && goal.round === book.currentRound),
      );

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
              category: trimmedCategory,
              predictionPaused: predictionPaused ?? Boolean(item.predictionPaused),
              timelineHidden: timelineHidden ?? Boolean(item.timelineHidden),
              updatedAt: now,
            }
          : item,
      ),
      roundGoals: nextRoundGoals,
    },
  };
}

/** 开启下一轮复习。当前轮必须已经看完。 */
export function setBookTimelineHidden(
  data: AppData,
  bookId: string,
  timelineHidden: boolean,
): AppData {
  return {
    ...data,
    books: data.books.map((book) =>
      book.id === bookId
        ? { ...book, timelineHidden, updatedAt: new Date().toISOString() }
        : book,
    ),
  };
}

export function startNewRound(
  data: AppData,
  bookId: string,
  deadline: string | null = null,
): MutationResult {
  const book = data.books.find((item) => item.id === bookId);
  if (!book) {
    return { ok: false, message: "没有找到这本书。" };
  }

  const stats = getBookStats(book, data.entries);
  if (!stats.isComplete) {
    return {
      ok: false,
      message: "当前轮还没看完，先把进度记录到最后一页再开启新一轮。",
    };
  }

  const now = new Date().toISOString();
  const nextRound = book.currentRound + 1;
  return {
    ok: true,
    data: {
      ...data,
      books: data.books.map((item) =>
        item.id === bookId
          ? { ...item, currentRound: nextRound, updatedAt: now }
          : item,
      ),
      roundGoals: deadline
        ? [
            ...data.roundGoals,
            {
              id: createId("goal"),
              bookId,
              round: nextRound,
              deadline,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : data.roundGoals,
    },
  };
}

export function deleteBook(data: AppData, bookId: string): AppData {
  return {
    ...data,
    books: data.books.filter((book) => book.id !== bookId),
    entries: data.entries.filter((entry) => entry.bookId !== bookId),
    roundGoals: data.roundGoals.filter((goal) => goal.bookId !== bookId),
    dailyPlans: data.dailyPlans.map((plan) =>
      plan.bookId === bookId
        ? {
            ...plan,
            bookId: null,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
    recurringPlans: data.recurringPlans.map((plan) =>
      plan.bookId === bookId
        ? {
            ...plan,
            bookId: null,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
    studyRecords: data.studyRecords.map((record) =>
      record.bookId === bookId ? { ...record, bookId: null, updatedAt: new Date().toISOString() } : record,
    ),
    notes: data.notes.map((note) =>
      note.bookId === bookId ? { ...note, bookId: null, updatedAt: new Date().toISOString() } : note,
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
    isImportant: false,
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

export function toggleDailyPlanImportant(data: AppData, planId: string): AppData {
  return {
    ...data,
    dailyPlans: data.dailyPlans.map((plan) =>
      plan.id === planId
        ? {
            ...plan,
            isImportant: !plan.isImportant,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
  };
}

export function completeDailyPlan(data: AppData, planId: string | null): AppData {
  if (!planId) {
    return data;
  }

  const plan = data.dailyPlans.find((item) => item.id === planId);
  if (!plan || plan.isDone) {
    return data;
  }

  return {
    ...data,
    dailyPlans: data.dailyPlans.map((item) =>
      item.id === planId
        ? {
            ...item,
            isDone: true,
            updatedAt: new Date().toISOString(),
          }
        : item,
    ),
  };
}

export function deleteDailyPlan(data: AppData, planId: string): AppData {
  return {
    ...data,
    dailyPlans: data.dailyPlans.filter((plan) => plan.id !== planId),
    studyRecords: data.studyRecords.map((record) =>
      record.dailyPlanId === planId
        ? { ...record, dailyPlanId: null, updatedAt: new Date().toISOString() }
        : record,
    ),
  };
}

export function getActiveRecurringPlansForDate(
  plans: RecurringPlan[],
  date: string,
): RecurringPlan[] {
  return plans
    .filter((plan) => {
      if (plan.startDate > date) return false;
      if (plan.isActive) return true;
      // 已停用：停用当天起不再显示，仅在历史日期（严格早于停用日）显示
      return Boolean(plan.endedAt && date < plan.endedAt);
    })
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export function getRecurringPlanLog(
  logs: RecurringPlanLog[],
  recurringPlanId: string,
  date: string,
): RecurringPlanLog | null {
  return (
    logs.find((log) => log.recurringPlanId === recurringPlanId && log.date === date) ?? null
  );
}

export function addRecurringPlan(
  data: AppData,
  title: string,
  bookId: string | null,
  startDate = todayString(),
): MutationResult {
  const trimmedTitle = title.trim();

  if (!trimmedTitle) {
    return { ok: false, message: "请输入每日习惯内容。" };
  }

  const now = new Date().toISOString();
  const plan: RecurringPlan = {
    id: createId("habit"),
    title: trimmedTitle,
    bookId: normalizePlanBookId(data, bookId),
    isActive: true,
    isImportant: false,
    startDate,
    endedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      recurringPlans: [...data.recurringPlans, plan],
    },
  };
}

export function updateRecurringPlan(
  data: AppData,
  planId: string,
  title: string,
  bookId: string | null,
): MutationResult {
  const trimmedTitle = title.trim();

  if (!data.recurringPlans.some((plan) => plan.id === planId)) {
    return { ok: false, message: "没有找到这条每日习惯。" };
  }

  if (!trimmedTitle) {
    return { ok: false, message: "请输入每日习惯内容。" };
  }

  return {
    ok: true,
    data: {
      ...data,
      recurringPlans: data.recurringPlans.map((plan) =>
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

export function toggleRecurringPlanActive(
  data: AppData,
  planId: string,
  date = todayString(),
): AppData {
  return {
    ...data,
    recurringPlans: data.recurringPlans.map((plan) =>
      plan.id === planId
        ? {
            ...plan,
            isActive: !plan.isActive,
            endedAt: plan.isActive ? date : null,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
  };
}

export function toggleRecurringPlanImportant(data: AppData, planId: string): AppData {
  return {
    ...data,
    recurringPlans: data.recurringPlans.map((plan) =>
      plan.id === planId
        ? {
            ...plan,
            isImportant: !plan.isImportant,
            updatedAt: new Date().toISOString(),
          }
        : plan,
    ),
  };
}

export function toggleRecurringPlanForDate(
  data: AppData,
  planId: string,
  date: string,
): AppData {
  const plan = data.recurringPlans.find((item) => item.id === planId);
  if (!plan) {
    return data;
  }

  const now = new Date().toISOString();
  const existingLog = getRecurringPlanLog(data.recurringPlanLogs, planId, date);

  if (existingLog) {
    return {
      ...data,
      recurringPlanLogs: data.recurringPlanLogs.map((log) =>
        log.id === existingLog.id
          ? {
              ...log,
              isDone: !log.isDone,
              updatedAt: now,
            }
          : log,
      ),
    };
  }

  return {
    ...data,
    recurringPlanLogs: [
      ...data.recurringPlanLogs,
      {
        id: createId("habit_log"),
        recurringPlanId: planId,
        date,
        isDone: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

export function completeRecurringPlanForDate(
  data: AppData,
  planId: string | null,
  date: string,
): AppData {
  if (!planId || !date) {
    return data;
  }

  const plan = data.recurringPlans.find((item) => item.id === planId);
  if (!plan) {
    return data;
  }

  const now = new Date().toISOString();
  const existingLog = getRecurringPlanLog(data.recurringPlanLogs, planId, date);

  if (existingLog) {
    if (existingLog.isDone) {
      return data;
    }

    return {
      ...data,
      recurringPlanLogs: data.recurringPlanLogs.map((log) =>
        log.id === existingLog.id
          ? {
              ...log,
              isDone: true,
              updatedAt: now,
            }
          : log,
      ),
    };
  }

  return {
    ...data,
    recurringPlanLogs: [
      ...data.recurringPlanLogs,
      {
        id: createId("habit_log"),
        recurringPlanId: planId,
        date,
        isDone: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

/** 彻底删除一个每日习惯，连同它的所有完成记录。 */
export function deleteRecurringPlan(data: AppData, planId: string): AppData {
  return {
    ...data,
    recurringPlans: data.recurringPlans.filter((plan) => plan.id !== planId),
    recurringPlanLogs: data.recurringPlanLogs.filter((log) => log.recurringPlanId !== planId),
    studyRecords: data.studyRecords.map((record) =>
      record.recurringPlanId === planId
        ? { ...record, recurringPlanId: null, updatedAt: new Date().toISOString() }
        : record,
    ),
  };
}

export function getStudyRecordsForDate(records: StudyRecord[], date: string): StudyRecord[] {
  return records
    .filter((record) => record.date === date)
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function addStudyAssets(data: AppData, assets: StudyAsset[]): AppData {
  return {
    ...data,
    studyAssets: [
      ...assets.filter((asset) => !data.studyAssets.some((item) => item.id === asset.id)),
      ...data.studyAssets,
    ],
  };
}

export function addStudyRecord(
  data: AppData,
  date: string,
  title: string,
  note: string,
  bookId: string | null,
  dailyPlanId: string | null,
  recurringPlanId: string | null,
  assetIds: string[],
): MutationResult {
  const trimmedTitle = title.trim();
  const trimmedNote = note.trim();
  const validAssetIds = assetIds.filter((assetId) =>
    data.studyAssets.some((asset) => asset.id === assetId),
  );

  if (!date) {
    return { ok: false, message: "请选择学习足迹日期。" };
  }

  if (!trimmedTitle && !trimmedNote && validAssetIds.length === 0) {
    return { ok: false, message: "请填写标题、备注或上传图片。" };
  }

  const now = new Date().toISOString();
  const record: StudyRecord = {
    id: createId("record"),
    date,
    title: trimmedTitle || "学习足迹",
    note: trimmedNote,
    bookId: normalizePlanBookId(data, bookId),
    dailyPlanId: data.dailyPlans.some((plan) => plan.id === dailyPlanId) ? dailyPlanId : null,
    recurringPlanId: data.recurringPlans.some((plan) => plan.id === recurringPlanId)
      ? recurringPlanId
      : null,
    assetIds: validAssetIds,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      studyRecords: [record, ...data.studyRecords],
    },
  };
}

export function updateStudyRecord(
  data: AppData,
  recordId: string,
  title: string,
  note: string,
  bookId: string | null,
  dailyPlanId: string | null,
  recurringPlanId: string | null,
  assetIds?: string[],
): MutationResult {
  const trimmedTitle = title.trim();
  const trimmedNote = note.trim();
  const record = data.studyRecords.find((item) => item.id === recordId);

  if (!record) {
    return { ok: false, message: "没有找到这条学习足迹。" };
  }

  const validAssetIds = Array.from(
    new Set(assetIds ?? record.assetIds),
  ).filter((assetId) => data.studyAssets.some((asset) => asset.id === assetId));

  if (!trimmedTitle && !trimmedNote && validAssetIds.length === 0) {
    return { ok: false, message: "请填写标题、备注或保留至少一张图片。" };
  }

  return {
    ok: true,
    data: {
      ...data,
      studyRecords: data.studyRecords.map((item) =>
        item.id === recordId
          ? {
              ...item,
              title: trimmedTitle || "学习足迹",
              note: trimmedNote,
              bookId: normalizePlanBookId(data, bookId),
              dailyPlanId: data.dailyPlans.some((plan) => plan.id === dailyPlanId)
                ? dailyPlanId
                : null,
              recurringPlanId: data.recurringPlans.some((plan) => plan.id === recurringPlanId)
                ? recurringPlanId
                : null,
              assetIds: validAssetIds,
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    },
  };
}

export function deleteStudyRecord(data: AppData, recordId: string): AppData {
  const removedRecord = data.studyRecords.find((record) => record.id === recordId);
  if (!removedRecord) {
    return data;
  }

  const remainingAssetIds = getReferencedStudyAssetIds(data, { excludeRecordId: recordId });

  return {
    ...data,
    studyRecords: data.studyRecords.filter((record) => record.id !== recordId),
    studyAssets: data.studyAssets.filter(
      (asset) => !removedRecord.assetIds.includes(asset.id) || remainingAssetIds.has(asset.id),
    ),
  };
}

export function getReferencedStudyAssetIds(
  data: AppData,
  options: { excludeRecordId?: string; excludeNoteId?: string } = {},
): Set<string> {
  return new Set([
    ...data.studyRecords
      .filter((record) => record.id !== options.excludeRecordId)
      .flatMap((record) => record.assetIds),
    ...data.notes
      .filter((note) => note.id !== options.excludeNoteId)
      .flatMap((note) => note.assetIds),
  ]);
}

export function addStudyNote(
  data: AppData,
  title: string,
  body: string,
  colorIndex?: number,
  dueDate?: string | null,
  bookId?: string | null,
  assetIds: string[] = [],
): MutationResult {
  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const validAssetIds = Array.from(new Set(assetIds)).filter((assetId) =>
    data.studyAssets.some((asset) => asset.id === assetId),
  );

  if (!trimmedTitle && !trimmedBody && validAssetIds.length === 0) {
    return { ok: false, message: "便签标题、正文或图片至少保留一项。" };
  }

  const now = new Date().toISOString();
  const note: StudyNote = {
    id: createId("note"),
    title: trimmedTitle || "复习便签",
    body: trimmedBody,
    colorIndex:
      Number.isFinite(colorIndex) && colorIndex !== undefined
        ? Math.max(0, Math.floor(colorIndex))
        : data.notes.length % NOTE_COLORS.length,
    bookId: normalizePlanBookId(data, bookId ?? null),
    assetIds: validAssetIds,
    dueDate: dueDate && dueDate.trim() ? dueDate : null,
    isDone: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    data: {
      ...data,
      notes: [note, ...data.notes],
    },
  };
}

export function updateStudyNote(
  data: AppData,
  noteId: string,
  title: string,
  body: string,
  colorIndex: number,
  dueDate?: string | null,
  bookId?: string | null,
  assetIds?: string[],
): MutationResult {
  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const existingNote = data.notes.find((note) => note.id === noteId);

  if (!existingNote) {
    return { ok: false, message: "没有找到这条便签。" };
  }

  const validAssetIds = Array.from(new Set(assetIds ?? existingNote.assetIds)).filter((assetId) =>
    data.studyAssets.some((asset) => asset.id === assetId),
  );

  if (!trimmedTitle && !trimmedBody && validAssetIds.length === 0) {
    return { ok: false, message: "便签标题、正文或图片至少保留一项。" };
  }

  return {
    ok: true,
    data: {
      ...data,
      notes: data.notes.map((note) =>
        note.id === noteId
          ? {
              ...note,
              title: trimmedTitle || "复习便签",
              body: trimmedBody,
              colorIndex: Math.max(0, Math.floor(colorIndex)),
              bookId: normalizePlanBookId(data, bookId ?? null),
              assetIds: validAssetIds,
              dueDate: dueDate && dueDate.trim() ? dueDate : null,
              updatedAt: new Date().toISOString(),
            }
          : note,
      ),
    },
  };
}

export function toggleStudyNoteDone(data: AppData, noteId: string): AppData {
  return {
    ...data,
    notes: data.notes.map((note) =>
      note.id === noteId
        ? {
            ...note,
            isDone: !note.isDone,
            updatedAt: new Date().toISOString(),
          }
        : note,
    ),
  };
}

/** 归档便签：从主列表隐藏。已完成或不再相关的便签可归档而非删除。 */
export function archiveStudyNote(data: AppData, noteId: string): AppData {
  const now = new Date().toISOString();
  return {
    ...data,
    notes: data.notes.map((note) =>
      note.id === noteId
        ? {
            ...note,
            isArchived: true,
            archivedAt: now,
            updatedAt: now,
          }
        : note,
    ),
  };
}

/** 从归档恢复便签。 */
export function unarchiveStudyNote(data: AppData, noteId: string): AppData {
  return {
    ...data,
    notes: data.notes.map((note) =>
      note.id === noteId
        ? {
            ...note,
            isArchived: false,
            archivedAt: null,
            updatedAt: new Date().toISOString(),
          }
        : note,
    ),
  };
}

export function deleteStudyNote(data: AppData, noteId: string): AppData {
  const removedNote = data.notes.find((note) => note.id === noteId);
  if (!removedNote) return data;
  const remainingAssetIds = getReferencedStudyAssetIds(data, { excludeNoteId: noteId });

  return {
    ...data,
    notes: data.notes.filter((note) => note.id !== noteId),
    studyAssets: data.studyAssets.filter(
      (asset) => !removedNote.assetIds.includes(asset.id) || remainingAssetIds.has(asset.id),
    ),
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

  const round = Math.max(1, book.currentRound);
  const normalizedPage = normalizePage(page);
  const previousEntry = getPreviousEntry(data.entries, bookId, date, round);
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
      message: `当前页不能低于本轮上一次记录的 ${previousPage} 页。`,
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
  const existingEntry = data.entries.find(
    (entry) => entry.bookId === bookId && entry.date === date && entry.round === round,
  );
  const dailyPages =
    normalizedManualDailyPages !== null ? normalizedManualDailyPages : normalizedPage - previousPage;
  const nextEntryValue: ProgressEntry = {
    id: existingEntry?.id ?? createId("entry"),
    bookId,
    date,
    round,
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
    (entry) => !(entry.bookId === bookId && entry.date === date && entry.round === round),
  );

  const nextEntries = recomputeBookDailyPages(
    [...entriesWithoutCurrent, nextEntryValue],
    bookId,
    round,
  );
  const overflowingEntry = getBookRoundEntries(nextEntries, bookId, round).find(
    (entry) => entry.page > book.totalPages,
  );

  if (overflowingEntry) {
    return {
      ok: false,
      message: `补录后 ${overflowingEntry.date} 会到 ${overflowingEntry.page} 页，超过总页数 ${book.totalPages}。请先调整新增页数或总页数。`,
    };
  }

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
      entry.round,
    ),
  };
}

function recomputeBookDailyPages(
  entries: ProgressEntry[],
  bookId: string,
  round: number,
): ProgressEntry[] {
  const targetEntries = getBookRoundEntries(entries, bookId, round);
  let previousPage = 0;

  const recomputed = targetEntries.map((entry, index) => {
    const isManual = entry.dailyPagesMode === "manual";
    const storedDailyPages = isManual ? entry.manualDailyPages ?? entry.dailyPages : entry.dailyPages;
    const fallbackDailyPages = Math.max(entry.page - previousPage, 0);
    const dailyPages =
      storedDailyPages !== undefined && Number.isFinite(storedDailyPages)
        ? normalizePage(storedDailyPages)
        : fallbackDailyPages;
    const page = index === 0 && isManual ? entry.page : previousPage + dailyPages;
    const baselinePage = index === 0 && isManual ? Math.max(page - dailyPages, 0) : previousPage;
    const dailyPagesMode: ProgressEntry["dailyPagesMode"] = isManual ? "manual" : "auto";
    previousPage = page;
    return {
      ...entry,
      page,
      dailyPages,
      dailyPagesMode,
      manualDailyPages: isManual ? dailyPages : undefined,
      baselinePage,
    };
  });

  const recomputedById = new Map(recomputed.map((entry) => [entry.id, entry]));

  return entries
    .map((entry) => recomputedById.get(entry.id) ?? entry)
    .sort((left, right) => {
      if (left.bookId !== right.bookId) return left.bookId.localeCompare(right.bookId);
      if (left.round !== right.round) return left.round - right.round;
      return left.date.localeCompare(right.date);
    });
}
