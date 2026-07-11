import {
  ArrowLeft,
  CalendarClock,
  Camera,
  Edit3,
  StickyNote,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type FormEvent } from "react";
import type { AppData, Book, BookPeriodRange, BookStats, ProgressEntry } from "../types";
import { assetUrl } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import { getBookColor, getBookRoundEntries, getPreviousEntry } from "../lib/progress";
import { StatCard } from "./StatCard";
import { CalendarPanel } from "./CalendarPanel";
import { RoundsHistory } from "./RoundsHistory";
import { BookPeriodPanel } from "./BookPeriodPanel";

function formatEntrySummary(entry: ProgressEntry): string {
  const prefix = entry.dailyPagesMode === "manual" ? "手动 " : "";
  return `${prefix}+${Math.max(entry.dailyPages, 0)} 页，到 ${entry.page}`;
}

function RecentEntries({
  entries,
  currentRound,
  onEdit,
  onDelete,
}: {
  entries: ProgressEntry[];
  currentRound: number;
  onEdit: (entry: ProgressEntry) => void;
  onDelete: (entryId: string) => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-950">最近记录</h2>
        <span className="text-xs text-slate-500">
          只显示当前 <span className="font-bold text-violet-700">第 {currentRound} 轮</span>
        </span>
      </div>
      <div className="mt-4 space-y-2">
        {entries.length > 0 ? (
          entries.slice(0, 8).map((entry) => (
            <div
              className="deferred-list-item flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 transition hover:bg-slate-50"
              key={entry.id}
            >
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {formatShortDate(entry.date)}
                </div>
                <div className="text-xs text-slate-500">{formatEntrySummary(entry)}</div>
              </div>
              <div className="flex gap-1">
                <button
                  aria-label="修正记录"
                  className="touch-target flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-slate-900"
                  onClick={() => onEdit(entry)}
                  type="button"
                >
                  <Edit3 aria-hidden="true" className="h-4 w-4" />
                </button>
                <button
                  aria-label="删除记录"
                  className="touch-target flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-rose-600"
                  onClick={() => {
                    if (window.confirm(`确定删除 ${formatShortDate(entry.date)} 的阅读记录吗？删除后无法恢复。`)) {
                      onDelete(entry.id);
                    }
                  }}
                  type="button"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
            还没有本轮记录，在上方输入今天读到的页码。
          </p>
        )}
      </div>
    </section>
  );
}

type Props = {
  book: Book;
  data: AppData;
  stats: BookStats;
  today: string;
  visibleMonth: string;
  selectedDate: string | null;
  periodRange: BookPeriodRange;
  onBack: () => void;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
  onPeriodRangeChange: (range: BookPeriodRange) => void;
  onEditBook: (bookId: string) => void;
  onSaveProgress: (
    bookId: string,
    date: string,
    page: number,
    manualDailyPages?: number | null,
  ) => Promise<boolean>;
  onUpdateBook: (
    bookId: string,
    title: string,
    totalPages: number,
    category?: string | null,
    deadline?: string | null,
    predictionPaused?: boolean,
    timelineHidden?: boolean,
  ) => Promise<boolean>;
  onDeleteBook: (bookId: string) => void;
  onDeleteProgress: (entryId: string) => void;
  onStartNewRound: (bookId: string, deadline?: string | null) => Promise<boolean>;
  onOpenRecords: (date?: string) => void;
  onOpenNotes: (compose?: boolean) => void;
};

type ProgressMode = "delta" | "page";

export const BookDetailView = memo(function BookDetailView({
  book,
  data,
  stats,
  today,
  visibleMonth,
  selectedDate,
  periodRange,
  onBack,
  onMonthChange,
  onDateSelect,
  onPeriodRangeChange,
  onEditBook,
  onSaveProgress,
  onDeleteBook,
  onDeleteProgress,
  onStartNewRound,
  onOpenRecords,
  onOpenNotes,
}: Props) {
  const color = getBookColor(book);
  const currentRoundEntries = useMemo(
    () =>
      getBookRoundEntries(data.entries, book.id, stats.currentRound)
        .slice()
        .reverse(),
    [book.id, data.entries, stats.currentRound],
  );
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );
  const relatedRecords = useMemo(
    () =>
      data.studyRecords
        .filter((record) => record.bookId === book.id)
        .slice()
        .sort((left, right) => {
          if (left.date !== right.date) return right.date.localeCompare(left.date);
          return right.createdAt.localeCompare(left.createdAt);
        })
        .slice(0, 6),
    [book.id, data.studyRecords],
  );
  const relatedNotes = useMemo(
    () =>
      data.notes
        .filter((note) => note.bookId === book.id && !note.isArchived)
        .slice()
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 4),
    [book.id, data.notes],
  );
  const [draftDate, setDraftDate] = useState(today);
  const [draftPage, setDraftPage] = useState(String(stats.latestEntry?.page ?? 0));
  const [draftDelta, setDraftDelta] = useState("");
  const [progressMode, setProgressMode] = useState<ProgressMode>("delta");
  const [progressError, setProgressError] = useState("");
  const draftCurrentEntry =
    data.entries.find(
      (entry) =>
        entry.bookId === book.id && entry.date === draftDate && entry.round === stats.currentRound,
    ) ?? null;
  const draftPreviousEntry = getPreviousEntry(data.entries, book.id, draftDate, stats.currentRound);
  const draftBaselinePage = draftCurrentEntry?.baselinePage ?? draftPreviousEntry?.page ?? 0;

  useEffect(() => {
    setDraftDate(today);
  }, [book.id, today]);

  useEffect(() => {
    const page = draftCurrentEntry?.page ?? draftBaselinePage;
    setDraftPage(String(page));
    setDraftDelta(draftCurrentEntry ? String(Math.max(draftCurrentEntry.dailyPages, 0)) : "");
    setProgressMode("delta");
    setProgressError("");
  }, [
    book.id,
    book.title,
    book.totalPages,
    draftBaselinePage,
    draftCurrentEntry?.dailyPages,
    draftCurrentEntry?.page,
    stats.currentRound,
  ]);

  async function submitProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProgressError("");
    const rawValue = progressMode === "delta" ? draftDelta : draftPage;
    const numericValue = rawValue.trim() === "" ? 0 : Number(rawValue);
    if (!Number.isFinite(numericValue)) {
      setProgressError(progressMode === "delta" ? "请输入有效的新增页数。" : "请输入有效的当前页码。");
      return;
    }
    if (numericValue < 0) {
      setProgressError(progressMode === "delta" ? "新增页数不能小于 0。" : "当前页不能小于 0。");
      return;
    }
    const page = progressMode === "delta" ? draftBaselinePage + numericValue : numericValue;
    const manualDailyPages = progressMode === "delta" ? numericValue : null;
    const saved = await onSaveProgress(book.id, draftDate, page, manualDailyPages);
    if (saved) {
      setDraftPage(String(page));
      setDraftDelta(String(Math.max(progressMode === "delta" ? numericValue : page - draftBaselinePage, 0)));
    }
  }

  function useEntryForEdit(entry: ProgressEntry) {
    setDraftDate(entry.date);
    setDraftPage(String(entry.page));
    setDraftDelta(String(Math.max(entry.dailyPages, 0)));
    setProgressMode("delta");
  }

  async function handleStartNewRound() {
    if (!window.confirm(`「${book.title}」开启第 ${book.currentRound + 1} 轮复习？\n本轮记录会保留，下一轮从 0 开始。`)) {
      return;
    }
    const deadline = window.prompt(
      "可选：为新一轮设置截止日期（格式 YYYY-MM-DD），留空则暂不设置。",
      "",
    );
    if (deadline === null) return;
    await onStartNewRound(book.id, deadline.trim() || null);
  }

  const deadlineHint =
    stats.deadlineStatus === "overdue"
      ? `已逾期 ${Math.abs(stats.daysToDeadline ?? 0)} 天`
      : stats.deadlineStatus === "due-today"
        ? "今天需要完成剩余页数"
        : stats.deadlineStatus === "active"
          ? `还剩 ${stats.daysToDeadline} 天`
          : stats.deadlineStatus === "complete"
            ? "本轮已完成"
            : "编辑书籍可设置";
  const progressDeltaPreview =
    progressMode === "delta"
      ? Number.isFinite(Number(draftDelta)) && draftDelta.trim() !== ""
        ? Math.max(Number(draftDelta), 0)
        : 0
      : Number.isFinite(Number(draftPage))
        ? Math.max(Number(draftPage) - draftBaselinePage, 0)
        : 0;
  const progressPagePreview =
    progressMode === "delta"
      ? draftBaselinePage + progressDeltaPreview
      : Number.isFinite(Number(draftPage))
        ? Number(draftPage)
        : draftBaselinePage;

  return (
    <div className="space-y-6">
      <button
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-soft transition hover:-translate-y-0.5 hover:border-slate-300"
        onClick={onBack}
        type="button"
      >
        <ArrowLeft className="h-4 w-4" />
        返回书架
      </button>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-panel">
        <div
          className="border-b border-slate-200 px-6 py-6"
          style={{ background: `linear-gradient(115deg, ${color.soft} 0%, #ffffff 70%)` }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div
                className="flex items-center gap-2 text-sm font-medium"
                style={{ color: color.text }}
              >
                <Sparkles className="h-4 w-4" />
                {color.name}项目
                {stats.currentRound > 1 || stats.completedRounds > 0 ? (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700">
                    第 {stats.currentRound} 轮 · 已完成 {stats.completedRounds}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
                {book.title}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                当前{" "}
                <span className="font-bold tabular-nums text-slate-900">{stats.currentPage}</span>{" "}
                /{" "}
                <span className="tabular-nums">{book.totalPages}</span> 页，完成{" "}
                <span className="font-bold tabular-nums" style={{ color: color.text }}>
                  {stats.progressPercent}%
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {stats.isComplete ? (
                <button
                  className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 shadow-sm transition hover:bg-violet-100"
                  onClick={handleStartNewRound}
                  type="button"
                >
                  <RotateCcw className="h-4 w-4" />
                  开启第 {book.currentRound + 1} 轮
                </button>
              ) : null}
              <button
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300"
                onClick={() => onEditBook(book.id)}
                type="button"
              >
                <Edit3 className="h-4 w-4" />
                编辑
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 transition hover:border-rose-300"
                onClick={() => onDeleteBook(book.id)}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
                删除
              </button>
            </div>
          </div>

          <div className="mt-5 h-3 overflow-hidden rounded-full bg-white/80">
            <div
                className="progress-shimmer h-full rounded-full transition-[width] duration-700 ease-out"
              style={{ width: `${stats.progressPercent}%`, backgroundColor: color.solid }}
            />
          </div>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="剩余页数" value={`${stats.remainingPages}`} hint="离本轮完成还差" />
          <StatCard
            label="今日新增"
            value={`${Math.max(stats.todayPages, 0)}`}
            hint="按最近记录计算"
          />
          <StatCard
            label="预计还需"
            value={stats.projectedDays !== null ? `${stats.projectedDays} 天` : "待记录"}
            hint={stats.isComplete ? "本轮已完成" : "今天需要有效速度"}
          />
          <StatCard
            label="完成日期"
            value={stats.completionDate ? formatShortDate(stats.completionDate) : "暂无"}
            hint={stats.completionKind === "actual" ? "实际完成" : "动态预测"}
          />
          <StatCard
            label="每日应学"
            value={stats.dailyRequiredPages !== null ? `${stats.dailyRequiredPages} 页` : "未设置"}
            hint={
              stats.roundDeadline
                ? `${formatShortDate(stats.roundDeadline)} 截止 · ${deadlineHint}`
                : deadlineHint
            }
            icon={<CalendarClock className="h-4 w-4" />}
          />
        </div>
      </section>

      <BookPeriodPanel
        data={data}
        stats={stats}
        today={today}
        range={periodRange}
        onRangeChange={onPeriodRangeChange}
      />

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        <section className="space-y-5">
          <form
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft"
            onSubmit={submitProgress}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <Save className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-950">记录进度</h2>
                  <p className="text-xs text-slate-500">
                    默认填今天新增页数（第 {stats.currentRound} 轮）
                  </p>
                </div>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
                <button
                  className={`rounded-md px-2.5 py-1.5 transition ${
                    progressMode === "delta" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                  onClick={() => setProgressMode("delta")}
                  type="button"
                >
                  填新增
                </button>
                <button
                  className={`rounded-md px-2.5 py-1.5 transition ${
                    progressMode === "page" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                  onClick={() => setProgressMode("page")}
                  type="button"
                >
                  填当前页
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                日期
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  max={today}
                  onChange={(e) => setDraftDate(e.target.value)}
                  type="date"
                  value={draftDate}
                />
              </label>
              {progressMode === "delta" ? (
                <label className="block text-sm font-medium text-slate-700">
                  今日新增页数
                  <input
                    autoComplete="off"
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                    inputMode="numeric"
                    min={0}
                    onChange={(e) => {
                      setDraftDelta(e.target.value);
                      const value = Number(e.target.value);
                      if (e.target.value.trim() !== "" && Number.isFinite(value)) {
                        setDraftPage(String(draftBaselinePage + Math.max(value, 0)));
                      }
                    }}
                    placeholder="例如填 4"
                    type="number"
                    value={draftDelta}
                  />
                </label>
              ) : (
                <label className="block text-sm font-medium text-slate-700">
                  当前读到第几页
                  <input
                    autoComplete="off"
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                    inputMode="numeric"
                    min={0}
                    max={book.totalPages}
                    onChange={(e) => {
                      setDraftPage(e.target.value);
                      const value = Number(e.target.value);
                      if (e.target.value.trim() !== "" && Number.isFinite(value)) {
                        setDraftDelta(String(Math.max(value - draftBaselinePage, 0)));
                      }
                    }}
                    type="number"
                    value={draftPage}
                  />
                </label>
              )}
              <div className="rounded-lg border border-slate-200 bg-blue-50/50 px-3 py-2 text-xs leading-5 text-slate-600">
                上次基准 <span className="font-semibold tabular-nums text-slate-900">{draftBaselinePage}</span> 页；
                本次会保存到第 <span className="font-semibold tabular-nums text-slate-900">{Math.max(progressPagePreview, 0)}</span> 页，
                今日新增 <span className="font-semibold tabular-nums text-slate-900">{Math.max(progressDeltaPreview, 0)}</span> 页。
              </div>
              {progressError ? (
                <div aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {progressError}
                </div>
              ) : null}
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-slate-950 to-slate-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow"
                type="submit"
              >
                <Save className="h-4 w-4" />
                保存并刷新预测
              </button>
            </div>
          </form>

          <RecentEntries
            entries={currentRoundEntries}
            currentRound={stats.currentRound}
            onEdit={useEntryForEdit}
            onDelete={onDeleteProgress}
          />

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-950">学习足迹</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  上传图片或备注，保存在这本书的足迹流里。
                </p>
              </div>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                onClick={() => onOpenRecords(today)}
                type="button"
              >
                <Camera className="h-3.5 w-3.5" />
                上传
              </button>
            </div>
            {relatedRecords.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {relatedRecords.map((record) => {
                  const firstAsset = record.assetIds
                    .map((assetId) => assetsById.get(assetId))
                    .find(Boolean);
                  return (
                    <button
                      className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white"
                      key={record.id}
                      onClick={() => onOpenRecords(record.date)}
                      type="button"
                    >
                      <div className="aspect-[4/3] bg-white">
                        {firstAsset ? (
                          <img
                            alt={firstAsset.originalName}
                            className="h-full w-full object-cover"
                            height={180}
                            loading="lazy"
                            src={assetUrl(firstAsset.id, "thumb")}
                            width={240}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-300">
                            <Camera className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="p-2">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {record.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {formatShortDate(record.date)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <button
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-sm text-slate-500 transition hover:border-blue-200 hover:bg-blue-50/40 hover:text-blue-700"
                onClick={() => onOpenRecords(today)}
                type="button"
              >
                <Camera className="h-4 w-4" />
                还没有图片记录，去上传今天的学习足迹
              </button>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-slate-950">
                  <StickyNote className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  书籍笔记
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  与这本书关联的便签笔记，会同步保存在 Docker 数据卷。
                </p>
              </div>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                onClick={() => onOpenNotes(true)}
                type="button"
              >
                <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                写笔记
              </button>
            </div>
            {relatedNotes.length > 0 ? (
              <div className="mt-4 space-y-2">
                {relatedNotes.map((note) => (
                  <button
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                    key={note.id}
                    onClick={() => onOpenNotes(false)}
                    type="button"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-950">
                          {note.title}
                        </div>
                        {note.body ? (
                          <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-500">
                            {note.body}
                          </p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right text-[11px] text-slate-400">
                        <div>{formatShortDate(note.updatedAt.slice(0, 10))}</div>
                        {note.assetIds.length > 0 ? (
                          <div className="mt-1">{note.assetIds.length} 张图</div>
                        ) : null}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <button
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-sm text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700"
                onClick={() => onOpenNotes(true)}
                type="button"
              >
                <StickyNote className="h-4 w-4" aria-hidden="true" />
                还没有关联笔记，写下这本书的复盘或链接
              </button>
            )}
          </section>

          <RoundsHistory rounds={stats.rounds} color={color} totalPages={book.totalPages} />
        </section>

        <CalendarPanel
          title="单书进度日历"
          subtitle="同时显示每日新增与该书完成日期"
          books={[book]}
          entries={data.entries}
          today={today}
          month={visibleMonth}
          selectedDate={selectedDate}
          onMonthChange={onMonthChange}
          onDateSelect={onDateSelect}
        />
      </div>
    </div>
  );
});
