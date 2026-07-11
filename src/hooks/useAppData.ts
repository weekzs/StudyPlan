import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppData,
  BookStats,
  MutationResult,
  StudyAsset,
  StudyRecordProgress,
} from "../types";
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
  getReferencedStudyAssetIds,
  getBookStats,
  setBookTimelineHidden,
  startNewRound,
  toggleDailyPlan,
  toggleDailyPlanImportant,
  toggleRecurringPlanActive,
  toggleRecurringPlanImportant,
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
import { loadData, RevisionConflictError, saveData } from "../lib/storage";
import { monthString, todayString } from "../lib/date";
import { deleteStudyAsset } from "../lib/assets";

export type NoticeType = "success" | "error";
export type Notice = { type: NoticeType; message: string } | null;

export function useAppData() {
  const today = todayString();
  const [data, setData] = useState<AppData>(() => createEmptyData());
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [visibleMonth, setVisibleMonth] = useState(() => monthString(today));
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [isExamSettingsOpen, setIsExamSettingsOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const dataRef = useRef(data);
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const mutationEpochRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);
  const isSaving = pendingSaves > 0;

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

  const entriesByBook = useMemo(() => {
    const index = new Map<string, AppData["entries"]>();
    for (const entry of data.entries) {
      const bookEntries = index.get(entry.bookId) ?? [];
      bookEntries.push(entry);
      index.set(entry.bookId, bookEntries);
    }
    return index;
  }, [data.entries]);

  const goalsByBook = useMemo(() => {
    const index = new Map<string, AppData["roundGoals"]>();
    for (const goal of data.roundGoals) {
      const bookGoals = index.get(goal.bookId) ?? [];
      bookGoals.push(goal);
      index.set(goal.bookId, bookGoals);
    }
    return index;
  }, [data.roundGoals]);

  const bookStats: BookStats[] = useMemo(
    () =>
      data.books.map((book) =>
        getBookStats(
          book,
          entriesByBook.get(book.id) ?? [],
          today,
          goalsByBook.get(book.id) ?? [],
        ),
      ),
    [data.books, entriesByBook, goalsByBook, today],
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
    () => (selectedBook ? bookStats.find((item) => item.book.id === selectedBook.id) ?? null : null),
    [bookStats, selectedBook],
  );

  function showNotice(type: NoticeType, message: string) {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice({ type, message });
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3200);
  }

  function getStorageErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "数据服务暂时不可用。";
  }

  const loadRemoteData = useCallback(async () => {
    mutationEpochRef.current += 1;
    setStorageError(null);
    setIsDataLoaded(false);
    try {
      const loaded = await loadData();
      dataRef.current = loaded;
      setData(loaded);
      setIsDataLoaded(true);
    } catch (error) {
      setStorageError(getStorageErrorMessage(error));
    }
  }, []);

  type MutationBuilder = (current: AppData) => AppData | MutationResult;

  function commitMutation(
    build: MutationBuilder,
    successMessage?: string,
  ): Promise<boolean> {
    const epoch = mutationEpochRef.current;
    setPendingSaves((count) => count + 1);

    const execute = async (): Promise<boolean> => {
      if (epoch !== mutationEpochRef.current) return false;
      const built = build(dataRef.current);
      if ("ok" in built) {
        if (!built.ok) {
          showNotice("error", built.message);
          return false;
        }
      }
      const nextData = "ok" in built ? built.data : built;

      try {
        const saved = await saveData(nextData);
        if (epoch !== mutationEpochRef.current) return false;
        dataRef.current = saved;
        setData(saved);
        setStorageError(null);
        if (successMessage) showNotice("success", successMessage);
        return true;
      } catch (error) {
        if (error instanceof RevisionConflictError) {
          mutationEpochRef.current += 1;
          try {
            const loaded = await loadData();
            dataRef.current = loaded;
            setData(loaded);
            setStorageError(null);
          } catch (reloadError) {
            setStorageError(getStorageErrorMessage(reloadError));
          }
        }
        showNotice("error", getStorageErrorMessage(error));
        return false;
      }
    };

    const result = mutationQueueRef.current.then(execute, execute);
    mutationQueueRef.current = result.then(
      () => undefined,
      () => undefined,
    );
    return result.finally(() => setPendingSaves((count) => Math.max(0, count - 1)));
  }

  const handleAddBook = useCallback(
    async (
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
    ): Promise<string | null> => {
      let addedBookId: string | null = null;
      const saved = await commitMutation(
        (current) => {
          const result = addBook(
            current,
            title,
            totalPages,
            category ?? null,
            deadline ?? null,
          );
          if (result.ok) addedBookId = result.data.books.at(-1)?.id ?? null;
          return result;
        },
        "已添加新的学习项目。",
      );
      return saved ? addedBookId : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleUpdateBook = useCallback(
    async (
      bookId: string,
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
      predictionPaused?: boolean,
      timelineHidden?: boolean,
    ): Promise<boolean> => {
      const saved = await commitMutation(
        (current) =>
          updateBook(
            current,
            bookId,
            title,
            totalPages,
            category ?? null,
            deadline ?? null,
            predictionPaused,
            timelineHidden,
          ),
        "书籍信息已更新。",
      );
      if (saved) setEditingBookId(null);
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleSetBookTimelineHidden = useCallback(
    async (bookId: string, timelineHidden: boolean): Promise<boolean> => {
      const saved = await commitMutation(
        (current) => setBookTimelineHidden(current, bookId, timelineHidden),
        timelineHidden ? "已从时间轴隐藏。" : "已恢复到时间轴。",
      );
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDeleteBook = useCallback(
    async (bookId: string) => {
      const book = dataRef.current.books.find((b) => b.id === bookId);
      if (!book || !window.confirm(`删除「${book.title}」及其所有进度记录？`)) return;
      const saved = await commitMutation(
        (current) => deleteBook(current, bookId),
        "已删除学习项目。",
      );
      if (saved) {
        setSelectedBookId(null);
        setSelectedDate(null);
        setEditingBookId(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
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
      const saved = await commitMutation(
        (current) => ({
          ...current,
          examCountdown: { title: trimmed, targetDate, updatedAt: new Date().toISOString() },
        }),
        "考研倒计时已更新。",
      );
      if (saved) setIsExamSettingsOpen(false);
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleSaveProgress = useCallback(
    async (
      bookId: string,
      date: string,
      page: number,
      manualDailyPages?: number | null,
    ): Promise<boolean> => {
      const saved = await commitMutation(
        (current) => upsertProgressEntry(current, bookId, date, page, manualDailyPages),
        "进度已保存，预测日期已刷新。",
      );
      if (saved) setVisibleMonth(monthString(date));
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDeleteProgress = useCallback(
    async (entryId: string) => {
      await commitMutation(
        (current) => deleteProgressEntry(current, entryId),
        "记录已删除。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleStartNewRound = useCallback(
    async (bookId: string, deadline?: string | null): Promise<boolean> => {
      return commitMutation(
        (current) => startNewRound(current, bookId, deadline ?? null),
        "已开启新一轮复习，进度从 0 开始。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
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
      progress?: StudyRecordProgress | null,
    ): Promise<boolean> => {
      const saved = await commitMutation((current) => {
        let nextData = addStudyAssets(current, assets);
        if (progress) {
          const progressResult = upsertProgressEntry(
            nextData,
            progress.bookId,
            date,
            progress.page,
            progress.manualDailyPages,
          );
          if (!progressResult.ok) return progressResult;
          nextData = progressResult.data;
        }
        const result = addStudyRecord(
          nextData,
          date,
          title,
          note,
          bookId,
          dailyPlanId,
          recurringPlanId,
          assets.map((asset) => asset.id),
        );
        if (!result.ok) return result;
        nextData = completeDailyPlan(result.data, dailyPlanId);
        return completeRecurringPlanForDate(nextData, recurringPlanId, date);
      }, "学习足迹已保存。");
      if (!saved) {
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleUpdateStudyRecord = useCallback(
    async (
      recordId: string,
      title: string,
      note: string,
      bookId: string | null,
      dailyPlanId: string | null,
      recurringPlanId: string | null,
      assetIds?: string[],
      assets: StudyAsset[] = [],
      progress?: StudyRecordProgress | null,
    ): Promise<boolean> => {
      const saved = await commitMutation((current) => {
        const record = current.studyRecords.find((item) => item.id === recordId);
        let nextData = addStudyAssets(current, assets);
        if (progress) {
          const progressResult = upsertProgressEntry(
            nextData,
            progress.bookId,
            record?.date ?? today,
            progress.page,
            progress.manualDailyPages,
          );
          if (!progressResult.ok) return progressResult;
          nextData = progressResult.data;
        }
        const result = updateStudyRecord(
          nextData,
          recordId,
          title,
          note,
          bookId,
          dailyPlanId,
          recurringPlanId,
          assetIds,
        );
        if (!result.ok) return result;
        nextData = completeDailyPlan(result.data, dailyPlanId);
        nextData = completeRecurringPlanForDate(
          nextData,
          recurringPlanId,
          record?.date ?? today,
        );
        const referencedAssetIds = getReferencedStudyAssetIds(nextData);
        const removedAssetIds =
          record?.assetIds.filter((assetId) => !referencedAssetIds.has(assetId)) ?? [];
        return removedAssetIds.length > 0
          ? {
              ...nextData,
              studyAssets: nextData.studyAssets.filter(
                (asset) => !removedAssetIds.includes(asset.id),
              ),
            }
          : nextData;
      }, "学习足迹已更新。");
      if (!saved) {
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today],
  );

  const handleDeleteStudyRecord = useCallback(
    async (recordId: string) => {
      const record = dataRef.current.studyRecords.find((item) => item.id === recordId);
      if (!record) return;
      if (!window.confirm("删除这条学习足迹和只属于它的图片？")) return;
      await commitMutation(
        (current) => deleteStudyRecord(current, recordId),
        "学习足迹已删除。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleAddDailyPlan = useCallback(
    async (date: string, title: string, bookId: string | null): Promise<boolean> => {
      return commitMutation(
        (current) => addDailyPlan(current, date, title, bookId),
        "日常计划已添加。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleUpdateDailyPlan = useCallback(
    async (planId: string, title: string, bookId: string | null): Promise<boolean> => {
      return commitMutation(
        (current) => updateDailyPlan(current, planId, title, bookId),
        "日常计划已更新。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleDailyPlan = useCallback(
    async (planId: string) => {
      await commitMutation((current) => toggleDailyPlan(current, planId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleDailyPlanImportant = useCallback(
    async (planId: string) => {
      await commitMutation(
        (current) => toggleDailyPlanImportant(current, planId),
        "计划星标已更新。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDeleteDailyPlan = useCallback(
    async (planId: string) => {
      const plan = dataRef.current.dailyPlans.find((item) => item.id === planId);
      if (!plan || !window.confirm(`删除日常计划「${plan.title}」？`)) return;
      await commitMutation(
        (current) => deleteDailyPlan(current, planId),
        "日常计划已删除。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleAddRecurringPlan = useCallback(
    async (title: string, bookId: string | null): Promise<boolean> => {
      return commitMutation(
        (current) => addRecurringPlan(current, title, bookId, today),
        "每日习惯已添加。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today],
  );

  const handleUpdateRecurringPlan = useCallback(
    async (planId: string, title: string, bookId: string | null): Promise<boolean> => {
      return commitMutation(
        (current) => updateRecurringPlan(current, planId, title, bookId),
        "每日习惯已更新。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleRecurringPlanActive = useCallback(
    async (planId: string) => {
      await commitMutation(
        (current) => toggleRecurringPlanActive(current, planId),
        "每日习惯状态已更新。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleRecurringPlanImportant = useCallback(
    async (planId: string) => {
      await commitMutation(
        (current) => toggleRecurringPlanImportant(current, planId),
        "习惯星标已更新。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleRecurringPlanForDate = useCallback(
    async (planId: string, date: string) => {
      await commitMutation((current) => toggleRecurringPlanForDate(current, planId, date));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleAddStudyNote = useCallback(
    async (
      title: string,
      body: string,
      colorIndex?: number,
      dueDate?: string | null,
      bookId?: string | null,
      assets: StudyAsset[] = [],
    ): Promise<boolean> => {
      const saved = await commitMutation(
        (current) =>
          addStudyNote(
            addStudyAssets(current, assets),
            title,
            body,
            colorIndex,
            dueDate,
            bookId ?? null,
            assets.map((asset) => asset.id),
          ),
        "复习便签已添加。",
      );
      if (!saved) {
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleUpdateStudyNote = useCallback(
    async (
      noteId: string,
      title: string,
      body: string,
      colorIndex: number,
      dueDate?: string | null,
      bookId?: string | null,
      assetIds?: string[],
      assets: StudyAsset[] = [],
    ): Promise<boolean> => {
      const saved = await commitMutation((current) => {
        const note = current.notes.find((item) => item.id === noteId);
        const nextDataWithAssets = addStudyAssets(current, assets);
        const nextAssetIds = [
          ...(assetIds ?? note?.assetIds ?? []),
          ...assets.map((asset) => asset.id),
        ];
        const result = updateStudyNote(
          nextDataWithAssets,
          noteId,
          title,
          body,
          colorIndex,
          dueDate,
          bookId ?? null,
          nextAssetIds,
        );
        if (!result.ok) return result;
        const referencedAssetIds = getReferencedStudyAssetIds(result.data);
        const removedAssetIds =
          note?.assetIds.filter((assetId) => !referencedAssetIds.has(assetId)) ?? [];
        return removedAssetIds.length > 0
          ? {
              ...result.data,
              studyAssets: result.data.studyAssets.filter(
                (asset) => !removedAssetIds.includes(asset.id),
              ),
            }
          : result.data;
      }, "复习便签已更新。");
      if (!saved) {
        await Promise.allSettled(assets.map((asset) => deleteStudyAsset(asset.id)));
      }
      return saved;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleToggleStudyNoteDone = useCallback(
    async (noteId: string) => {
      await commitMutation((current) => toggleStudyNoteDone(current, noteId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleArchiveStudyNote = useCallback(
    async (noteId: string) => {
      await commitMutation(
        (current) => archiveStudyNote(current, noteId),
        "便签已归档。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleUnarchiveStudyNote = useCallback(
    async (noteId: string) => {
      await commitMutation(
        (current) => unarchiveStudyNote(current, noteId),
        "便签已恢复到主列表。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDeleteStudyNote = useCallback(
    async (noteId: string) => {
      const note = dataRef.current.notes.find((item) => item.id === noteId);
      if (!note || !window.confirm(`删除便签「${note.title}」？此操作无法恢复。`)) return;
      await commitMutation(
        (current) => deleteStudyNote(current, noteId),
        "复习便签已删除。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDeleteRecurringPlan = useCallback(
    async (planId: string) => {
      const plan = dataRef.current.recurringPlans.find((p) => p.id === planId);
      if (!plan) return;
      if (
        !window.confirm(
          `删除每日习惯「${plan.title}」？\n该习惯历史完成记录也会一起清除，且无法恢复。`,
        )
      ) {
        return;
      }
      await commitMutation(
        (current) => deleteRecurringPlan(current, planId),
        "每日习惯已删除。",
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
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
    handleSetBookTimelineHidden,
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
    handleToggleDailyPlanImportant,
    handleDeleteDailyPlan,
    handleAddRecurringPlan,
    handleUpdateRecurringPlan,
    handleToggleRecurringPlanActive,
    handleToggleRecurringPlanImportant,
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
