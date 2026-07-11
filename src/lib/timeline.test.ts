import { describe, expect, it } from "vitest";
import type { Book, BookStats, ProgressEntry } from "../types";
import {
  UNCATEGORIZED_CATEGORY,
  classifyTimelineItem,
  filterTimelineStatsByCategory,
  getBookIdentityLabel,
  getTimelineGroups,
  getTimelinePrediction,
  isTimelinePredictionAfter,
  sortTimelineStats,
} from "./timeline";

const TODAY = "2026-06-10";

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: overrides.id ?? "book_1",
    title: overrides.title ?? "同名书",
    totalPages: overrides.totalPages ?? 300,
    colorIndex: overrides.colorIndex ?? 0,
    currentRound: overrides.currentRound ?? 1,
    category: overrides.category ?? null,
    predictionPaused: overrides.predictionPaused ?? false,
    timelineHidden: overrides.timelineHidden ?? false,
    createdAt: overrides.createdAt ?? "2026-06-01T00:00:00.000Z",
    updatedAt: overrides.updatedAt ?? "2026-06-01T00:00:00.000Z",
  };
}

function stats(overrides: Partial<BookStats> & { book?: Book } = {}): BookStats {
  const baseBook = overrides.book ?? book();
  return {
    book: baseBook,
    currentPage: overrides.currentPage ?? 0,
    progressPercent: overrides.progressPercent ?? 0,
    remainingPages: overrides.remainingPages ?? baseBook.totalPages,
    todayPages: overrides.todayPages ?? 0,
    todayEntry: overrides.todayEntry ?? null,
    latestEntry: overrides.latestEntry ?? null,
    isComplete: overrides.isComplete ?? false,
    predictionPaused: overrides.predictionPaused ?? baseBook.predictionPaused,
    projectedDays: overrides.projectedDays ?? null,
    completionDate: overrides.completionDate ?? null,
    completionKind: overrides.completionKind ?? null,
    averageDailyPages: overrides.averageDailyPages ?? 0,
    currentRound: overrides.currentRound ?? baseBook.currentRound,
    completedRounds: overrides.completedRounds ?? 0,
    rounds: overrides.rounds ?? [],
    roundDeadline: overrides.roundDeadline ?? null,
    daysToDeadline: overrides.daysToDeadline ?? null,
    dailyRequiredPages: overrides.dailyRequiredPages ?? null,
    deadlineStatus: overrides.deadlineStatus ?? "none",
  };
}

function entry(
  bookId: string,
  date: string,
  dailyPages: number,
  overrides: Partial<ProgressEntry> = {},
): ProgressEntry {
  return {
    id: overrides.id ?? `${bookId}_${date}_${overrides.round ?? 1}`,
    bookId,
    date,
    page: overrides.page ?? dailyPages,
    dailyPages,
    dailyPagesMode: overrides.dailyPagesMode ?? "auto",
    round: overrides.round ?? 1,
    createdAt: overrides.createdAt ?? `${date}T00:00:00.000Z`,
    updatedAt: overrides.updatedAt ?? `${date}T00:00:00.000Z`,
  };
}

describe("timeline prediction", () => {
  it("uses only today's positive additions for the today window", () => {
    const itemStats = stats({
      book: book({ id: "today_book", totalPages: 220 }),
      remainingPages: 100,
    });
    const entries = [
      entry("today_book", "2026-06-09", 80, { page: 100 }),
      entry("today_book", TODAY, 20, { page: 120 }),
      entry("today_book", "2026-06-11", 999, { page: 220 }),
      entry("today_book", TODAY, 500, { round: 2 }),
    ];

    const prediction = getTimelinePrediction(itemStats, entries, "today", TODAY);

    expect(prediction).toMatchObject({
      startDate: TODAY,
      naturalDayCount: 1,
      totalPages: 20,
      averageDailyPages: 20,
      days: 5,
      completionDate: "2026-06-15",
    });
  });

  it("uses the later of the 7-day boundary and first current-round entry", () => {
    const itemStats = stats({
      book: book({ id: "seven_days", totalPages: 105 }),
      remainingPages: 75,
    });
    const entries = [
      entry("seven_days", "2026-06-07", 20, { page: 20 }),
      entry("seven_days", TODAY, 10, { page: 30 }),
    ];

    const prediction = getTimelinePrediction(itemStats, entries, "7d", TODAY);

    expect(prediction.startDate).toBe("2026-06-07");
    expect(prediction.naturalDayCount).toBe(4);
    expect(prediction.totalPages).toBe(30);
    expect(prediction.averageDailyPages).toBe(7.5);
    expect(prediction.days).toBe(10);
    expect(prediction.completionDate).toBe("2026-06-20");
  });

  it("counts unread dates as zero and keeps the unrounded 30-day average", () => {
    const itemStats = stats({
      book: book({ id: "thirty_days", totalPages: 122 }),
      remainingPages: 61,
    });
    const entries = [
      entry("thirty_days", "2026-05-01", 10, { page: 10 }),
      entry("thirty_days", "2026-05-20", 30, { page: 30 }),
      entry("thirty_days", TODAY, 31, { page: 61 }),
    ];

    const prediction = getTimelinePrediction(itemStats, entries, "30d", TODAY);

    expect(prediction.startDate).toBe("2026-05-12");
    expect(prediction.naturalDayCount).toBe(30);
    expect(prediction.totalPages).toBe(61);
    expect(prediction.averageDailyPages).toBeCloseTo(61 / 30);
    expect(prediction.days).toBe(30);
    expect(prediction.completionDate).toBe("2026-07-10");
  });

  it("isolates the current round and excludes future records", () => {
    const itemStats = stats({
      book: book({ id: "round_book", currentRound: 2, totalPages: 50 }),
      currentRound: 2,
      remainingPages: 40,
    });
    const entries = [
      entry("round_book", "2026-06-08", 100, { round: 1 }),
      entry("round_book", "2026-06-09", 10, { round: 2 }),
      entry("round_book", "2026-06-11", 500, { round: 2, page: 50 }),
    ];

    const prediction = getTimelinePrediction(itemStats, entries, "7d", TODAY);

    expect(prediction.startDate).toBe("2026-06-09");
    expect(prediction.currentPage).toBe(10);
    expect(prediction.remainingPages).toBe(40);
    expect(prediction.isComplete).toBe(false);
    expect(prediction.naturalDayCount).toBe(2);
    expect(prediction.totalPages).toBe(10);
    expect(prediction.averageDailyPages).toBe(5);
    expect(prediction.days).toBe(8);
  });

  it("returns no prediction when the selected period has no positive speed", () => {
    const itemStats = stats({
      book: book({ id: "no_speed", totalPages: 40 }),
      remainingPages: 40,
    });
    const prediction = getTimelinePrediction(
      itemStats,
      [entry("no_speed", TODAY, 0)],
      "today",
      TODAY,
    );

    expect(prediction.averageDailyPages).toBe(0);
    expect(prediction.days).toBeNull();
    expect(prediction.completionDate).toBeNull();
  });
});

