import type {
  AppData,
  Book,
  ProgressEntry,
  RecurringPlan,
  RecurringPlanLog,
  RoundGoal,
  StudyAsset,
  StudyNote,
  StudyRecord,
} from "../types";
import { createDefaultExamCountdown, createEmptyData } from "./progress";

const DATA_API_URL = "/api/data";

type StoredEntry = Partial<ProgressEntry> & Pick<ProgressEntry, "id" | "bookId" | "date" | "page">;
type StoredBook = Partial<Book> & Pick<Book, "id" | "title" | "totalPages">;

type StoredData = {
  version?: number;
  books?: StoredBook[];
  entries?: StoredEntry[];
  examCountdown?: AppData["examCountdown"];
  dailyPlans?: AppData["dailyPlans"];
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
    originalName: String(asset.originalName ?? "学习记录图片"),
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
    title: String(record.title ?? "学习记录"),
    note: String(record.note ?? ""),
    bookId: record.bookId ? String(record.bookId) : null,
    dailyPlanId: record.dailyPlanId ? String(record.dailyPlanId) : null,
    recurringPlanId: record.recurringPlanId ? String(record.recurringPlanId) : null,
    assetIds: Array.isArray(record.assetIds) ? record.assetIds.map(String).slice(0, 6) : [],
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
    version: 6,
    books: migratedBooks,
    entries,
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
