import { CalendarClock, CheckCircle2, Edit3, Repeat2 } from "lucide-react";
import { memo } from "react";
import type { BookStats } from "../types";
import { formatShortDate } from "../lib/date";
import { getBookColor } from "../lib/progress";

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-50/80 px-2 py-1.5 transition group-hover:bg-white">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-0.5 truncate text-sm font-bold tabular-nums text-slate-900">{value}</div>
    </div>
  );
}

type Props = {
  stats: BookStats;
  onEdit: (bookId: string) => void;
  onOpen: (bookId: string) => void;
};

export const BookCard = memo(function BookCard({ stats, onEdit, onOpen }: Props) {
  const color = getBookColor(stats.book);
  const completionText = stats.completionDate
    ? `${stats.completionKind === "actual" ? "完成于" : "预计"} ${formatShortDate(stats.completionDate)}`
    : stats.latestEntry
      ? "今天还没有有效速度"
      : "还没有记录";

  const showRoundBadge = stats.currentRound > 1 || stats.completedRounds > 0;
  // 没有任何记录时不显示 mini metrics（避免每张卡都是 "0 / 全部 / 暂无" 的噪音）
  const hasAnyRecord = stats.latestEntry !== null;
  const deadlineText = stats.roundDeadline
    ? stats.deadlineStatus === "complete"
      ? `本轮已完成 · 截止 ${formatShortDate(stats.roundDeadline)}`
      : stats.deadlineStatus === "overdue"
        ? `逾期 ${Math.abs(stats.daysToDeadline ?? 0)} 天 · 今日需补 ${stats.remainingPages} 页`
        : stats.deadlineStatus === "due-today"
          ? `今天截止 · 需完成剩余 ${stats.remainingPages} 页`
          : `${formatShortDate(stats.roundDeadline)} 前 · 每天约 ${stats.dailyRequiredPages ?? 0} 页`
    : null;

  return (
    <article className="float-card group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-soft transition hover:border-slate-300">
      {/* 左侧色条 */}
      <div
        className="absolute left-0 top-0 h-full w-1 transition-[width] duration-300 group-hover:w-1.5"
        style={{ backgroundColor: color.solid }}
      />

      <div
        className={`grid gap-3 lg:items-center ${
          hasAnyRecord
            ? "lg:grid-cols-[minmax(0,1fr)_260px_auto]"
            : "lg:grid-cols-[minmax(0,1fr)_auto]"
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-bold tracking-tight text-slate-950">
              {stats.book.title}
            </h2>
            <span
              className="inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums"
              style={{
                backgroundColor: color.soft,
                borderColor: color.border,
                color: color.text,
              }}
            >
              {stats.progressPercent}%
            </span>
            {stats.book.category ? (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                {stats.book.category}
              </span>
            ) : null}
            {showRoundBadge ? (
              <span
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700"
                title={`第 ${stats.currentRound} 轮，已完成 ${stats.completedRounds} 轮`}
              >
                <Repeat2 className="h-3 w-3" />第 {stats.currentRound} 轮
                {stats.completedRounds > 0 ? (
                  <span className="ml-0.5 rounded-sm bg-violet-200/70 px-1 text-[9px] tabular-nums">
                    ✓{stats.completedRounds}
                  </span>
                ) : null}
              </span>
            ) : null}
            {stats.isComplete ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />本轮完成
              </span>
            ) : null}
          </div>
          <div className="mt-1 text-sm text-slate-500">
            <span className="tabular-nums font-medium text-slate-700">
              {stats.currentPage}
            </span>
            <span className="mx-0.5 text-slate-400">/</span>
            <span className="tabular-nums">{stats.book.totalPages}</span>
            <span className="ml-1">页 · {completionText}</span>
          </div>
          {deadlineText ? (
            <div
              className={`mt-1.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                stats.deadlineStatus === "overdue" || stats.deadlineStatus === "due-today"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <CalendarClock className="h-3 w-3" />
              {deadlineText}
            </div>
          ) : null}
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="progress-shimmer relative h-full rounded-full transition-[width] duration-700 ease-out"
              style={{ width: `${stats.progressPercent}%`, backgroundColor: color.solid }}
            />
          </div>
        </div>

        {hasAnyRecord ? (
          <div className="grid grid-cols-3 gap-1.5 text-sm">
            <MiniMetric label="今日" value={`${Math.max(stats.todayPages, 0)} 页`} />
            <MiniMetric label="剩余" value={`${stats.remainingPages} 页`} />
            <MiniMetric
              label="还需"
              value={stats.projectedDays !== null ? `${stats.projectedDays} 天` : "暂无"}
            />
          </div>
        ) : null}

        <div className="flex shrink-0 gap-2">
          <button
            aria-label={`编辑 ${stats.book.title}`}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(stats.book.id);
            }}
            type="button"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            className="h-9 rounded-md bg-gradient-to-r from-slate-950 to-slate-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:from-slate-900 hover:to-slate-700 hover:shadow"
            onClick={() => onOpen(stats.book.id)}
            type="button"
          >
            记录
          </button>
        </div>
      </div>
    </article>
  );
});
