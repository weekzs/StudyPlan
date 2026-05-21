import type { AppData, ProgressEntry } from "../types";
import { createDefaultExamCountdown, createEmptyData } from "./progress";

const DATA_API_URL = "/api/data";

type StoredEntry = Partial<ProgressEntry> & Pick<ProgressEntry, "id" | "bookId" | "date" | "page">;

type StoredData = {
  version?: number;
  books?: AppData["books"];
  entries?: StoredEntry[];
  examCountdown?: AppData["examCountdown"];
  dailyPlans?: AppData["dailyPlans"];
};

function normalizeEntry(entry: StoredEntry): ProgressEntry {
  const mode = entry.dailyPagesMode === "manual" ? "manual" : "auto";
  const dailyPages = Number.isFinite(entry.dailyPages) ? Number(entry.dailyPages) : 0;
  const manualDailyPages =
    mode === "manual"
      ? Number.isFinite(entry.manualDailyPages)
        ? Number(entry.manualDailyPages)
        : dailyPages
      : undefined;

  return {
    id: entry.id,
    bookId: entry.bookId,
    date: entry.date,
    page: Number.isFinite(entry.page) ? Number(entry.page) : 0,
    dailyPages,
    dailyPagesMode: mode,
    manualDailyPages,
    baselinePage: Number.isFinite(entry.baselinePage) ? Number(entry.baselinePage) : undefined,
    createdAt: entry.createdAt ?? new Date().toISOString(),
    updatedAt: entry.updatedAt ?? new Date().toISOString(),
  };
}

export function normalizeData(rawData: StoredData): AppData | null {
  if (!Array.isArray(rawData.books) || !Array.isArray(rawData.entries)) {
    return null;
  }

  return {
    version: 3,
    books: rawData.books,
    entries: rawData.entries.map(normalizeEntry),
    examCountdown: rawData.examCountdown ?? createDefaultExamCountdown(),
    dailyPlans: Array.isArray(rawData.dailyPlans) ? rawData.dailyPlans : [],
  };
}

export async function loadData(): Promise<AppData> {
  const response = await fetch(DATA_API_URL, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`数据服务暂时不可用（${response.status}）。`);
  }

  const parsed = (await response.json()) as StoredData;
  const normalized = normalizeData(parsed);

  if (!normalized) {
    throw new Error("数据文件格式不正确，无法启动应用。");
  }

  return normalized;
}

export async function saveData(data: AppData): Promise<void> {
  const normalized = normalizeData(data) ?? createEmptyData();
  const response = await fetch(DATA_API_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(normalized),
  });

  if (!response.ok) {
    throw new Error(`保存失败，数据服务返回 ${response.status}。`);
  }
}
