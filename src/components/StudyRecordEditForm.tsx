import {
  BookOpen,
  Paperclip,
  Save,
  Trash2,
} from "lucide-react";
import {
  memo,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { AppData, StudyAsset, StudyRecord, StudyRecordProgress } from "../types";
import {
  assetUrl,
  rollbackStudyAssets,
  uploadStudyAssets,
} from "../lib/assets";
import {
  getActiveRecurringPlansForDate,
  getPreviousEntry,
  getPlansForDate,
} from "../lib/progress";
import { ImageDraftInput, useDraftImages } from "./ImageDraftInput";

type ProgressMode = "delta" | "page";

type Props = {
  data: AppData;
  record: StudyRecord;
  assetsById: Map<string, StudyAsset>;
  titleSuggestions: string[];
  onCancel: () => void;
  onPreviewAsset: (assetId: string) => void;
  onSave: (
    recordId: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assetIds: string[],
    assets: StudyAsset[],
    progress?: StudyRecordProgress | null,
  ) => Promise<boolean>;
};

function getRecordPlanRef(record: StudyRecord): string {
  if (record.dailyPlanId) return `daily:${record.dailyPlanId}`;
  if (record.recurringPlanId) return `habit:${record.recurringPlanId}`;
  return "";
}

function splitPlanRef(ref: string): { dailyPlanId: string | null; recurringPlanId: string | null } {
  if (ref.startsWith("daily:")) return { dailyPlanId: ref.slice(6), recurringPlanId: null };
  if (ref.startsWith("habit:")) return { dailyPlanId: null, recurringPlanId: ref.slice(6) };
  return { dailyPlanId: null, recurringPlanId: null };
}

export const StudyRecordEditForm = memo(function StudyRecordEditForm({
  data,
  record,
  assetsById,
  titleSuggestions,
  onCancel,
  onPreviewAsset,
  onSave,
}: Props) {
  const [title, setTitle] = useState(record.title);
  const [note, setNote] = useState(record.note);
  const [bookId, setBookId] = useState(record.bookId ?? "");
  const [planRef, setPlanRef] = useState(getRecordPlanRef(record));
  const [existingAssetIds, setExistingAssetIds] = useState(
    record.assetIds.filter((assetId) => assetsById.has(assetId)),
  );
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

  const planOptions = useMemo(() => {
    const dailyPlans = getPlansForDate(data.dailyPlans, record.date).map((plan) => ({
      id: `daily:${plan.id}`,
      label: plan.title,
      tag: "当天计划",
      bookId: plan.bookId,
    }));
    const recurringPlans = getActiveRecurringPlansForDate(data.recurringPlans, record.date).map(
      (plan) => ({
        id: `habit:${plan.id}`,
        label: plan.title,
        tag: "每日习惯",
        bookId: plan.bookId,
      }),
    );
    return [...dailyPlans, ...recurringPlans];
  }, [data.dailyPlans, data.recurringPlans, record.date]);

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
          entry.date === record.date &&
          entry.round === selectedBook.currentRound,
      ) ?? null
    : null;
  const previousEntry = selectedBook
    ? getPreviousEntry(data.entries, selectedBook.id, record.date, selectedBook.currentRound)
    : null;
  const previousPage = currentDayEntry?.baselinePage ?? previousEntry?.page ?? 0;
  const sessionBasePage = currentDayEntry?.page ?? previousPage;
  const numericProgressValue = progressValue.trim() === "" ? null : Number(progressValue);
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

    if (!title.trim() && !note.trim() && existingAssetIds.length === 0 && draftImages.length === 0) {
      setError("请保留标题、备注或至少一张图片。");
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
      const saved = await onSave(
        record.id,
        title,
        note,
        bookId || null,
        dailyPlanId,
        recurringPlanId,
        [...existingAssetIds, ...uploadedAssets.map((asset) => asset.id)],
        uploadedAssets,
        progressPayload,
      );
      if (saved) {
        clearDraftImages();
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
      className="rounded-xl border border-blue-100 bg-white p-3 shadow-sm sm:p-4"
      onPaste={handlePaste}
      onSubmit={submit}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-950">编辑学习足迹</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            可补图、改关联，也可以顺手同步这一天的阅读页数。
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
          {record.date}
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          标题
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            list={titleOptions.length > 0 ? titleListId : undefined}
            name="study-trail-edit-title"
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
        <label className="block text-sm font-medium text-slate-700">
          关联书籍
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name="study-trail-edit-book"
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
      </div>

      <label className="mt-3 block text-sm font-medium text-slate-700">
        备注
        <textarea
          autoComplete="off"
          className="mt-2 min-h-[92px] w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
          name="study-trail-edit-note"
          onChange={(event) => setNote(event.target.value)}
          placeholder="写几句今天做了什么、状态如何、下一步怎么调整…"
          value={note}
        />
      </label>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          关联计划
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name="study-trail-edit-plan"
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
        {selectedBook ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-700">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                <span className="truncate">同步阅读页数</span>
              </span>
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                <button
                  className={`rounded px-2 py-1 transition-colors ${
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
                  className={`rounded px-2 py-1 transition-colors ${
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
            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_104px]">
              <label className="block">
                <span className="sr-only">
                  {progressMode === "delta" ? "本次新增页数" : "当前读到页码"}
                </span>
                <input
                  autoComplete="off"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:border-blue-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
                  inputMode="numeric"
                  max={progressMode === "page" ? selectedBook.totalPages : undefined}
                  min={0}
                  name="study-trail-edit-progress"
                  onChange={(event) => {
                    setProgressValue(event.target.value);
                    setProgressError("");
                  }}
                  placeholder={progressMode === "delta" ? "新增页数…" : "当前页…"}
                  type="number"
                  value={progressValue}
                />
              </label>
              <div className="flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-500">
                到{" "}
                <span className="ml-1 font-bold tabular-nums text-slate-950">
                  {Math.max(progressPreviewPage, 0)}
                </span>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              基准 {sessionBasePage} 页；今日累计 {Math.max(progressPreviewDailyPages, 0)} 页。
            </p>
          </div>
        ) : (
          <div className="flex items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
            选择书籍后，可在保存时顺手同步新增页数或当前页。
          </div>
        )}
      </div>

      {progressError ? (
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {progressError}
        </div>
      ) : null}

      {existingAssetIds.length > 0 ? (
        <div className="mt-3">
          <div className="mb-2 text-xs font-semibold text-slate-500">已保存图片</div>
          <div className="max-h-72 overflow-y-auto pr-1">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {existingAssetIds.map((assetId) => {
                const asset = assetsById.get(assetId);
                if (!asset) return null;
                return (
                  <div
                    className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
                    key={assetId}
                  >
                    <button
                      aria-label={`预览 ${asset.originalName}`}
                      className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                      onClick={() => onPreviewAsset(assetId)}
                      type="button"
                    >
                      <img
                        alt={asset.originalName}
                        className="h-full w-full object-cover"
                        decoding="async"
                        height={144}
                        loading="lazy"
                        src={assetUrl(asset.id, "thumb")}
                        width={144}
                      />
                    </button>
                    <button
                      aria-label={`移除 ${asset.originalName}`}
                      className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow-sm transition-colors hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-200"
                      onClick={() =>
                        setExistingAssetIds((current) => current.filter((id) => id !== assetId))
                      }
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-3">
        <ImageDraftInput
          draftImages={draftImages}
          error={draftImageError}
          label="补充、拖拽或粘贴图片"
          name="study-trail-edit-images"
          onAddFiles={appendFiles}
          onRemove={removeDraftImage}
        />
      </div>

      {error ? (
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          disabled={isUploading}
          type="submit"
        >
          {isUploading ? (
            <Paperclip className="h-4 w-4 animate-pulse" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {isUploading && uploadProgress && uploadProgress.completed < uploadProgress.total
            ? `正在上传 ${uploadProgress.completed}/${uploadProgress.total}…`
            : isUploading
              ? "正在保存…"
              : "保存修改"}
        </button>
        <button
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-200"
          onClick={onCancel}
          type="button"
        >
          取消
        </button>
      </div>
    </form>
  );
});
