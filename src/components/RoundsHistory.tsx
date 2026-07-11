import { CheckCircle2, Circle, History, Repeat2 } from "lucide-react";
import { memo } from "react";
import type { BookRound } from "../types";
import { formatShortDate, daysUntil } from "../lib/date";
import type { BOOK_COLORS } from "../lib/progress";

type Color = (typeof BOOK_COLORS)[number];

type Props = {
  rounds: BookRound[];
  color: Color;
  totalPages: number;
};

export const RoundsHistory = memo(function RoundsHistory({ rounds, color, totalPages }: Props) {
  const completedCount = rounds.filter((r) => r.isComplete).length;
  const hasContent = rounds.some((r) => r.startDate);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
            <History className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-950">复习轮次</h2>
            <p className="text-xs text-slate-500">
              {hasContent
                ? `共 ${rounds.length} 轮 · 完成 ${completedCount}`
                : "完成第一轮后会自动出现"}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
          <Repeat2 className="h-3 w-3" />
          {rounds.length}
        </span>
      </div>

      <div className="mt-4 space-y-2">
        {rounds.map((round) => {
          const span =
            round.startDate && round.endDate ? daysUntil(round.startDate, round.endDate) + 1 : null;
          return (
            <div
              key={round.round}
              className={`relative overflow-hidden rounded-lg border px-3 py-2.5 transition ${
                round.isComplete
                  ? "border-emerald-100 bg-emerald-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  {round.isComplete ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-400" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-slate-900">第 {round.round} 轮</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {round.startDate
                        ? `${formatShortDate(round.startDate)}${
                            round.endDate && round.endDate !== round.startDate
                              ? ` → ${formatShortDate(round.endDate)}`
                              : ""
                          }`
                        : "尚未开始"}
                    </div>
                  </div>
                </div>
                <div className="text-right text-[11px] tabular-nums text-slate-500">
                  {round.maxPage > 0 ? (
                    <>
                      <div className="font-semibold" style={{ color: color.text }}>
                        {round.maxPage} / {totalPages}
                      </div>
                      <div>
                        {round.activeDays} 天 · {span ? `${span} 天跨度` : "—"}
                      </div>
                    </>
                  ) : (
                    <div>—</div>
                  )}
                </div>
              </div>
              {round.maxPage > 0 ? (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-[width]"
                    style={{
                      width: `${Math.min(100, Math.round((round.maxPage / totalPages) * 100))}%`,
                      backgroundColor: color.solid,
                    }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
});
