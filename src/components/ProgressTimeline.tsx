import { CheckCircle2, Repeat2, Target, TrendingUp } from "lucide-react";
import { memo, useMemo } from "react";
import type { BookStats, ExamCountdown } from "../types";
import { daysUntil, formatShortDate } from "../lib/date";
import { getBookColor } from "../lib/progress";

type Props = {
  stats: BookStats[];
  examCountdown: ExamCountdown;
  today: string;
  onSelectBook: (bookId: string) => void;
};

type TickMark = {
  days: number;
  label: string;
  emphasized?: boolean;
};

export const ProgressTimeline = memo(function ProgressTimeline({
  stats,
  examCountdown,
  today,
  onSelectBook,
}: Props) {
  const examDays = Math.max(daysUntil(today, examCountdown.targetDate), 0);

  /** 备用预估：当今天还没有记录时，用过去活跃日的平均速度估算剩余天数。
   *  这样列表顺序在昨晚是什么样、今天打开还是什么样，不会被"待记录"打乱。 */
  function getProjectedDaysOrEstimate(s: BookStats): number | null {
    if (s.isComplete) return 0;
    if (s.projectedDays !== null) return s.projectedDays;
    if (s.averageDailyPages > 0 && s.remainingPages > 0) {
      return Math.ceil(s.remainingPages / s.averageDailyPages);
    }
    return null;
  }

  // 排序：
  //   1. 已完成的最前（按 completionDate 升序）
  //   2. 有真实预测的（今天有记录 → projectedDays 升序）
  //   3. 有估算（按昨天速度 → 估算天数升序）
  //   4. 完全没参考的（按 updatedAt 倒序，最近修改在前）
  const sortedStats = useMemo(() => {
    return stats.slice().sort((left, right) => {
      // 已完成 vs 未完成
      if (left.isComplete !== right.isComplete) return left.isComplete ? -1 : 1;
      if (left.isComplete && right.isComplete) {
        return (left.completionDate ?? "").localeCompare(right.completionDate ?? "");
      }

      const leftDays = getProjectedDaysOrEstimate(left);
      const rightDays = getProjectedDaysOrEstimate(right);

      if (leftDays !== null && rightDays === null) return -1;
      if (leftDays === null && rightDays !== null) return 1;

      if (leftDays === null && rightDays === null) {
        // 都没任何参考：按 updatedAt 倒序
        return right.book.updatedAt.localeCompare(left.book.updatedAt);
      }
      return (leftDays as number) - (rightDays as number);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  // 计算时间轴的最大跨度：包含真实预测 + 估算预测
  const allDaysForScale = stats
    .map((s) => {
      if (s.completionDate && s.completionKind === "projected") {
        return Math.max(daysUntil(today, s.completionDate), 0);
      }
      const est = getProjectedDaysOrEstimate(s);
      return est !== null && !s.isComplete ? est : null;
    })
    .filter((v): v is number => v !== null);

  const maxProjectedDays = allDaysForScale.length > 0 ? Math.max(...allDaysForScale) : 0;
  const totalDays = Math.max(maxProjectedDays + 7, examDays + 7, 30);

  // 时间刻度
  const ticks: TickMark[] = useMemo(() => {
    const candidates: TickMark[] = [
      { days: 0, label: "今天", emphasized: true },
      { days: 7, label: "+7d" },
      { days: 14, label: "+14d" },
      { days: 30, label: "+1月" },
      { days: 60, label: "+2月" },
      { days: 90, label: "+3月" },
      { days: 120, label: "+4月" },
      { days: 180, label: "+6月" },
    ];
    return candidates.filter((t) => t.days <= totalDays);
  }, [totalDays]);

  const completedCount = stats.filter((s) => s.isComplete).length;
  const projectedCount = stats.filter((s) => s.completionKind === "projected").length;
  const estimatedCount = stats.filter(
    (s) =>
      !s.isComplete &&
      s.completionKind !== "projected" &&
      s.averageDailyPages > 0 &&
      s.remainingPages > 0,
  ).length;
  const noProjectionCount =
    stats.length - completedCount - projectedCount - estimatedCount;

  const examLeftPct = totalDays > 0 ? (examDays / totalDays) * 100 : 0;

  if (stats.length === 0) {
    return null;
  }

  return (
    <section className="float-card rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-soft">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-soft">
              <TrendingUp className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold text-slate-950">进度时间轴</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            按预计完成日排序，悬停查看详情，点击进入记录页
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {completedCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-100 bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              {completedCount} 已完成
            </span>
          ) : null}
          {projectedCount > 0 ? (
            <span className="rounded-md border border-blue-100 bg-blue-50 px-2 py-1 font-medium text-blue-700">
              {projectedCount} 今日预测
            </span>
          ) : null}
          {estimatedCount > 0 ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-600">
              {estimatedCount} 按昨天估算
            </span>
          ) : null}
          {noProjectionCount > 0 ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-600">
              {noProjectionCount} 待记录
            </span>
          ) : null}
        </div>
      </div>

      {/* 时间刻度 */}
      <div className="mt-5 grid grid-cols-[160px_minmax(0,1fr)_140px] items-end gap-3 sm:grid-cols-[180px_minmax(0,1fr)_150px]">
        <div />
        <div className="relative h-7">
          {ticks.map((tick) => {
            const left = totalDays > 0 ? (tick.days / totalDays) * 100 : 0;
            return (
              <div
                key={tick.label}
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ left: `${left}%` }}
              >
                <span
                  className={`text-[10px] font-medium ${
                    tick.emphasized ? "text-emerald-700" : "text-slate-400"
                  }`}
                >
                  {tick.label}
                </span>
                <span
                  className={`mt-1 h-1.5 w-px ${
                    tick.emphasized ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                />
              </div>
            );
          })}
          {/* 考试日刻度 */}
          {examDays > 0 && examDays <= totalDays ? (
            <div
              className="absolute flex -translate-x-1/2 flex-col items-center"
              style={{ left: `${examLeftPct}%` }}
            >
              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                <Target className="h-2.5 w-2.5" />
                考试
              </span>
              <span className="mt-1 h-1.5 w-px bg-amber-400" />
            </div>
          ) : null}
        </div>
        <div />
      </div>

      {/* 每本书一行 */}
      <div className="mt-1 space-y-0.5">
        {sortedStats.map((item) => {
          const color = getBookColor(item.book);
          const realCompletionDays =
            item.completionDate && !item.isComplete && item.completionKind === "projected"
              ? Math.max(daysUntil(today, item.completionDate), 0)
              : null;

          // 估算备用：今天还没记录时，用历史均速估算
          const estimateDays =
            realCompletionDays === null && !item.isComplete
              ? getProjectedDaysOrEstimate(item)
              : null;

          const completionDays = realCompletionDays ?? estimateDays;
          const isEstimated = realCompletionDays === null && estimateDays !== null;

          // 时间轴上书条的宽度百分比
          const barWidthPct =
            completionDays !== null
              ? Math.min(100, Math.max(2, (completionDays / totalDays) * 100))
              : 0;

          // 完成日相对于考试日：超过考试 = 警告（仅对真实预测而言）
          const isOverdue =
            !isEstimated &&
            item.completionDate &&
            !item.isComplete &&
            item.completionDate > examCountdown.targetDate;

          return (
            <button
              key={item.book.id}
              onClick={() => onSelectBook(item.book.id)}
              type="button"
              className="grid w-full grid-cols-[160px_minmax(0,1fr)_140px] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-slate-50 sm:grid-cols-[180px_minmax(0,1fr)_150px]"
            >
              {/* 左：书名 + 进度 */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color.solid }}
                  />
                  <span className="truncate text-sm font-semibold text-slate-950">
                    {item.book.title}
                  </span>
                  {item.currentRound > 1 || item.completedRounds > 0 ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-violet-50 px-1 py-0.5 text-[9px] font-bold text-violet-700"
                      title={`第 ${item.currentRound} 轮，已完成 ${item.completedRounds} 轮`}
                    >
                      <Repeat2 className="h-2.5 w-2.5" />
                      {item.currentRound}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${item.progressPercent}%`,
                        backgroundColor: color.solid,
                      }}
                    />
                  </div>
                  <span
                    className="shrink-0 text-[11px] font-semibold tabular-nums"
                    style={{ color: color.text }}
                  >
                    {item.progressPercent}%
                  </span>
                </div>
              </div>

              {/* 中：时间轴 */}
              <div className="relative h-7">
                {/* 背景轨道 */}
                <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-slate-100" />

                {/* 刻度线（淡） */}
                {ticks.map((tick) => {
                  const left = totalDays > 0 ? (tick.days / totalDays) * 100 : 0;
                  return (
                    <div
                      key={`${item.book.id}-tick-${tick.label}`}
                      className="absolute top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-slate-200/60"
                      style={{ left: `${left}%` }}
                    />
                  );
                })}

                {/* 考试日垂直线 */}
                {examDays > 0 && examDays <= totalDays ? (
                  <div
                    className="absolute top-0 bottom-0 w-px bg-amber-400/60"
                    style={{ left: `${examLeftPct}%` }}
                  />
                ) : null}

                {/* 已完成 */}
                {item.isComplete ? (
                  <div
                    className="absolute top-1/2 left-0 flex h-5 -translate-y-1/2 items-center gap-1 rounded-full px-2"
                    style={{
                      backgroundColor: color.soft,
                      border: `1px solid ${color.border}`,
                    }}
                  >
                    <CheckCircle2 className="h-3 w-3" style={{ color: color.text }} />
                    <span className="text-[10px] font-semibold" style={{ color: color.text }}>
                      已完成
                    </span>
                  </div>
                ) : completionDays !== null ? (
                  <>
                    {/* 时间条：估算时用较浅的颜色 + 半透明 */}
                    <div
                      className="absolute top-1/2 left-0 h-2 -translate-y-1/2 rounded-full"
                      style={{
                        width: `${barWidthPct}%`,
                        background: isEstimated
                          ? `repeating-linear-gradient(90deg, ${color.solid}66, ${color.solid}66 6px, ${color.solid}33 6px, ${color.solid}33 12px)`
                          : `linear-gradient(90deg, ${color.solid}cc, ${color.solid})`,
                      }}
                    />
                    {/* 终点圆点 */}
                    <div
                      className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white shadow-soft"
                      style={{
                        left: `${barWidthPct}%`,
                        backgroundColor: isOverdue
                          ? "#dc2626"
                          : isEstimated
                            ? `${color.solid}99`
                            : color.solid,
                        border: isEstimated ? `1.5px dashed ${color.solid}` : undefined,
                      }}
                    />
                  </>
                ) : (
                  <div className="absolute top-1/2 left-0 -translate-y-1/2 text-[10px] text-slate-400">
                    暂无参考速度
                  </div>
                )}
              </div>

              {/* 右：日期信息 */}
              <div className="text-right">
                {item.isComplete ? (
                  <>
                    <div className="text-xs font-semibold text-emerald-700">已完成</div>
                    {item.completionDate ? (
                      <div className="text-[10px] text-slate-500">
                        {formatShortDate(item.completionDate)}
                      </div>
                    ) : null}
                  </>
                ) : completionDays !== null ? (
                  <>
                    <div
                      className={`text-xs font-bold tabular-nums ${
                        isOverdue
                          ? "text-rose-600"
                          : isEstimated
                            ? "text-slate-500"
                            : ""
                      }`}
                      style={!isOverdue && !isEstimated ? { color: color.text } : undefined}
                    >
                      {completionDays === 0 ? "今天" : `${completionDays} 天`}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isEstimated ? (
                        <span className="text-slate-400">≈ 按昨天速度</span>
                      ) : (
                        <>
                          {item.completionDate ? formatShortDate(item.completionDate) : null}
                          {isOverdue ? <span className="ml-1 text-rose-600">⚠ 超考试</span> : null}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] text-slate-400">暂无预测</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* 底部提示 */}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        {examDays > 0 && examDays <= totalDays ? (
          <span className="inline-flex items-center gap-1">
            <Target className="h-3 w-3 text-amber-600" />
            考试日 {formatShortDate(examCountdown.targetDate)}
          </span>
        ) : null}
        {estimatedCount > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-6 rounded-full"
              style={{
                background:
                  "repeating-linear-gradient(90deg, #94a3b8 0 4px, #cbd5e1 4px 8px)",
              }}
            />
            虚线条 = 按最近活跃日均速估算（今天还没记录时的参考）
          </span>
        ) : null}
      </div>
    </section>
  );
});
