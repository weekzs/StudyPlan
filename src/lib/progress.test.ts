import { describe, expect, it } from "vitest";
import type { AppData } from "../types";
import {
  addBook,
  addDailyPlan,
  createEmptyData,
  deleteDailyPlan,
  getBookStats,
  getPlansForDate,
  toggleDailyPlan,
  updateDailyPlan,
  upsertProgressEntry,
} from "./progress";

function seedBook(totalPages = 300): AppData {
  const result = addBook(createEmptyData(), "高数", totalPages);
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.data;
}

function save(data: AppData, date: string, page: number, manualDailyPages?: number | null): AppData {
  const book = data.books[0];
  const result = upsertProgressEntry(data, book.id, date, page, manualDailyPages);
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.data;
}

describe("progress logic", () => {
  it("projects completion from today's actual speed", () => {
    const data = save(seedBook(300), "2026-05-20", 30);
    const stats = getBookStats(data.books[0], data.entries, "2026-05-20");

    expect(stats.todayPages).toBe(30);
    expect(stats.remainingPages).toBe(270);
    expect(stats.projectedDays).toBe(9);
    expect(stats.completionDate).toBe("2026-05-29");
  });

  it("uses the previous record to calculate the new day speed", () => {
    let data = save(seedBook(300), "2026-05-20", 30);
    data = save(data, "2026-05-21", 55);
    const stats = getBookStats(data.books[0], data.entries, "2026-05-21");

    expect(stats.todayPages).toBe(25);
    expect(stats.remainingPages).toBe(245);
    expect(stats.projectedDays).toBe(10);
    expect(stats.completionDate).toBe("2026-05-31");
  });

  it("updates the same date instead of duplicating entries", () => {
    let data = save(seedBook(300), "2026-05-20", 30);
    data = save(data, "2026-05-21", 55);
    data = save(data, "2026-05-21", 70);
    const secondDay = data.entries.find((entry) => entry.date === "2026-05-21");

    expect(data.entries).toHaveLength(2);
    expect(secondDay?.page).toBe(70);
    expect(secondDay?.dailyPages).toBe(40);
  });

  it("can use a manual actual daily speed when a previous day was not recorded", () => {
    const data = save(seedBook(300), "2026-05-20", 7, 1);
    const stats = getBookStats(data.books[0], data.entries, "2026-05-20");
    const entry = data.entries[0];

    expect(entry.page).toBe(7);
    expect(entry.dailyPages).toBe(1);
    expect(entry.dailyPagesMode).toBe("manual");
    expect(entry.manualDailyPages).toBe(1);
    expect(entry.baselinePage).toBe(6);
    expect(stats.remainingPages).toBe(293);
    expect(stats.projectedDays).toBe(293);
  });

  it("rejects a page lower than the previous record", () => {
    let data = save(seedBook(300), "2026-05-20", 30);
    data = save(data, "2026-05-21", 55);
    const book = data.books[0];

    const result = upsertProgressEntry(data, book.id, "2026-05-22", 40);

    expect(result.ok).toBe(false);
  });

  it("adds, updates, toggles, and deletes daily plans", () => {
    let data = seedBook(300);
    const book = data.books[0];
    const added = addDailyPlan(data, "2026-05-20", "背单词 100 个", book.id);

    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const plan = getPlansForDate(data.dailyPlans, "2026-05-20")[0];

    expect(plan.title).toBe("背单词 100 个");
    expect(plan.bookId).toBe(book.id);
    expect(plan.isDone).toBe(false);

    data = toggleDailyPlan(data, plan.id);
    expect(data.dailyPlans[0].isDone).toBe(true);

    const updated = updateDailyPlan(data, plan.id, "背单词 150 个", null);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    expect(data.dailyPlans[0].title).toBe("背单词 150 个");
    expect(data.dailyPlans[0].bookId).toBeNull();

    data = deleteDailyPlan(data, plan.id);
    expect(getPlansForDate(data.dailyPlans, "2026-05-20")).toHaveLength(0);
  });
});
