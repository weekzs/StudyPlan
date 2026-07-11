import { BookOpen, Paperclip, Save } from "lucide-react";
import {
  memo,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { AppData, StudyAsset, StudyRecordProgress } from "../types";
import { rollbackStudyAssets, uploadStudyAssets } from "../lib/assets";
import {
  getActiveRecurringPlansForDate,
  getPreviousEntry,
  getPlansForDate,
} from "../lib/progress";
import { ImageDraftInput, useDraftImages } from "./ImageDraftInput";

type ProgressMode = "delta" | "page";

type Props = {
  data: AppData;
  date: string;
  initialBookId?: string | null;
  initialPlanRef?: string;
  initialTitle?: string;
  titleSuggestions?: string[];
  compact?: boolean;
  submitLabel?: string;
  onAddStudyRecord: (
    date: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assets: StudyAsset[],
    progress?: StudyRecordProgress | null,
  ) => Promise<boolean>;
  onSaved?: (date: string, bookId: string | null) => void;
};

function splitPlanRef(ref: string): { dailyPlanId: string | null; recurringPlanId: string | null } {
  if (ref.startsWith("daily:")) return { dailyPlanId: ref.slice(6), recurringPlanId: null };
  if (ref.startsWith("habit:")) return { dailyPlanId: null, recurringPlanId: ref.slice(6) };
  return { dailyPlanId: null, recurringPlanId: null };
}

export const RecordComposer = memo(function RecordComposer({
  data,
  date,
  initialBookId = null,
  initialPlanRef = "",
  initialTitle = "",
  titleSuggestions = [],
  compact = false,
  submitLabel = "保存学习足迹",
  onAddStudyRecord,
  onSaved,
}: Props) {
  const [recordDate, setRecordDate] = useState(date);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [bookId, setBookId] = useState(initialBookId ?? "");
  const [planRef, setPlanRef] = useState("");
  const [progressMode, setProgressMode] = useState<ProgressMode>("delta");
  const [progressValue, setProgressValue] = useState("");
  const [error, setError] = useState("");
  const [progressError, setProgressError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(
    null,
  );
  const titleListId = useId();
  const {
    draftImages,
    draftImageError,
    appendFiles,
    handlePaste,
    removeDraftImage,
    clearDraftImages,
  } = useDraftImages();

  useEffect(() => {
    setRecordDate(date);
    setPlanRef(initialPlanRef);
  }, [date, initialPlanRef]);

  useEffect(() => {
    setPlanRef(initialPlanRef);
  }, [initialPlanRef]);

  useEffect(() => {
    setTitle(initialTitle);
  }, [initialTitle]);

  useEffect(() => {
    setBookId(initialBookId ?? "");
  }, [initialBookId]);

  useEffect(() => {
    setProgressMode("delta");
    setProgressValue("");
    setProgressError("");
  }, [bookId, recordDate]);

  const planOptions = useMemo(() => {
    const dailyPlans = getPlansForDate(data.dailyPlans, recordDate).map((plan) => ({
      id: `daily:${plan.id}`,
      label: plan.title,
      tag: "当天计划",
      bookId: plan.bookId,
    }));
    const recurringPlans = getActiveRecurringPlansForDate(data.recurringPlans, recordDate).map(
      (plan) => ({
        id: `habit:${plan.id}`,
        label: plan.title,
        tag: "每日习惯",
        bookId: plan.bookId,
      }),
    );
    return [...dailyPlans, ...recurringPlans];
  }, [data.dailyPlans, data.recurringPlans, recordDate]);

  const titleOptions = useMemo(() => {
    const options = new Set<string>();
    for (const suggestion of titleSuggestions) {
      const trimmed = suggestion.trim();
      if (trimmed) options.add(trimmed);
    }
    for (const option of planOptions) {
      const trimmed = option.label.trim();
      if (trimmed) options.add(trimmed);
    }
    return Array.from(options).slice(0, 30);
  }, [planOptions, titleSuggestions]);

  const selectedBook = useMemo(
    () => data.books.find((book) => book.id === bookId) ?? null,
    [bookId, data.books],
  );
  const currentDayEntry = selectedBook
    ? data.entries.find(
        (entry) =>
          entry.bookId === selectedBook.id &&
          entry.date === recordDate &&
          entry.round === selectedBook.currentRound,
      ) ?? null
    : null;
  const previousEntry = selectedBook
    ? getPreviousEntry(data.entries, selectedBook.id, recordDate, selectedBook.currentRound)
    : null;
  const previousPage = currentDayEntry?.baselinePage ?? previousEntry?.page ?? 0;
  const sessionBasePage = currentDayEntry?.page ?? previousPage;
  const numericProgressValue =
    progressValue.trim() === "" ? null : Number(progressValue);
  const progressPreviewPage =
    selectedBook && numericProgressValue !== null && Number.isFinite(numericProgressValue)
      ? progressMode === "delta"
        ? sessionBasePage + Math.max(numericProgressValue, 0)
        : Math.max(numericProgressValue, 0)
      : sessionBasePage;
  const progressPreviewDailyPages =
    selectedBook && numericProgressValue !== null && Number.isFinite(numericProgressValue)
      ? progressMode === "delta"
        ? Math.max((currentDayEntry?.dailyPages ?? 0) + numericProgressValue, 0)
        : Math.max(progressPreviewPage - previousPage, 0)
      : currentDayEntry?.dailyPages ?? 0;

  function handlePlanChange(nextPlanRef: string) {
    setPlanRef(nextPlanRef);
    const option = planOptions.find((item) => item.id === nextPlanRef);
    if (option && !title.trim()) {
      setTitle(option.label);
    }
    if (option?.bookId) {
      setBookId(option.bookId);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setProgressError("");

    if (!title.trim() && !note.trim() && draftImages.length === 0) {
      setError("写一句标题、备注，或先粘贴/选择一张图片。");
      return;
    }

    let progressPayload: StudyRecordProgress | null = null;
    const trimmedProgress = progressValue.trim();
    if (trimmedProgress && selectedBook) {
      const progressNumber = Number(trimmedProgress);
      if (!Number.isFinite(progressNumber)) {
        setProgressError(
          progressMode === "delta" ? "请输入有效的新增页数。" : "请输入有效的当前页码。",
        );
        return;
      }
      if (progressNumber < 0) {
        setProgressError(
          progressMode === "delta" ? "新增页数不能小于 0。" : "当前页不能小于 0。",
        );
        return;
      }

      const nextPage =
        progressMode === "delta" ? sessionBasePage + progressNumber : progressNumber;
      const nextDailyPages =
        progressMode === "delta"
          ? (currentDayEntry?.dailyPages ?? 0) + progressNumber
          : null;

      if (nextPage > selectedBook.totalPages) {
        setProgressError(`保存后不能超过《${selectedBook.title}》的总页数 ${selectedBook.totalPages}。`);
        return;
      }
      if (progressMode === "page" && nextPage < previousPage) {
        setProgressError(`当前页不能低于本轮上一次记录的 ${previousPage} 页。`);
        return;
      }

      progressPayload = {
        bookId: selectedBook.id,
        page: nextPage,
        manualDailyPages: nextDailyPages,
      };
    }

    setIsUploading(true);
    setUploadProgress(
      draftImages.length > 0 ? { completed: 0, total: draftImages.length } : null,
    );
    let uploadedAssets: StudyAsset[] = [];
    try {
      uploadedAssets = await uploadStudyAssets(
        draftImages.map((image) => image.file),
        (completed, total) => setUploadProgress({ completed, total }),
      );
      const { dailyPlanId, recurringPlanId } = splitPlanRef(planRef);
      const saved = await onAddStudyRecord(
        recordDate,
        title,
        note,
        bookId || null,
        dailyPlanId,
        recurringPlanId,
        uploadedAssets,
        progressPayload,
      );
      if (saved) {
        setTitle("");
        setNote("");
        setPlanRef("");
        setProgressValue("");
        setProgressError("");
        clearDraftImages();
        onSaved?.(recordDate, bookId || null);
      } else {
        await rollbackStudyAssets(uploadedAssets);
        setError("保存失败，请保留当前内容后重试。");
      }
    } catch (uploadError) {
      await rollbackStudyAssets(uploadedAssets);
      setError(uploadError instanceof Error ? uploadError.message : "图片上传失败，请重试。");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  }

  return (
    <form
      className={compact ? "space-y-3" : "space-y-4"}
      onPaste={handlePaste}
      onSubmit={submit}
    >
      <div className={compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
        <label className="block text-sm font-medium text-slate-700">
          日期
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-date"
            onChange={(event) => {
              setRecordDate(event.target.value);
              setPlanRef("");
            }}
            type="date"
            value={recordDate}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          标题
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            list={titleOptions.length > 0 ? titleListId : undefined}
            name="study-trail-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：英语单词打卡…"
            value={title}
          />
          {titleOptions.length > 0 ? (
            <datalist id={titleListId}>
              {titleOptions.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          ) : null}
        </label>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        备注
        <textarea
          autoComplete="off"
          className={`mt-2 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-950 transition focus:border-blue-400 focus:bg-white ${
            compact ? "min-h-[78px]" : "min-h-[104px]"
          }`}
          name="study-trail-note"
          onChange={(event) => setNote(event.target.value)}
          placeholder="写几句今天做了什么、状态如何、下一步怎么调整…"
          value={note}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          关联书籍
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-book"
            onChange={(event) => setBookId(event.target.value)}
            value={bookId}
          >
            <option value="">不关联</option>
            {data.books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          关联计划
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-plan"
            onChange={(event) => handlePlanChange(event.target.value)}
            value={planRef}
          >
            <option value="">不关联</option>
            {planOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.tag} · {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedBook ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 ring-1 ring-slate-200">
                <BookOpen className="h-4 w-4 text-blue-600" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  同步阅读进度
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-100">
                    可选
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  留空只保存足迹；填写后会同时更新这本书的今日进度。
                </p>
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold shadow-sm">
              <button
                className={`rounded-md px-2.5 py-1.5 transition ${
                  progressMode === "delta"
                    ? "bg-slate-950 text-white"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
                onClick={() => {
                  setProgressMode("delta");
                  setProgressValue("");
                  setProgressError("");
                }}
                type="button"
              >
                新增
              </button>
              <button
                className={`rounded-md px-2.5 py-1.5 transition ${
                  progressMode === "page"
                    ? "bg-slate-950 text-white"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
                onClick={() => {
                  setProgressMode("page");
                  setProgressValue("");
                  setProgressError("");
                }}
                type="button"
              >
                当前页
              </button>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_132px]">
            <label className="block min-w-0">
              <span className="sr-only">
                {progressMode === "delta" ? "本次新增页数" : "当前读到页码"}
              </span>
              <span className="flex h-11 items-center rounded-lg border border-slate-200 bg-white px-3 transition focus-within:border-blue-300 focus-within:ring-2 focus-within:ring-blue-100">
                <span className="shrink-0 text-xs font-medium text-slate-500">
                  {progressMode === "delta" ? "本次新增" : "当前页"}
                </span>
                <input
                  autoComplete="off"
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-950 outline-none placeholder:text-slate-400"
                  inputMode="numeric"
                  max={progressMode === "page" ? selectedBook.totalPages : undefined}
                  min={0}
                  name="study-trail-progress"
                  onChange={(event) => {
                    setProgressValue(event.target.value);
                    setProgressError("");
                  }}
                  placeholder={progressMode === "delta" ? "例如：4" : "例如：186"}
                  type="number"
                  value={progressValue}
                />
              </span>
            </label>
            <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3">
              <span className="text-xs font-medium text-slate-500">保存到</span>
              <span className="shrink-0 text-sm font-bold tabular-nums text-slate-950">
                {Math.max(progressPreviewPage, 0)} 页
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white/70 px-3 py-2 text-xs leading-5 text-slate-500">
            <span>
              当前基准{" "}
              <span className="font-semibold tabular-nums text-slate-800">{sessionBasePage}</span>{" "}
              页
            </span>
            <span>
              今日累计{" "}
              <span className="font-semibold tabular-nums text-slate-800">
                {Math.max(progressPreviewDailyPages, 0)}
              </span>{" "}
              页
            </span>
          </div>
          {progressError ? (
            <div
              aria-live="polite"
              className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {progressError}
            </div>
          ) : null}
        </div>
      ) : null}

      <ImageDraftInput
        draftImages={draftImages}
        error={draftImageError}
        name="study-trail-images"
        onAddFiles={appendFiles}
        onRemove={removeDraftImage}
      />

      {error ? (
        <div
          aria-live="polite"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <button
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        disabled={isUploading}
        type="submit"
      >
        {isUploading ? (
          <Paperclip className="h-4 w-4 animate-pulse" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {isUploading && uploadProgress && uploadProgress.completed < uploadProgress.total
          ? `正在上传 ${uploadProgress.completed}/${uploadProgress.total}…`
          : isUploading
            ? "正在保存…"
            : submitLabel}
      </button>

      <p className="text-xs leading-5 text-slate-500">
        小提示：截图后直接按 Ctrl+V，也会进入当前草稿，不需要先存成文件。
      </p>
    </form>
  );
});
