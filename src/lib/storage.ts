import type {
  AppData,
  ProgressEntry,
  RecurringPlan,
  RecurringPlanLog,
  StudyNote,
} from "../types";
import { createDefaultExamCountdown, createEmptyData } from "./progress";

const DATA_API_URL = "/api/data";

type StoredEntry = Partial<ProgressEntry> & Pick<ProgressEntry, "id" | "bookId" | "date" | "page">;

type StoredData = {
  version?: number;
  books?: AppData["books"];
  entries?: StoredEntry[];
  examCountdown?: AppData["examCountdown"];
  dailyPlans?: AppData["dailyPlans"];
  recurringPlans?: Partial<RecurringPlan>[];
  recurringPlanLogs?: Partial<RecurringPlanLog>[];
  notes?: Partial<StudyNote>[];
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

function normalizeRecurringPlan(plan: Partial<RecurringPlan>): RecurringPlan | null {
  if (!plan.id || !plan.title) {
    return null;
  }

  const createdAt = plan.createdAt ?? new Date().toISOString();

  return {
    id: String(plan.id),
    title: String(plan.title),
    bookId: plan.bookId ? String(plan.bookId) : null,
    isActive: plan.isActive ?? true,
    startDate: plan.startDate ?? String(createdAt).slice(0, 10),
    endedAt: plan.endedAt ? String(plan.endedAt) : null,
    createdAt,
    updatedAt: plan.updatedAt ?? createdAt,
  };
}

function normalizeRecurringPlanLog(log: Partial<RecurringPlanLog>): RecurringPlanLog | null {
  if (!log.id || !log.recurringPlanId || !log.date) {
    return null;
  }

  const createdAt = log.createdAt ?? new Date().toISOString();

  return {
    id: String(log.id),
    recurringPlanId: String(log.recurringPlanId),
    date: String(log.date),
    isDone: Boolean(log.isDone),
    createdAt,
    updatedAt: log.updatedAt ?? createdAt,
  };
}

function normalizeStudyNote(note: Partial<StudyNote>): StudyNote | null {
  if (!note.id || (!note.title && !note.body)) {
    return null;
  }

  const createdAt = note.createdAt ?? new Date().toISOString();

  return {
    id: String(note.id),
    title: String(note.title ?? "复习便签"),
    body: String(note.body ?? ""),
    colorIndex:
      typeof note.colorIndex === "number" && Number.isFinite(note.colorIndex)
        ? Number(note.colorIndex)
        : 0,
    createdAt,
    updatedAt: note.updatedAt ?? createdAt,
  };
}

export function normalizeData(rawData: StoredData): AppData | null {
  if (!Array.isArray(rawData.books) || !Array.isArray(rawData.entries)) {
    return null;
  }

  return {
    version: 4,
    books: rawData.books,
    entries: rawData.entries.map(normalizeEntry),
    examCountdown: rawData.examCountdown ?? createDefaultExamCountdown(),
    dailyPlans: Array.isArray(rawData.dailyPlans) ? rawData.dailyPlans : [],
    recurringPlans: Array.isArray(rawData.recurringPlans)
      ? rawData.recurringPlans
          .map(normalizeRecurringPlan)
          .filter((plan): plan is RecurringPlan => plan !== null)
      : [],
    recurringPlanLogs: Array.isArray(rawData.recurringPlanLogs)
      ? rawData.recurringPlanLogs
          .map(normalizeRecurringPlanLog)
          .filter((log): log is RecurringPlanLog => log !== null)
      : [],
    notes: Array.isArray(rawData.notes)
      ? rawData.notes.map(normalizeStudyNote).filter((note): note is StudyNote => note !== null)
      : [],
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