describe("timeline grouping and sorting", () => {
  it("sorts completed, selected-window predictions, paused, then no-speed items", () => {
    const completedOld = stats({
      book: book({ id: "completed_old" }),
      isComplete: true,
      remainingPages: 0,
      completionDate: "2026-06-01",
      completionKind: "actual",
    });
    const completedNew = stats({
      book: book({ id: "completed_new" }),
      isComplete: true,
      remainingPages: 0,
      completionDate: "2026-06-09",
      completionKind: "actual",
    });
    const projectedFast = stats({
      book: book({ id: "projected_fast", totalPages: 30 }),
      remainingPages: 20,
    });
    const projectedSlow = stats({
      book: book({ id: "projected_slow", totalPages: 90 }),
      remainingPages: 80,
    });
    const paused = stats({
      book: book({ id: "paused", predictionPaused: true }),
      predictionPaused: true,
      remainingPages: 30,
    });
    const noSpeed = stats({
      book: book({ id: "no_speed", updatedAt: "2026-06-05T00:00:00.000Z" }),
    });
    const entries = [
      entry("completed_old", "2026-06-01", 300, { page: 300 }),
      entry("completed_new", "2026-06-09", 300, { page: 300 }),
      entry("projected_fast", TODAY, 10),
      entry("projected_slow", TODAY, 10),
      entry("paused", TODAY, 30),
    ];

    const sorted = sortTimelineStats(
      [noSpeed, paused, projectedSlow, projectedFast, completedOld, completedNew],
      entries,
      "today",
      TODAY,
    );

    expect(sorted.map((item) => item.stats.book.id)).toEqual([
      "completed_new",
      "completed_old",
      "projected_fast",
      "projected_slow",
      "paused",
      "no_speed",
    ]);
    expect(sorted.map((item) => item.bucket)).toEqual([
      "completed",
      "completed",
      "todayProjected",
      "todayProjected",
      "paused",
      "noSpeed",
    ]);
  });

  it("uses the period prediction date for exam warnings", () => {
    const itemStats = stats({
      book: book({ id: "exam_book", totalPages: 105 }),
      remainingPages: 100,
    });
    const item = classifyTimelineItem(
      itemStats,
      [entry("exam_book", TODAY, 5)],
      "today",
      TODAY,
    );

    expect(item.completionDate).toBe("2026-06-30");
    expect(isTimelinePredictionAfter(item, "2026-06-20")).toBe(true);
    expect(isTimelinePredictionAfter(item, "2026-07-01")).toBe(false);
  });

  it("builds completed, paused and no-speed groups even without usable entries", () => {
    const complete = stats({
      book: book({ id: "complete" }),
      isComplete: true,
      remainingPages: 0,
      completionDate: TODAY,
    });
    const paused = stats({
      book: book({ id: "paused", predictionPaused: true }),
      predictionPaused: true,
    });
    const noSpeed = stats({ book: book({ id: "none" }) });

    const groups = getTimelineGroups(
      [noSpeed, paused, complete],
      [entry("complete", TODAY, 300, { page: 300 })],
      "30d",
      TODAY,
    );

    expect(groups.map((group) => group.bucket)).toEqual([
      "completed",
      "paused",
      "noSpeed",
    ]);
  });
});

describe("timeline category helpers", () => {
  it("builds identity labels and filters by category", () => {
    const math = stats({ book: book({ id: "math", category: "数学", title: "高数" }) });
    const major = stats({ book: book({ id: "major", category: "专业课", title: "高数" }) });
    const uncategorized = stats({ book: book({ id: "none", category: null, title: "高数" }) });

    expect(getBookIdentityLabel(math.book)).toContain("数学 · 高数");
    expect(getBookIdentityLabel(major.book)).toContain("专业课 · 高数");
    expect(filterTimelineStatsByCategory([math, major, uncategorized], "数学")).toEqual([
      math,
    ]);
    expect(
      filterTimelineStatsByCategory([math, major, uncategorized], UNCATEGORIZED_CATEGORY),
    ).toEqual([uncategorized]);
  });
});
