import { afterEach, describe, expect, it, vi } from "vitest";
import { loadData, normalizeData, saveData } from "./storage";

function mockFetch(handler: (input: RequestInfo | URL, init?: RequestInit) => Response) {
  vi.stubGlobal("fetch", vi.fn(handler));
}

describe("storage API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("migrates v1 data to v6 with empty plans, habits, notes, records, and auto entries", () => {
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

    expect(data?.version).toBe(6);
    expect(data?.dailyPlans).toEqual([]);
    expect(data?.recurringPlans).toEqual([]);
    expect(data?.recurringPlanLogs).toEqual([]);
    expect(data?.notes).toEqual([]);
    expect(data?.roundGoals).toEqual([]);
    expect(data?.studyAssets).toEqual([]);
    expect(data?.studyRecords).toEqual([]);
    expect(data?.entries[0].dailyPagesMode).toBe("auto");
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

    expect(data.version).toBe(6);
    expect(fetch).toHaveBeenCalledWith("/api/data", {
      headers: { Accept: "application/json" },
    });
  });

  it("saves data to the Docker API endpoint", async () => {
    mockFetch((_input, init) => {
      expect(init?.method).toBe("PUT");
      expect(init?.body).toContain('"version":6');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    await saveData({
      version: 6,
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
});
