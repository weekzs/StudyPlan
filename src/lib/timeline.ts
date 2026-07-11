import type { Book, BookStats, ProgressEntry } from "../types";
import { addDays, daysBetween } from "./date";

export const UNCATEGORIZED_CATEGORY = "__uncategorized__";

export type TimelinePredictionWindow = "today" | "7d" | "30d";

export const TIMELINE_PREDICTION_OPTIONS: ReadonlyArray<{
  value: TimelinePredictionWindow;
  label: string;
  description: string;
}> = [
  { value: "today", label: "仅今天", description: "按今天实际新增页数预测" },
  { value: "7d", label: "近 7 天", description: "按近 7 个自然日的日均页数预测" },
  { value: "30d", label: "近 30 天", description: "按近 30 个自然日的日均页数预测" },
];

export type TimelineBucket =
  | "completed"
  | "todayProjected"
  | "historyEstimated"
  | "paused"
  | "noSpeed";

export type TimelinePredictionResult = {
  window: TimelinePredictionWindow;
  /** 只基于截至今天的当前轮次记录得到的页码。 */
  currentPage: number;
  remainingPages: number;
  progressPercent: number;
  isComplete: boolean;
  /** 计算速度时实际采用的起始日期；当前轮次没有记录时为 null。 */
  startDate: string | null;
  /** 起止日期之间的自然日数量，包含首尾两天。 */
  naturalDayCount: number;
  totalPages: number;
  /** 保留完整精度的自然日均，不在预测前取整。 */
  averageDailyPages: number;
  days: number | null;
  completionDate: string | null;
};

export type TimelineItem = TimelinePredictionResult & {
  stats: BookStats;
  bucket: TimelineBucket;
  isEstimated: boolean;
};

export type TimelineGroup = {
  bucket: TimelineBucket;
  title: string;
  description: string;
  items: TimelineItem[];
};

export const TIMELINE_BUCKET_ORDER: TimelineBucket[] = [
  "completed",
  "todayProjected",
  "historyEstimated",
  "paused",
  "noSpeed",
];

export const TIMELINE_BUCKET_META: Record<
  TimelineBucket,
  { title: string; description: string }
> = {
  completed: {
    title: "已完成",
    description: "已经读到本轮总页数，最近完成的项目靠前。",
  },
  todayProjected: {
    title: "今日速度预测",
    description: "按今天实际新增页数预测，越快完成越靠前。",
  },
  historyEstimated: {
    title: "周期速度预测",
    description: "按所选周期内的自然日均速度预测，未阅读日期按 0 页计算。",
  },
  paused: {
    title: "已暂停预测",
    description: "暂不参与完成日预测，阅读记录仍正常保留。",
  },
  noSpeed: {
    title: "暂无有效速度",
    description: "所选周期内还没有正向新增页数。",
  },
};

type TimelineEntryIndex = Map<string, Map<number, ProgressEntry[]>>;

function indexTimelineEntries(entries: ProgressEntry[], today: string): TimelineEntryIndex {
  const index: TimelineEntryIndex = new Map();

  for (const entry of entries) {
    if (entry.date > today) continue;
    let rounds = index.get(entry.bookId);
    if (!rounds) {
      rounds = new Map();
      index.set(entry.bookId, rounds);
    }
    const roundEntries = rounds.get(entry.round) ?? [];
    roundEntries.push(entry);
    rounds.set(entry.round, roundEntries);
  }

  for (const rounds of index.values()) {
    for (const roundEntries of rounds.values()) {
      roundEntries.sort((left, right) => left.date.localeCompare(right.date));
    }
  }

  return index;
}

function getPredictionWindowDays(window: TimelinePredictionWindow): number {
  if (window === "today") return 1;
  return window === "7d" ? 7 : 30;
}

