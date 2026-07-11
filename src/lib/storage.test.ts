import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadData,
  normalizeData,
  RevisionConflictError,
  saveData,
} from "./storage";

function mockFetch(handler: (input: RequestInfo | URL, init?: RequestInit) => Response) {
  vi.stubGlobal("fetch", vi.fn(handler));
}

describe("storage API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("migrates v1 data to v10 with empty plans, habits, notes, records, and auto entries", () => {
    const data = normalizeData({
      version: 1,
      books: [
        {
          id: "book_1",
          title: "高数",
          totalPages: 300,
          colorIndex: 0,
          createdAt: "2026-05-20T00:00:00.000Z",
          updatedAt: "2026-05-20T00:00:00.000Z",
        },
      ],
      entries: [
        {
          id: "entry_1",
          bookId: "book_1",
          date: "2026-05-20",
          page: 30,
          dailyPages: 30,
          createdAt: "2026-05-20T00:00:00.000Z",
          updatedAt: "2026-05-20T00:00:00.000Z",
        },
      ],
      examCountdown: {
        title: "我的考研",
        targetDate: "2026-12-20",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
    });

    expect(data?.version).toBe(10);
    expect(data?.revision).toBe(0);
    expect(data?.dailyPlans).toEqual([]);
    expect(data?.recurringPlans).toEqual([]);
    expect(data?.recurringPlanLogs).toEqual([]);
    expect(data?.notes).toEqual([]);
    expect(data?.roundGoals).toEqual([]);
    expect(data?.studyAssets).toEqual([]);
    expect(data?.studyRecords).toEqual([]);
    expect(data?.entries[0].dailyPagesMode).toBe("auto");
    expect(data?.books[0].predictionPaused).toBe(false);
    expect(data?.books[0].timelineHidden).toBe(false);
    expect(data?.examCountdown.title).toBe("我的考研");
  });

  it("loads data from the Docker API endpoint", async () => {
    mockFetch(() =>
      new Response(
        JSON.stringify({
          version: 3,
          books: [],
          entries: [],
          dailyPlans: [],
          examCountdown: {
            title: "2027 考研初试",
            targetDate: "2026-12-19",
            updatedAt: "2026-05-20T00:00:00.000Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const data = await loadData();

    expect(data.version).toBe(10);
    expect(fetch).toHaveBeenCalledWith(
      "/api/data",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("saves data to the Docker API endpoint", async () => {
    mockFetch((_input, init) => {
      expect(init?.method).toBe("PUT");
      expect(init?.body).toContain('"version":10');
      const submitted = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ ...submitted, revision: 1 }), { status: 200 });
    });

    await saveData({
      version: 10,
      revision: 0,
      books: [],
      entries: [],
      dailyPlans: [],
      recurringPlans: [],
      recurringPlanLogs: [],
      notes: [],
      roundGoals: [],
      studyAssets: [],
      studyRecords: [],
      examCountdown: {
        title: "2027 考研初试",
        targetDate: "2026-12-19",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
    });

    expect(fetch).toHaveBeenCalledOnce();
  });

  it("surfaces revision conflicts with the current server revision", async () => {
    mockFetch(
      () =>
        new Response(JSON.stringify({ currentRevision: 4 }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const data = normalizeData({
      version: 10,
      revision: 3,
      books: [],
      entries: [],
    });
    expect(data).not.toBeNull();

    await expect(saveData(data!)).rejects.toMatchObject({
      name: RevisionConflictError.name,
      currentRevision: 4,
    });
  });

  it("migrates plan importance flags with safe defaults", () => {
    const data = normalizeData({
      version: 6,
      books: [],
      entries: [],
      dailyPlans: [
        {
          id: "plan_1",
          date: "2026-06-03",
          title: "整理错题",
          bookId: null,
          isDone: false,
        },
        {
          id: "plan_2",
          date: "2026-06-03",
          title: "背单词",
          bookId: null,
          isDone: false,
          isImportant: true,
        },
      ],
      recurringPlans: [
        {
          id: "habit_1",
          title: "单词x2",
          bookId: null,
          isActive: true,
          startDate: "2026-06-01",
          isImportant: true,
        },
      ],
    });

    expect(data?.version).toBe(10);
    expect(data?.dailyPlans[0].isImportant).toBe(false);
    expect(data?.dailyPlans[1].isImportant).toBe(true);
    expect(data?.recurringPlans[0].isImportant).toBe(true);
  });

  it("migrates prediction pause flags with safe defaults", () => {
    const data = normalizeData({
      version: 7,
      books: [
        {
          id: "book_1",
          title: "same",
          totalPages: 300,
          predictionPaused: true,
        },
        {
          id: "book_2",
          title: "same",
          totalPages: 200,
        },
      ],
      entries: [],
    });

    expect(data?.version).toBe(10);
    expect(data?.books[0].predictionPaused).toBe(true);
    expect(data?.books[1].predictionPaused).toBe(false);
    expect(data?.books[0].timelineHidden).toBe(false);
    expect(data?.books[1].timelineHidden).toBe(false);
  });

  it("migrates notes to book-aware markdown notes with image defaults", () => {
    const data = normalizeData({
      version: 8,
      books: [],
      entries: [],
      notes: [
        {
          id: "note_1",
          title: "复盘",
          body: "见 /books/book_1",
          colorIndex: 0,
        },
      ],
    });

    expect(data?.version).toBe(10);
    expect(data?.notes[0].bookId).toBeNull();
    expect(data?.notes[0].assetIds).toEqual([]);
  });

  it("migrates v9 revision and preserves more than six asset references", () => {
    const assets = Array.from({ length: 7 }, (_, index) => ({
      id: `asset_${index}`,
      originalName: `${index}.png`,
      mimeType: "image/png",
      size: 10,
      extension: "png" as const,
      originalPath: `uploads/2026-07/asset_${index}.png`,
      thumbPath: `uploads/2026-07/asset_${index}.thumb.jpg`,
      createdAt: "2026-07-11T00:00:00.000Z",
    }));
    const data = normalizeData({
      version: 9,
      books: [],
      entries: [],
      studyAssets: assets,
      notes: [
        {
          id: "note_7",
          title: "七张图",
          body: "复习",
          assetIds: assets.map((asset) => asset.id),
        },
      ],
    });

    expect(data?.version).toBe(10);
    expect(data?.revision).toBe(0);
    expect(data?.notes[0].assetIds).toHaveLength(7);
  });
});
