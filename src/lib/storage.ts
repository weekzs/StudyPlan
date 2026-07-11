import type {
  AppData,
  Book,
  DailyPlan,
  ProgressEntry,
  RecurringPlan,
  RecurringPlanLog,
  RoundGoal,
  StudyAsset,
  StudyNote,
  StudyRecord,
} from "../types";
import { createDefaultExamCountdown } from "./progress";

const DATA_API_URL = "/api/data";
const REQUEST_TIMEOUT_MS = 15_000;

export class RevisionConflictError extends Error {
  readonly currentRevision: number | null;

  constructor(currentRevision: number | null = null) {
    super("数据已在其他页面更新，已重新载入最新版本。请检查后重试。");
    this.name = "RevisionConflictError";
    this.currentRevision = currentRevision;
  }
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}) {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("数据服务响应超时，请检查服务后重试。");
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

type StoredEntry = Partial<ProgressEntry> & Pick<ProgressEntry, "id" | "bookId" | "date" | "page">;
type StoredBook = Partial<Book> & Pick<Book, "id" | "title" | "totalPages">;

type StoredData = {
  version?: number;
  revision?: number;
  books?: StoredBook[];
  entries?: StoredEntry[];
  examCountdown?: AppData["examCountdown"];
  dailyPlans?: Partial<DailyPlan>[];
  recurringPlans?: Partial<RecurringPlan>[];
  recurringPlanLogs?: Partial<RecurringPlanLog>[];
  notes?: Partial<StudyNote>[];
  roundGoals?: Partial<RoundGoal>[];
  studyAssets?: Partial<StudyAsset>[];
  studyRecords?: Partial<StudyRecord>[];
};

function normalizeBook(book: StoredBook): Book {
  return {
    id: book.id,
    title: book.title,
    totalPages: Number.isFinite(book.totalPages) ? Number(book.totalPages) : 0,
    colorIndex: typeof book.colorIndex === "number" ? Number(book.colorIndex) : 0,
    currentRound:
      typeof book.currentRound === "number" && book.currentRound >= 1
        ? Math.floor(book.currentRound)
        : 1,
    category:
      typeof book.category === "string" && book.category.trim()
        ? book.category.trim()
        : null,
    predictionPaused: Boolean(book.predictionPaused),
    timelineHidden: Boolean(book.timelineHidden),
    createdAt: book.createdAt ?? new Date().toISOString(),
    updatedAt: book.updatedAt ?? new Date().toISOString(),
  };
}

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
    round:
      typeof entry.round === "number" && entry.round >= 1 ? Math.floor(entry.round) : 1,
    createdAt: entry.createdAt ?? new Date().toISOString(),
    updatedAt: entry.updatedAt ?? new Date().toISOString(),
  };
}

function normalizeDailyPlan(plan: Partial<DailyPlan>): DailyPlan | null {
  if (!plan.id || !plan.date || !plan.title) {
    return null;
  }

  const createdAt = plan.createdAt ?? new Date().toISOString();

  return {
    id: String(plan.id),
    date: String(plan.date),
    title: String(plan.title),
    bookId: plan.bookId ? String(plan.bookId) : null,
    isDone: Boolean(plan.isDone),
    isImportant: Boolean(plan.isImportant),
    createdAt,
    updatedAt: plan.updatedAt ?? createdAt,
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
    isImportant: Boolean(plan.isImportant),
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
    bookId: note.bookId ? String(note.bookId) : null,
    assetIds: Array.isArray(note.assetIds)
      ? Array.from(new Set(note.assetIds.map(String)))
      : [],
    dueDate: typeof note.dueDate === "string" && note.dueDate ? note.dueDate : null,
    isDone: Boolean(note.isDone),
    isArchived: Boolean(note.isArchived),
    archivedAt: typeof note.archivedAt === "string" && note.archivedAt ? note.archivedAt : null,
    createdAt,
    updatedAt: note.updatedAt ?? createdAt,
  };
}

function normalizeRoundGoal(goal: Partial<RoundGoal>): RoundGoal | null {
  if (!goal.id || !goal.bookId || !goal.deadline) {
    return null;
  }

  const createdAt = goal.createdAt ?? new Date().toISOString();

  return {
    id: String(goal.id),
    bookId: String(goal.bookId),
    round:
      typeof goal.round === "number" && goal.round >= 1 ? Math.floor(goal.round) : 1,
    deadline: String(goal.deadline),
    createdAt,
    updatedAt: goal.updatedAt ?? createdAt,
  };
}