function getPredictionFromRoundEntries(
  stats: BookStats,
  roundEntries: ProgressEntry[],
  window: TimelinePredictionWindow,
  today: string,
): TimelinePredictionResult {
  const latestEntry = roundEntries.at(-1) ?? null;
  const currentPage = Math.min(Math.max(latestEntry?.page ?? 0, 0), stats.book.totalPages);
  const remainingPages = Math.max(stats.book.totalPages - currentPage, 0);
  const isComplete = latestEntry !== null && remainingPages === 0;
  const progressPercent =
    stats.book.totalPages > 0
      ? Math.round((currentPage / stats.book.totalPages) * 100)
      : 0;
  const firstRoundDate = roundEntries[0]?.date ?? null;
  if (!firstRoundDate) {
    return {
      window,
      currentPage,
      remainingPages,
      progressPercent,
      isComplete,
      startDate: null,
      naturalDayCount: 0,
      totalPages: 0,
      averageDailyPages: 0,
      days: null,
      completionDate: null,
    };
  }

  const configuredDays = getPredictionWindowDays(window);
  const configuredStart = addDays(today, -(configuredDays - 1));
  const startDate = window === "today" ? today : [configuredStart, firstRoundDate].sort().at(-1)!;
  const naturalDayCount = daysBetween(startDate, today) + 1;
  let totalPages = 0;

  for (const entry of roundEntries) {
    if (entry.date < startDate || entry.date > today) continue;
    totalPages += Math.max(entry.dailyPages, 0);
  }

  const averageDailyPages = naturalDayCount > 0 ? totalPages / naturalDayCount : 0;
  const days =
    remainingPages > 0 && averageDailyPages > 0
      ? Math.ceil(remainingPages / averageDailyPages)
      : null;

  return {
    window,
    currentPage,
    remainingPages,
    progressPercent,
    isComplete,
    startDate,
    naturalDayCount,
    totalPages,
    averageDailyPages,
    days,
    completionDate: days === null ? null : addDays(today, days),
  };
}

export function getBookCategoryKey(book: Book): string {
  return book.category && book.category.trim()
    ? book.category.trim()
    : UNCATEGORIZED_CATEGORY;
}

export function getBookCategoryLabel(book: Book): string {
  const key = getBookCategoryKey(book);
  return key === UNCATEGORIZED_CATEGORY ? "未分类" : key;
}

export function getBookIdentityLabel(book: Book): string {
  return `${getBookCategoryLabel(book)} · ${book.title} · 第 ${book.currentRound} 轮 · ${book.totalPages} 页`;
}

export function getTimelinePrediction(
  stats: BookStats,
  entries: ProgressEntry[],
  window: TimelinePredictionWindow,
  today: string,
): TimelinePredictionResult {
  const entryIndex = indexTimelineEntries(entries, today);
  const roundEntries =
    entryIndex.get(stats.book.id)?.get(Math.max(1, stats.currentRound)) ?? [];
  return getPredictionFromRoundEntries(stats, roundEntries, window, today);
}

function classifyTimelineItemFromIndex(
  stats: BookStats,
  entryIndex: TimelineEntryIndex,
  window: TimelinePredictionWindow,
  today: string,
): TimelineItem {
  const roundEntries =
    entryIndex.get(stats.book.id)?.get(Math.max(1, stats.currentRound)) ?? [];
  const prediction = getPredictionFromRoundEntries(stats, roundEntries, window, today);

  if (prediction.isComplete) {
    const actualCompletionDate =
      roundEntries.find((entry) => entry.page >= stats.book.totalPages)?.date ?? today;
    return {
      ...prediction,
      stats,
      bucket: "completed",
      days: 0,
      completionDate: actualCompletionDate,
      isEstimated: false,
    };
  }

  if (stats.predictionPaused) {
    return {
      ...prediction,
      stats,
      bucket: "paused",
      days: null,
      completionDate: null,
      isEstimated: false,
    };
  }

  if (prediction.days !== null) {
    return {
      ...prediction,
      stats,
      bucket: window === "today" ? "todayProjected" : "historyEstimated",
      isEstimated: window !== "today",
    };
  }

  return {
    ...prediction,
    stats,
    bucket: "noSpeed",
    isEstimated: false,
  };
}

