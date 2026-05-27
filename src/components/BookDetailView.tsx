import {
  ArrowLeft,
  CalendarClock,
  Camera,
  Edit3,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { memo, useEffect, useState, type FormEvent } from "react";
import type { AppData, Book, BookStats, ProgressEntry } from "../types";
import { assetUrl } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import { getBookColor, getBookRoundEntries } from "../lib/progress";
import { StatCard } from "./StatCard";
import { CalendarPanel } from "./CalendarPanel";
import { RoundsHistory } from "./RoundsHistory";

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
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 transition hover:bg-slate-50"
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
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-slate-900"
                  onClick={() => onEdit(entry)}
                  type="button"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  aria-label="删除记录"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-rose-600"
                  onClick={() => onDelete(entry.id)}
                  type="button"
                >
                  <Trash2 className="h-4 w-4" />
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
  onBack: () => void;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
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
  ) => Promise<boolean>;
  onDeleteBook: (bookId: string) => void;
  onDeleteProgress: (entryId: string) => void;
  onStartNewRound: (bookId: string, deadline?: string | null) => Promise<boolean>;
  onOpenRecords: (date?: string) => void;
};

export const BookDetailView = memo(function BookDetailView({
  book,
  data,
  stats,
  today,
  visibleMonth,
  selectedDate,
  onBack,
  onMonthChange,
  onDateSelect,
  onEditBook,
  onSaveProgress,
  onDeleteBook,
  onDeleteProgress,
  onStartNewRound,
  onOpenRecords,
}: Props) {
  const color = getBookColor(book);
  const currentRoundEntries = getBookRoundEntries(data.entries, book.id, stats.currentRound)
    .slice()
    .reverse();
  const assetsById = new Map(data.studyAssets.map((asset) => [asset.id, asset]));
  const relatedRecords = data.studyRecords
    .filter((record) => record.bookId === book.id)
    .slice()
    .sort((left, right) => {
      if (left.date !== right.date) return right.date.localeCompare(left.date);
      return right.createdAt.localeCompare(left.createdAt);
    })
    .slice(0, 6);
  const [draftDate, setDraftDate] = useState(today);
  const [draftPage, setDraftPage] = useState(String(stats.latestEntry?.page ?? 0));
  const [draftManualDailyPages, setDraftManualDailyPages] = useState("");

  useEffect(() => {
    setDraftDate(today);
    setDraftPage(String(stats.latestEntry?.page ?? 0));
    setDraftManualDailyPages("");
  }, [book.id, book.title, book.totalPages, stats.currentRound, stats.latestEntry?.page, today]);

  async function submitProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const manualDailyPages =
      draftManualDailyPages.trim() === "" ? null : Number(draftManualDailyPages);
    const saved = await onSaveProgress(book.id, draftDate, Number(draftPage), manualDailyPages);
    if (saved) {
      setDraftPage(String(Number(draftPage)));
      setDraftManualDailyPages("");
    }
  }

  function useEntryForEdit(entry: ProgressEntry) {
    setDraftDate(entry.date);
    setDraftPage(String(entry.page));
    setDraftManualDailyPages(entry.dailyPagesMode === "manual" ? String(entry.dailyPages) : "");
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
              className="progress-shimmer h-full rounded-full transition-all duration-700 ease-out"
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

      <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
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
                    输入当天最后读到的页码（第 {stats.currentRound} 轮）
                  </p>
                </div>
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
              <label className="block text-sm font-medium text-slate-700">
                当前读到第几页
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  min={0}
                  max={book.totalPages}
                  onChange={(e) => setDraftPage(e.target.value)}
                  type="number"
                  value={draftPage}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                今天实际新增（可选）
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  min={0}
                  onChange={(e) => setDraftManualDailyPages(e.target.value)}
                  placeholder="漏记昨天时，例如填 1"
                  type="number"
                  value={draftManualDailyPages}
                />
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  留空按最近一次记录自动算；填写后，今天预测速度按这个数。
                </span>
              </label>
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
                <h2 className="font-semibold text-slate-950">学习证据</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  上传图片或备注，保存在这本书的记录流里。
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
                            src={assetUrl(firstAsset.id, "thumb")}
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
                还没有图片记录，去上传今天的学习证据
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