function normalizeStudyAsset(asset: Partial<StudyAsset>): StudyAsset | null {
  if (!asset.id || !asset.originalPath || !asset.thumbPath) {
    return null;
  }

  const mimeType = typeof asset.mimeType === "string" ? asset.mimeType : "image/jpeg";
  const extension =
    asset.extension === "png" || asset.extension === "webp" || asset.extension === "jpg"
      ? asset.extension
      : mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";

  return {
    id: String(asset.id),
    originalName: String(asset.originalName ?? "学习足迹图片"),
    mimeType,
    size: Number.isFinite(asset.size) ? Number(asset.size) : 0,
    extension,
    originalPath: String(asset.originalPath),
    thumbPath: String(asset.thumbPath),
    createdAt: asset.createdAt ?? new Date().toISOString(),
  };
}

function normalizeStudyRecord(record: Partial<StudyRecord>): StudyRecord | null {
  if (!record.id || !record.date) {
    return null;
  }

  const createdAt = record.createdAt ?? new Date().toISOString();

  return {
    id: String(record.id),
    date: String(record.date),
    title: String(record.title ?? "学习足迹"),
    note: String(record.note ?? ""),
    bookId: record.bookId ? String(record.bookId) : null,
    dailyPlanId: record.dailyPlanId ? String(record.dailyPlanId) : null,
    recurringPlanId: record.recurringPlanId ? String(record.recurringPlanId) : null,
    assetIds: Array.isArray(record.assetIds)
      ? Array.from(new Set(record.assetIds.map(String)))
      : [],
    createdAt,
    updatedAt: record.updatedAt ?? createdAt,
  };
}

export function normalizeData(rawData: StoredData): AppData | null {
  if (!Array.isArray(rawData.books) || !Array.isArray(rawData.entries)) {
    return null;
  }

  const books = rawData.books.map(normalizeBook);
  const entries = rawData.entries.map(normalizeEntry);

  // 数据迁移：v4 及更早版本，每本书的 currentRound 应该取该书 entries 的最大 round
  // 这里只在某书 currentRound 仍为 1 但已有较大 round 的记录时调整
  const roundByBook = new Map<string, number>();
  for (const entry of entries) {
    const prev = roundByBook.get(entry.bookId) ?? 1;
    if (entry.round > prev) roundByBook.set(entry.bookId, entry.round);
  }
  const migratedBooks = books.map((book) => {
    const maxRoundFromEntries = roundByBook.get(book.id) ?? 1;
    if (book.currentRound < maxRoundFromEntries) {
      return { ...book, currentRound: maxRoundFromEntries };
    }
    return book;
  });

  return {
    version: 10,
    revision:
      typeof rawData.revision === "number" &&
      Number.isSafeInteger(rawData.revision) &&
      rawData.revision >= 0
        ? rawData.revision
        : 0,
    books: migratedBooks,
    entries,
    examCountdown: rawData.examCountdown ?? createDefaultExamCountdown(),
    dailyPlans: Array.isArray(rawData.dailyPlans)
      ? rawData.dailyPlans
          .map(normalizeDailyPlan)
          .filter((plan): plan is DailyPlan => plan !== null)
      : [],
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
    roundGoals: Array.isArray(rawData.roundGoals)
      ? rawData.roundGoals
          .map(normalizeRoundGoal)
          .filter((goal): goal is RoundGoal => goal !== null)
      : [],
    studyAssets: Array.isArray(rawData.studyAssets)
      ? rawData.studyAssets
          .map(normalizeStudyAsset)
          .filter((asset): asset is StudyAsset => asset !== null)
      : [],
    studyRecords: Array.isArray(rawData.studyRecords)
      ? rawData.studyRecords
          .map(normalizeStudyRecord)
          .filter((record): record is StudyRecord => record !== null)
      : [],
  };
}

export async function loadData(): Promise<AppData> {
  const response = await fetchWithTimeout(DATA_API_URL, {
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

export async function saveData(data: AppData): Promise<AppData> {
  const normalized = normalizeData(data);
  if (!normalized) {
    throw new Error("待保存的数据格式不正确，已取消保存以保护现有数据。");
  }

  const response = await fetchWithTimeout(DATA_API_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(normalized),
  });

  if (response.status === 409) {
    const body = (await response.json().catch(() => null)) as
      | { currentRevision?: number }
      | null;
    throw new RevisionConflictError(
      typeof body?.currentRevision === "number" ? body.currentRevision : null,
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `保存失败，数据服务返回 ${response.status}。`);
  }

  const saved = normalizeData((await response.json()) as StoredData);
  if (!saved) {
    throw new Error("服务端返回的数据格式不正确，请重新载入页面。");
  }
  return saved;
}