export function classifyTimelineItem(
  stats: BookStats,
  entries: ProgressEntry[],
  window: TimelinePredictionWindow,
  today: string,
): TimelineItem {
  return classifyTimelineItemFromIndex(
    stats,
    indexTimelineEntries(entries, today),
    window,
    today,
  );
}

function compareText(left: BookStats, right: BookStats): number {
  const byCategory = getBookCategoryLabel(left.book).localeCompare(
    getBookCategoryLabel(right.book),
    "zh",
  );
  if (byCategory !== 0) return byCategory;
  const byTitle = left.book.title.localeCompare(right.book.title, "zh");
  if (byTitle !== 0) return byTitle;
  if (left.currentRound !== right.currentRound) return left.currentRound - right.currentRound;
  return left.book.totalPages - right.book.totalPages;
}

export function sortTimelineItems(items: TimelineItem[]): TimelineItem[] {
  return items.slice().sort((left, right) => {
    const leftOrder = TIMELINE_BUCKET_ORDER.indexOf(left.bucket);
    const rightOrder = TIMELINE_BUCKET_ORDER.indexOf(right.bucket);
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;

    if (left.bucket === "completed") {
      const byCompletion = (right.completionDate ?? "").localeCompare(
        left.completionDate ?? "",
      );
      if (byCompletion !== 0) return byCompletion;
      return right.stats.book.updatedAt.localeCompare(left.stats.book.updatedAt);
    }

    if (left.days !== null && right.days !== null && left.days !== right.days) {
      return left.days - right.days;
    }

    if (left.days !== null && right.days === null) return -1;
    if (left.days === null && right.days !== null) return 1;

    if (left.bucket === "paused" || left.bucket === "noSpeed") {
      const byUpdated = right.stats.book.updatedAt.localeCompare(left.stats.book.updatedAt);
      if (byUpdated !== 0) return byUpdated;
    }

    return compareText(left.stats, right.stats);
  });
}

export function sortTimelineStats(
  stats: BookStats[],
  entries: ProgressEntry[],
  window: TimelinePredictionWindow,
  today: string,
): TimelineItem[] {
  const entryIndex = indexTimelineEntries(entries, today);
  return sortTimelineItems(
    stats.map((item) => classifyTimelineItemFromIndex(item, entryIndex, window, today)),
  );
}

function getTimelineBucketDescription(
  bucket: TimelineBucket,
  window: TimelinePredictionWindow,
): string {
  if (bucket !== "historyEstimated") return TIMELINE_BUCKET_META[bucket].description;
  const days = window === "7d" ? 7 : 30;
  return `按近 ${days} 个自然日的日均速度预测，未阅读日期按 0 页计算。`;
}

export function getTimelineGroups(
  stats: BookStats[],
  entries: ProgressEntry[],
  window: TimelinePredictionWindow,
  today: string,
): TimelineGroup[] {
  const groupsByBucket = new Map<TimelineBucket, TimelineItem[]>();
  for (const item of sortTimelineStats(stats, entries, window, today)) {
    const items = groupsByBucket.get(item.bucket) ?? [];
    items.push(item);
    groupsByBucket.set(item.bucket, items);
  }

  return TIMELINE_BUCKET_ORDER.flatMap((bucket) => {
    const items = groupsByBucket.get(bucket) ?? [];
    if (items.length === 0) return [];
    return [
      {
        bucket,
        title: TIMELINE_BUCKET_META[bucket].title,
        description: getTimelineBucketDescription(bucket, window),
        items,
      },
    ];
  });
}

export function isTimelinePredictionAfter(
  item: TimelineItem,
  targetDate: string,
): boolean {
  return Boolean(
    !item.isComplete && item.completionDate && item.completionDate > targetDate,
  );
}

export function filterTimelineStatsByCategory(
  stats: BookStats[],
  category: string | null,
): BookStats[] {
  if (!category) return stats;
  return stats.filter((item) => getBookCategoryKey(item.book) === category);
}
