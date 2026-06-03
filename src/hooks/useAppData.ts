import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppData, BookStats, StudyAsset } from "../types";
import {
  addBook,
  addDailyPlan,
  addRecurringPlan,
  addStudyAssets,
  addStudyNote,
  addStudyRecord,
  archiveStudyNote,
  completeDailyPlan,
  completeRecurringPlanForDate,
  createEmptyData,
  deleteBook,
  deleteDailyPlan,
  deleteProgressEntry,
  deleteRecurringPlan,
  deleteStudyNote,
  deleteStudyRecord,
  getBookStats,
  startNewRound,
  toggleDailyPlan,
  toggleRecurringPlanActive,
  toggleRecurringPlanForDate,
  toggleStudyNoteDone,
  unarchiveStudyNote,
  updateBook,
  updateDailyPlan,
  updateRecurringPlan,
  updateStudyNote,
  updateStudyRecord,
  upsertProgressEntry,
} from "../lib/progress";
import { loadData, saveData } from "../lib/storage";
import { monthString, todayString } from "../lib/date";
import { deleteStudyAsset } from "../lib/assets";

export type NoticeType = "success" | "error";
export type Notice = { type: NoticeType; message: string } | null;

export function useAppData() {
  const today = todayString();
  const [data, setData] = useState<AppData>(() => createEmptyData());
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => monthString(today));
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [isExamSettingsOpen, setIsExamSettingsOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    void loadRemoteData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedBookId && !data.books.some((b) => b.id === selectedBookId)) {
      setSelectedBookId(null);
    }
    if (editingBookId && !data.books.some((b) => b.id === editingBookId)) {
      setEditingBookId(null);
    }
  }, [data.books, editingBookId, selectedBookId]);

  const bookStats: BookStats[] = useMemo(
    () => data.books.map((book) => getBookStats(book, data.entries, today, data.roundGoals)),
    [data.books, data.entries, data.roundGoals, today],
  );

  const selectedBook = useMemo(
    () => data.books.find((b) => b.id === selectedBookId) ?? null,
    [data.books, selectedBookId],
  );

  const editingBook = useMemo(
    () => data.books.find((b) => b.id === editingBookId) ?? null,
    [data.books, editingBookId],
  );

  const selectedStats = useMemo(
    () =>
      selectedBook ? getBookStats(selectedBook, data.entries, today, data.roundGoals) : null,
    [selectedBook, data.entries, data.roundGoals, today],
  );

  function showNotice(type: NoticeType, message: string) {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 3200);
  }

  function getStorageErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "数据服务暂时不可用。";
  }

  const loadRemoteData = useCallback(async () => {
    setStorageError(null);
    setIsDataLoaded(false);
    try {
      const loaded = await loadData();
      setData(loaded);
      setIsDataLoaded(true);
    } catch (error) {
      setStorageError(getStorageErrorMessage(error));
    }
  }, []);

  async function commitData(nextData: AppData, successMessage?: string): Promise<boolean> {
    setIsSaving(true);
    try {
      await saveData(nextData);
      setData(nextData);
      setStorageError(null);
      if (successMessage) showNotice("success", successMessage);
      return true;
    } catch (error) {
      showNotice("error", getStorageErrorMessage(error));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  const handleAddBook = useCallback(
    async (
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
    ): Promise<boolean> => {
      const result = addBook(data, title, totalPages, category ?? null, deadline ?? null);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      const newBook = result.data.books.at(-1);
      const saved = await commitData(result.data, "已添加新的学习项目。");
      if (saved) {
        setSelectedBookId(newBook?.id ?? null);
        setSelectedDate(null);
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUpdateBook = useCallback(
    async (
      bookId: string,
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
    ): Promise<boolean> => {
      const result = updateBook(data, bookId, title, totalPages, category ?? null, deadline ?? null);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      const saved = await commitData(result.data, "书籍信息已更新。");
      if (saved) setEditingBookId(null);
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteBook = useCallback(
    async (bookId: string) => {
      const book = data.books.find((b) => b.id === bookId);
      if (!book || !window.confirm(`删除「${book.title}」及其所有进度记录？`)) return;
      const saved = await commitData(deleteBook(data, bookId), "已删除学习项目。");
      if (saved) {
        setSelectedBookId(null);
        setSelectedDate(null);
        setEditingBookId(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUpdateExamCountdown = useCallback(
    async (title: string, targetDate: string): Promise<boolean> => {
      const trimmed = title.trim();
      if (!trimmed) {
        showNotice("error", "请输入考试名称。");
        return false;
      }
      if (!targetDate) {
        showNotice("error", "请选择考试日期。");
        return false;
      }
      const nextData: AppData = {
        ...data,
        examCountdown: { title: trimmed, targetDate, updatedAt: new Date().toISOString() },
      };
      const saved = await commitData(nextData, "考研倒计时已更新。");
      if (saved) setIsExamSettingsOpen(false);
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleSaveProgress = useCallback(
    async (
      bookId: string,
      date: string,
      page: number,
      manualDailyPages?: number | null,
    ): Promise<boolean> => {
      const result = upsertProgressEntry(data, bookId, date, page, manualDailyPages);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      const saved = await commitData(result.data, "进度已保存，预测日期已刷新。");
      if (saved) setVisibleMonth(monthString(date));
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteProgress = useCallback(
    async (entryId: string) => {
      await commitData(deleteProgressEntry(data, entryId), "记录已删除。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleStartNewRound = useCallback(
    async (bookId: string, deadline?: string | null): Promise<boolean> => {
      const result = startNewRound(data, bookId, deadline ?? null);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "已开启新一轮复习，进度从 0 开始。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleAddStudyRecord = useCallback(
    async (
      date: string,
      title: string,
      note: string,
      bookId: string | null,
      dailyPlanId: string | null,
      recurringPlanId: string | null,
      assets: StudyAsset[],
    ): Promise<boolean> => {
      const dataWithAssets = addStudyAssets(data, assets);
      const result = addStudyRecord(
        dataWithAssets,
        date,
        title,
        note,
        bookId,
        dailyPlanId,
        recurringPlanId,
        assets.map((asset) => asset.id),
      );
      if (!result.ok) {
        showNotice("error", result.message);
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
        return false;
      }
      let nextData = result.data;
      nextData = completeDailyPlan(nextData, dailyPlanId);
      nextData = completeRecurringPlanForDate(nextData, recurringPlanId, date);
      const saved = await commitData(nextData, "学习足迹已保存。");
      if (!saved) {
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUpdateStudyRecord = useCallback(
    async (
      recordId: string,
      title: string,
      note: string,
      bookId: string | null,
      dailyPlanId: string | null,
      recurringPlanId: string | null,
    ): Promise<boolean> => {
      const result = updateStudyRecord(
        data,
        recordId,
        title,
        note,
        bookId,
        dailyPlanId,
        recurringPlanId,
      );
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      const record = data.studyRecords.find((item) => item.id === recordId);
      let nextData = result.data;
      nextData = completeDailyPlan(nextData, dailyPlanId);
      nextData = completeRecurringPlanForDate(nextData, recurringPlanId, record?.date ?? today);
      return commitData(nextData, "学习足迹已更新。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteStudyRecord = useCallback(
    async (recordId: string) => {
      const record = data.studyRecords.find((item) => item.id === recordId);
      if (!record) return;
      if (!window.confirm("删除这条学习足迹和只属于它的图片？")) return;

      const remainingAssetIds = new Set(
        data.studyRecords
          .filter((item) => item.id !== recordId)
          .flatMap((item) => item.assetIds),
      );
      const orphanAssetIds = record.assetIds.filter((assetId) => !remainingAssetIds.has(assetId));
      await Promise.allSettled(orphanAssetIds.map((assetId) => deleteStudyAsset(assetId)));
      await commitData(deleteStudyRecord(data, recordId), "学习足迹已删除。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleAddDailyPlan = useCallback(
    async (date: string, title: string, bookId: string | null): Promise<boolean> => {
      const result = addDailyPlan(data, date, title, bookId);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "日常计划已添加。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUpdateDailyPlan = useCallback(
    async (planId: string, title: string, bookId: string | null): Promise<boolean> => {
      const result = updateDailyPlan(data, planId, title, bookId);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "日常计划已更新。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleToggleDailyPlan = useCallback(
    async (planId: string) => {
      await commitData(toggleDailyPlan(data, planId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteDailyPlan = useCallback(
    async (planId: string) => {
      await commitData(deleteDailyPlan(data, planId), "日常计划已删除。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleAddRecurringPlan = useCallback(
    async (title: string, bookId: string | null): Promise<boolean> => {
      const result = addRecurringPlan(data, title, bookId, today);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "每日习惯已添加。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, today],
  );

  const handleUpdateRecurringPlan = useCallback(
    async (planId: string, title: string, bookId: string | null): Promise<boolean> => {
      const result = updateRecurringPlan(data, planId, title, bookId);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "每日习惯已更新。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleToggleRecurringPlanActive = useCallback(
    async (planId: string) => {
      await commitData(toggleRecurringPlanActive(data, planId), "每日习惯状态已更新。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleToggleRecurringPlanForDate = useCallback(
    async (planId: string, date: string) => {
      await commitData(toggleRecurringPlanForDate(data, planId, date));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleAddStudyNote = useCallback(
    async (
      title: string,
      body: string,
      colorIndex?: number,
      dueDate?: string | null,
    ): Promise<boolean> => {
      const result = addStudyNote(data, title, body, colorIndex, dueDate);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "复习便签已添加。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUpdateStudyNote = useCallback(
    async (
      noteId: string,
      title: string,
      body: string,
      colorIndex: number,
      dueDate?: string | null,
    ): Promise<boolean> => {
      const result = updateStudyNote(data, noteId, title, body, colorIndex, dueDate);
      if (!result.ok) {
        showNotice("error", result.message);
        return false;
      }
      return commitData(result.data, "复习便签已更新。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleToggleStudyNoteDone = useCallback(
    async (noteId: string) => {
      await commitData(toggleStudyNoteDone(data, noteId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleArchiveStudyNote = useCallback(
    async (noteId: string) => {
      await commitData(archiveStudyNote(data, noteId), "便签已归档。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleUnarchiveStudyNote = useCallback(
    async (noteId: string) => {
      await commitData(unarchiveStudyNote(data, noteId), "便签已恢复到主列表。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteStudyNote = useCallback(
    async (noteId: string) => {
      await commitData(deleteStudyNote(data, noteId), "复习便签已删除。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const handleDeleteRecurringPlan = useCallback(
    async (planId: string) => {
      const plan = data.recurringPlans.find((p) => p.id === planId);
      if (!plan) return;
      if (
        !window.confirm(
          `删除每日习惯「${plan.title}」？\n该习惯历史完成记录也会一起清除，且无法恢复。`,
        )
      ) {
        return;
      }
      await commitData(deleteRecurringPlan(data, planId), "每日习惯已删除。");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const openBookDetail = useCallback((bookId: string) => {
    setSelectedDate(null);
    setSelectedBookId(bookId);
  }, []);

  const openBookEditor = useCallback((bookId: string) => {
    setSelectedDate(null);
    setEditingBookId(bookId);
  }, []);

  const closeBookEditor = useCallback(() => {
    setEditingBookId(null);
  }, []);

  return {
    today,
    data,
    isDataLoaded,
    storageError,
    isSaving,
    visibleMonth,
    selectedBookId,
    selectedDate,
    editingBookId,
    isExamSettingsOpen,
    notice,
    bookStats,
    selectedBook,
    editingBook,
    selectedStats,
    setVisibleMonth,
    setSelectedDate,
    setIsExamSettingsOpen,
    loadRemoteData,
    openBookDetail,
    openBookEditor,
    closeBookEditor,
    handleAddBook,
    handleUpdateBook,
    handleDeleteBook,
    handleUpdateExamCountdown,
    handleSaveProgress,
    handleDeleteProgress,
    handleStartNewRound,
    handleAddStudyRecord,
    handleUpdateStudyRecord,
    handleDeleteStudyRecord,
    handleAddDailyPlan,
    handleUpdateDailyPlan,
    handleToggleDailyPlan,
    handleDeleteDailyPlan,
    handleAddRecurringPlan,
    handleUpdateRecurringPlan,
    handleToggleRecurringPlanActive,
    handleToggleRecurringPlanForDate,
    handleAddStudyNote,
    handleUpdateStudyNote,
    handleToggleStudyNoteDone,
    handleArchiveStudyNote,
    handleUnarchiveStudyNote,
    handleDeleteStudyNote,
    handleDeleteRecurringPlan,
  };
}
