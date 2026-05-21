import { Edit3 } from "lucide-react";
import { memo } from "react";
import type { BookStats } from "../types";
import { formatShortDate } from "../lib/date";
import { getBookColor } from "../lib/progress";

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-50 px-2 py-1.5">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 truncate font-semibold text-slate-900">{value}</div>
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
    : "今天还没有有效速度";

  return (
    <article className="float-card rounded-lg border border-slate-200 bg-white px-3 py-3 shadow-soft transition hover:border-slate-300 hover:shadow-panel">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_250px_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color.solid }}
            />
            <h2 className="truncate text-base font-semibold text-slate-950">
              {stats.book.title}
            </h2>
            <span
              className="rounded-md border px-1.5 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: color.soft, borderColor: color.border, color: color.text }}
            >
              {stats.progressPercent}%
            </span>
          </div>
          <div className="mt-1 text-sm text-slate-500">
            {stats.currentPage} / {stats.book.totalPages} 页 · {completionText}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="progress-shimmer h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${stats.progressPercent}%`, backgroundColor: color.solid }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-sm">
          <MiniMetric label="今日" value={`${Math.max(stats.todayPages, 0)} 页`} />
          <MiniMetric label="剩余" value={`${stats.remainingPages} 页`} />
          <MiniMetric
            label="还需"
            value={stats.projectedDays !== null ? `${stats.projectedDays} 天` : "暂无"}
          />
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            aria-label={`编辑 ${stats.book.title}`}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
            onClick={() => onEdit(stats.book.id)}
            type="button"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            className="h-9 rounded-md bg-slate-950 px-3 text-sm font-semibold text-white transition hover:bg-slate-800"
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
