import { describe, expect, it } from "vitest";
import type { AppData } from "../types";
import {
  addBook,
  addDailyPlan,
  addRecurringPlan,
  addStudyAssets,
  addStudyNote,
  addStudyRecord,
  completeDailyPlan,
  completeRecurringPlanForDate,
  createEmptyData,
  deleteDailyPlan,
  deleteProgressEntry,
  deleteRecurringPlan,
  deleteStudyRecord,
  deleteStudyNote,
  getActiveRecurringPlansForDate,
  getBookPeriodStats,
  getBookStats,
  getPlansForDate,
  getRecurringPlanLog,
  startNewRound,
  toggleDailyPlan,
  toggleDailyPlanImportant,
  toggleRecurringPlanActive,
  toggleRecurringPlanImportant,
  toggleRecurringPlanForDate,
  toggleStudyNoteDone,
  updateDailyPlan,
  updateBook,
  updateRecurringPlan,
  updateStudyNote,
  updateStudyRecord,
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

  it("can pause completion prediction without changing reading progress", () => {
    let data = save(seedBook(300), "2026-05-20", 30);
    const updated = updateBook(
      data,
      data.books[0].id,
      data.books[0].title,
      data.books[0].totalPages,
      data.books[0].category ?? null,
      null,
      true,
    );
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    const stats = getBookStats(data.books[0], data.entries, "2026-05-20");

    expect(stats.predictionPaused).toBe(true);
    expect(stats.currentPage).toBe(30);
    expect(stats.todayPages).toBe(30);
    expect(stats.projectedDays).toBeNull();
    expect(stats.completionDate).toBeNull();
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

  it("can append a study-session increment to an existing day entry", () => {
    let data = save(seedBook(300), "2026-06-02", 12);
    data = save(data, "2026-06-03", 16, 4);

    const book = data.books[0];
    const appended = upsertProgressEntry(data, book.id, "2026-06-03", 20, 8);
    expect(appended.ok).toBe(true);
    if (!appended.ok) return;

    const entry = appended.data.entries.find((item) => item.date === "2026-06-03");
    expect(appended.data.entries).toHaveLength(2);
    expect(entry?.page).toBe(20);
    expect(entry?.dailyPages).toBe(8);
    expect(entry?.baselinePage).toBe(12);
  });

  it("reflows later pages when a missed middle-day increment is backfilled", () => {
    let data = save(seedBook(100), "2026-06-04", 22, 6);
    data = save(data, "2026-06-05", 28, 6);
    data = save(data, "2026-06-08", 29);
    data = save(data, "2026-06-09", 31);
    data = save(data, "2026-06-10", 34);

    data = save(data, "2026-06-06", 33, 5);

    const byDate = new Map(data.entries.map((entry) => [entry.date, entry]));
    expect(byDate.get("2026-06-06")?.dailyPages).toBe(5);
    expect(byDate.get("2026-06-08")?.dailyPages).toBe(1);
    expect(byDate.get("2026-06-08")?.page).toBe(34);
    expect(byDate.get("2026-06-09")?.dailyPages).toBe(2);
    expect(byDate.get("2026-06-09")?.page).toBe(36);
    expect(byDate.get("2026-06-10")?.dailyPages).toBe(3);
    expect(byDate.get("2026-06-10")?.page).toBe(39);
  });

  it("reflows later pages after deleting a historical entry", () => {
    let data = save(seedBook(100), "2026-06-04", 22, 6);
    data = save(data, "2026-06-05", 28, 6);
    data = save(data, "2026-06-06", 33, 5);
    data = save(data, "2026-06-08", 34);

    const removed = data.entries.find((entry) => entry.date === "2026-06-06");
    expect(removed).toBeTruthy();
    if (!removed) return;

    data = deleteProgressEntry(data, removed.id);
    const entry = data.entries.find((item) => item.date === "2026-06-08");
    expect(entry?.dailyPages).toBe(1);
    expect(entry?.page).toBe(29);
    expect(entry?.baselinePage).toBe(28);
  });

  it("rejects a backfill that would push later pages beyond total pages", () => {
    let data = save(seedBook(35), "2026-06-04", 22, 6);
    data = save(data, "2026-06-05", 28, 6);
    data = save(data, "2026-06-08", 34);
    const book = data.books[0];

    const result = upsertProgressEntry(data, book.id, "2026-06-06", 33, 5);

    expect(result.ok).toBe(false);
  });

  it("summarizes book progress, plans, and records for a period", () => {
    let data = seedBook(300);
    const book = data.books[0];
    data = save(data, "2026-05-29", 20);
    data = save(data, "2026-06-01", 35);
    data = save(data, "2026-06-03", 50);

    const planAdded = addDailyPlan(data, "2026-06-03", "整理高数错题", book.id);
    expect(planAdded.ok).toBe(true);
    if (!planAdded.ok) return;
    data = toggleDailyPlan(planAdded.data, planAdded.data.dailyPlans[0].id);

    const habitAdded = addRecurringPlan(data, "高数例题", book.id, "2026-06-01");
    expect(habitAdded.ok).toBe(true);
    if (!habitAdded.ok) return;
    data = toggleRecurringPlanForDate(habitAdded.data, habitAdded.data.recurringPlans[0].id, "2026-06-02");

    const recordAdded = addStudyRecord(
      data,
      "2026-06-03",
      "高数复盘",
      "",
      book.id,
      null,
      null,
      [],
    );
    expect(recordAdded.ok).toBe(true);
    if (!recordAdded.ok) return;
    data = recordAdded.data;

    const period = getBookPeriodStats(data, book.id, "7d", "2026-06-04");

    expect(period.startDate).toBe("2026-05-29");
    expect(period.endDate).toBe("2026-06-04");
    expect(period.totalPages).toBe(50);
    expect(period.activeDays).toBe(3);
    expect(period.donePlans).toBe(2);
    expect(period.totalPlans).toBe(5);
    expect(period.planCompletionPercent).toBe(40);
    expect(period.recordCount).toBe(1);
  });

  it("calculates required daily pages from the current round deadline", () => {
    const added = addBook(createEmptyData(), "英语阅读", 100, "英语", "2026-05-30");
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    let data = added.data;
    data = save(data, "2026-05-27", 20);
    const stats = getBookStats(data.books[0], data.entries, "2026-05-27", data.roundGoals);

    expect(stats.roundDeadline).toBe("2026-05-30");
    expect(stats.daysToDeadline).toBe(3);
    expect(stats.dailyRequiredPages).toBe(27);
    expect(stats.deadlineStatus).toBe("active");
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
    expect(plan.isImportant).toBe(false);

    data = toggleDailyPlan(data, plan.id);
    expect(data.dailyPlans[0].isDone).toBe(true);

    data = toggleDailyPlanImportant(data, plan.id);
    expect(data.dailyPlans[0].isImportant).toBe(true);

    const updated = updateDailyPlan(data, plan.id, "背单词 150 个", null);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    expect(data.dailyPlans[0].title).toBe("背单词 150 个");
    expect(data.dailyPlans[0].bookId).toBeNull();

    data = deleteDailyPlan(data, plan.id);
    expect(getPlansForDate(data.dailyPlans, "2026-05-20")).toHaveLength(0);
  });

  it("can complete a linked daily plan without toggling it back", () => {
    let data = seedBook(300);
    const added = addDailyPlan(data, "2026-05-20", "整理错题", null);
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const plan = data.dailyPlans[0];

    data = completeDailyPlan(data, plan.id);
    expect(data.dailyPlans[0].isDone).toBe(true);

    data = completeDailyPlan(data, plan.id);
    expect(data.dailyPlans[0].isDone).toBe(true);
  });

  it("shows active recurring plans every day and stores completion per date", () => {
    let data = seedBook(300);
    const book = data.books[0];
    const added = addRecurringPlan(data, "背英语单词 100 个", book.id, "2026-05-20");

    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const habit = data.recurringPlans[0];

    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-19")).toHaveLength(0);
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-20")[0].title).toBe(
      "背英语单词 100 个",
    );
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-21")[0].id).toBe(habit.id);
    expect(data.recurringPlans[0].isImportant).toBe(false);

    data = toggleRecurringPlanForDate(data, habit.id, "2026-05-20");

    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-20")?.isDone).toBe(true);
    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-21")).toBeNull();

    const updated = updateRecurringPlan(data, habit.id, "背单词复盘", null);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    expect(data.recurringPlans[0].title).toBe("背单词复盘");
    expect(data.recurringPlans[0].bookId).toBeNull();

    data = toggleRecurringPlanImportant(data, habit.id);
    expect(data.recurringPlans[0].isImportant).toBe(true);

    data = toggleRecurringPlanActive(data, habit.id, "2026-05-22");
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-22")).toHaveLength(0);
    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-20")?.isDone).toBe(true);
  });

  it("can complete a linked recurring plan for one date without toggling it back", () => {
    let data = seedBook(300);
    const added = addRecurringPlan(data, "背单词", null, "2026-05-20");
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const habit = data.recurringPlans[0];

    data = completeRecurringPlanForDate(data, habit.id, "2026-05-20");
    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-20")?.isDone).toBe(true);
    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-21")).toBeNull();

    data = completeRecurringPlanForDate(data, habit.id, "2026-05-20");
    expect(data.recurringPlanLogs).toHaveLength(1);
    expect(getRecurringPlanLog(data.recurringPlanLogs, habit.id, "2026-05-20")?.isDone).toBe(true);
  });

  it("hides a recurring plan starting from the day it is deactivated", () => {
    let data = seedBook(300);
    const added = addRecurringPlan(data, "背单词", null, "2026-05-10");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    data = added.data;
    const habit = data.recurringPlans[0];

    // 在 2026-05-15 停用
    data = toggleRecurringPlanActive(data, habit.id, "2026-05-15");

    // 历史日期仍然显示
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-14")).toHaveLength(1);
    // 停用当天起不再显示
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-15")).toHaveLength(0);
    expect(getActiveRecurringPlansForDate(data.recurringPlans, "2026-05-16")).toHaveLength(0);
  });

  it("adds, updates, and deletes study notes", () => {
    let data = seedBook(300);
    const added = addStudyNote(data, "阶段调整", "英语每天加 30 分钟", 2);

    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    expect(data.notes[0].title).toBe("阶段调整");
    expect(data.notes[0].body).toBe("英语每天加 30 分钟");
    expect(data.notes[0].colorIndex).toBe(2);

    const updated = updateStudyNote(data, data.notes[0].id, "本周计划", "数学复盘错题", 1);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    expect(data.notes[0].title).toBe("本周计划");
    expect(data.notes[0].body).toBe("数学复盘错题");
    expect(data.notes[0].colorIndex).toBe(1);

    data = deleteStudyNote(data, data.notes[0].id);
    expect(data.notes).toHaveLength(0);
  });

  it("adds, updates, and deletes study records with asset metadata", () => {
    let data = seedBook(300);
    const book = data.books[0];
    data = addStudyAssets(data, [
      {
        id: "asset_1",
        originalName: "打卡.png",
        mimeType: "image/png",
        size: 1024,
        extension: "png",
        originalPath: "uploads/2026-05/asset_1.png",
        thumbPath: "uploads/2026-05/asset_1.thumb.jpg",
        createdAt: "2026-05-20T00:00:00.000Z",
      },
    ]);

    const added = addStudyRecord(
      data,
      "2026-05-20",
      "英语单词打卡",
      "完成 100 个",
      book.id,
      null,
      null,
      ["asset_1"],
    );
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const record = data.studyRecords[0];
    expect(record.assetIds).toEqual(["asset_1"]);
    expect(record.bookId).toBe(book.id);
    expect(data.studyAssets).toHaveLength(1);

    const updated = updateStudyRecord(data, record.id, "单词复盘", "错词已整理", null, null, null);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    data = updated.data;
    expect(data.studyRecords[0].title).toBe("单词复盘");
    expect(data.studyRecords[0].bookId).toBeNull();

    data = deleteStudyRecord(data, record.id);
    expect(data.studyRecords).toHaveLength(0);
    expect(data.studyAssets).toHaveLength(0);
  });

  it("updates study record image lists", () => {
    let data = seedBook(300);
    data = addStudyAssets(data, [
      {
        id: "asset_1",
        originalName: "before.png",
        mimeType: "image/png",
        size: 1024,
        extension: "png",
        originalPath: "uploads/2026-06/asset_1.png",
        thumbPath: "uploads/2026-06/asset_1.thumb.jpg",
        createdAt: "2026-06-10T00:00:00.000Z",
      },
      {
        id: "asset_2",
        originalName: "after.png",
        mimeType: "image/png",
        size: 2048,
        extension: "png",
        originalPath: "uploads/2026-06/asset_2.png",
        thumbPath: "uploads/2026-06/asset_2.thumb.jpg",
        createdAt: "2026-06-10T00:01:00.000Z",
      },
    ]);

    const added = addStudyRecord(data, "2026-06-10", "代码机试", "", null, null, null, [
      "asset_1",
    ]);
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    data = added.data;
    const updated = updateStudyRecord(
      data,
      data.studyRecords[0].id,
      "",
      "",
      null,
      null,
      null,
      ["asset_2"],
    );

    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.data.studyRecords[0].title).toBe("学习足迹");
    expect(updated.data.studyRecords[0].note).toBe("");
    expect(updated.data.studyRecords[0].assetIds).toEqual(["asset_2"]);
  });

  it("supports starting a new review round after completing the current one", () => {
    let data = save(seedBook(100), "2026-05-20", 100);
    const book = data.books[0];

    // 第一轮完成
    let stats = getBookStats(book, data.entries, "2026-05-20");
    expect(stats.isComplete).toBe(true);
    expect(stats.currentRound).toBe(1);
    expect(stats.completedRounds).toBe(1);

    // 开启第二轮
    const next = startNewRound(data, book.id);
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    data = next.data;

    const updatedBook = data.books[0];
    expect(updatedBook.currentRound).toBe(2);

    stats = getBookStats(updatedBook, data.entries, "2026-05-21");
    expect(stats.currentRound).toBe(2);
    expect(stats.completedRounds).toBe(1);
    expect(stats.currentPage).toBe(0);
    expect(stats.isComplete).toBe(false);
    expect(stats.rounds).toHaveLength(2);
    expect(stats.rounds[0].isComplete).toBe(true);
    expect(stats.rounds[1].isComplete).toBe(false);

    // 第二轮记录从 0 开始，不影响第一轮
    data = save(data, "2026-05-21", 25);
    stats = getBookStats(data.books[0], data.entries, "2026-05-21");
    expect(stats.currentPage).toBe(25);
    expect(stats.completedRounds).toBe(1);
    expect(stats.rounds[0].maxPage).toBe(100);
    expect(stats.rounds[1].maxPage).toBe(25);
  });

  it("rejects starting a new round when current round not complete", () => {
    const data = save(seedBook(100), "2026-05-20", 50);
    const result = startNewRound(data, data.books[0].id);
    expect(result.ok).toBe(false);
  });

  it("supports notes with due date and toggling done", () => {
    let data = seedBook(300);
    const added = addStudyNote(data, "提交开题报告", "记得 5 月底前", 1, "2026-05-31");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    data = added.data;

    expect(data.notes[0].dueDate).toBe("2026-05-31");
    expect(data.notes[0].isDone).toBe(false);

    const updated = updateStudyNote(
      data,
      data.notes[0].id,
      "提交开题报告",
      "已联系导师",
      1,
      "2026-06-05",
    );
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    data = updated.data;
    expect(data.notes[0].dueDate).toBe("2026-06-05");

    data = toggleStudyNoteDone(data, data.notes[0].id);
    expect(data.notes[0].isDone).toBe(true);
  });

  it("deletes a recurring plan and removes its logs", () => {
    let data = seedBook(300);
    const added = addRecurringPlan(data, "背单词", null, "2026-05-20");
    if (!added.ok) return;
    data = added.data;
    const habit = data.recurringPlans[0];

    data = toggleRecurringPlanForDate(data, habit.id, "2026-05-20");
    data = toggleRecurringPlanForDate(data, habit.id, "2026-05-21");
    expect(data.recurringPlanLogs).toHaveLength(2);

    data = deleteRecurringPlan(data, habit.id);
    expect(data.recurringPlans).toHaveLength(0);
    expect(data.recurringPlanLogs).toHaveLength(0);
  });
});
