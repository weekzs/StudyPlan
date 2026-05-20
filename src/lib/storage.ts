import type { AppData } from "../types";
import { createDefaultExamCountdown, createEmptyData } from "./progress";

const STORAGE_KEY = "study-plan:data:v1";

export function loadData(): AppData {
  if (typeof window === "undefined") {
    return createEmptyData();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyData();
    }

    const parsed = JSON.parse(raw) as Partial<AppData>;

    if (parsed.version !== 1 || !Array.isArray(parsed.books) || !Array.isArray(parsed.entries)) {
      return createEmptyData();
    }

    return {
      version: 1,
      books: parsed.books,
      entries: parsed.entries,
      examCountdown: parsed.examCountdown ?? createDefaultExamCountdown(),
    };
  } catch {
    return createEmptyData();
  }
}

export function saveData(data: AppData): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
