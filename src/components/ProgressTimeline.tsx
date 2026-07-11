import {
  CheckCircle2,
  CircleDashed,
  PauseCircle,
  Target,
  TrendingUp,
} from "lucide-react";
import { memo, useMemo } from "react";
import type { BookStats, ExamCountdown, ProgressEntry } from "../types";
import { daysUntil, formatShortDate } from "../lib/date";
import { getBookColor } from "../lib/progress";
import {
  TIMELINE_BUCKET_META,
  TIMELINE_BUCKET_ORDER,
  getBookIdentityLabel,
  getTimelineGroups,
  isTimelinePredictionAfter,
  type TimelineBucket,
  type TimelineItem,
  type TimelinePredictionWindow,
} from "../lib/timeline";
import { BookIdentity } from "./BookIdentity";

type Props = {
  stats: BookStats[];
  entries: ProgressEntry[];
  examCountdown: ExamCountdown;
  predictionWindow: TimelinePredictionWindow;
  today: string;
  onSelectBook: (bookId: string) => void;
};

type TickMark = {
  days: number;
  label: string;
  emphasized?: boolean;
};

function getBucketTone(bucket: TimelineBucket): string {
  if (bucket === "completed") return "border-emerald-100 bg-emerald-50 text-emerald-700";
  if (bucket === "todayProjected") return "border-blue-100 bg-blue-50 text-blue-700";
  if (bucket === "historyEstimated") return "border-violet-100 bg-violet-50 text-violet-700";
  if (bucket === "paused") return "border-amber-100 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function formatAveragePages(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function TimelineRow({
  item,
  totalDays,
  examDays,
  examTargetDate,
  onSelectBook,
}: {
  item: TimelineItem;
  totalDays: number;
  examDays: number;
  examTargetDate: string;
  onSelectBook: (bookId: string) => void;
}) {
  const { stats, bucket, days, isEstimated } = item;
  const color = getBookColor(stats.book);
  const identity = getBookIdentityLabel(stats.book);
  const barWidthPct =
    days !== null ? Math.min(100, Math.max(3, (days / totalDays) * 100)) : 0;
  const examLeftPct = totalDays > 0 ? (examDays / totalDays) * 100 : 0;
  const isOverExam = isTimelinePredictionAfter(item, examTargetDate);

  return (
    <button
      aria-label={`打开 ${identity}`}
      className="deferred-list-item group grid w-full gap-3 rounded-xl border border-transparent px-3 py-3 text-left transition-[background-color,border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-slate-200 hover:bg-white hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 md:grid-cols-[230px_minmax(0,1fr)_150px] md:items-center"
      onClick={() => onSelectBook(stats.book.id)}
      title={identity}
      type="button"
    >
      <div className="min-w-0">
        <BookIdentity
          book={stats.book}
          completedRounds={stats.completedRounds}
          dotColor={color.solid}
        />
        <div className="mt-1 text-[11px] text-slate-500">
          当前 <span className="font-semibold tabular-nums text-slate-700">{item.currentPage}</span>{" "}
          / {stats.book.totalPages} 页
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${item.progressPercent}%`, backgroundColor: color.solid }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-500">
            {item.progressPercent}%
          </span>
        </div>
      </div>

      <div className="relative h-8">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-slate-100" />
        {examDays > 0 && examDays <= totalDays ? (
          <div
            className="absolute bottom-1 top-1 w-px bg-amber-400/70"
            style={{ left: `${examLeftPct}%` }}
          />
        ) : null}

        {bucket === "completed" ? (
          <div
            className="absolute left-0 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full border px-2 py-1"
            style={{ backgroundColor: color.soft, borderColor: color.border, color: color.text }}
          >
            <CheckCircle2 className="h-3 w-3" />
            <span className="text-[10px] font-semibold">已完成</span>
          </div>
        ) : days !== null ? (
          <>
            <div
              className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
              style={{
                width: `${barWidthPct}%`,
                background: isEstimated
                  ? `repeating-linear-gradient(90deg, ${color.solid}88 0 7px, ${color.solid}33 7px 13px)`
                  : `linear-gradient(90deg, ${color.solid}cc, ${color.solid})`,
              }}
            />
            <span
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-soft"
              style={{
                left: `${barWidthPct}%`,
                backgroundColor: isOverExam ? "#dc2626" : color.solid,
              }}
            />
          </>
        ) : bucket === "paused" ? (
          <div className="absolute left-0 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
            <PauseCircle className="h-3 w-3" />
            已暂停预测
          </div>
        ) : (
          <div className="absolute left-0 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-500">
            <CircleDashed className="h-3 w-3" />
            待记录速度
          </div>
        )}
      </div>

      <div className="text-left md:text-right">
        {bucket === "completed" ? (
          <>
            <div className="text-xs font-bold text-emerald-700">本轮完成</div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {item.completionDate ? formatShortDate(item.completionDate) : "已完成"}
            </div>
          </>
        ) : days !== null ? (
          <>
            <div
              className={`text-xs font-bold tabular-nums ${
                isOverExam ? "text-rose-600" : isEstimated ? "text-violet-700" : ""
              }`}
              style={!isEstimated && !isOverExam ? { color: color.text } : undefined}
            >
              {days === 0 ? "今天" : `${days} 天`}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {item.completionDate ? formatShortDate(item.completionDate) : "预计完成"}
              {isOverExam ? <span className="ml-1 text-rose-600">超考试日</span> : null}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              自然日均 {formatAveragePages(item.averageDailyPages)} 页
            </div>
          </>
        ) : bucket === "paused" ? (
          <>
            <div className="text-xs font-bold text-amber-700">暂停中</div>
            <div className="mt-0.5 text-[11px] text-slate-500">编辑书籍可恢复</div>
          </>
        ) : (
          <>
            <div className="text-xs font-bold text-slate-500">暂无预测</div>
            <div className="mt-0.5 text-[11px] text-slate-500">记录新增后排序</div>
          </>
        )}
      </div>
    </button>
  );
}

export const ProgressTimeline = memo(function ProgressTimeline({
  stats,
  entries,
  examCountdown,
  predictionWindow,
  today,
  onSelectBook,
}: Props) {
  const examDays = Math.max(daysUntil(today, examCountdown.targetDate), 0);
  const groups = useMemo(
    () => getTimelineGroups(stats, entries, predictionWindow, today),
    [entries, predictionWindow, stats, today],
  );
  const counts = useMemo(() => {
    const map = new Map<TimelineBucket, number>();
    for (const bucket of TIMELINE_BUCKET_ORDER) map.set(bucket, 0);
    for (const group of groups) map.set(group.bucket, group.items.length);
    return map;
  }, [groups]);
  const totalDays = useMemo(() => {
    let maxProjectedDays = 0;
    for (const group of groups) {
      for (const item of group.items) {
        if (item.days !== null && item.days > maxProjectedDays) {
          maxProjectedDays = item.days;
        }
      }
    }
    return Math.max(maxProjectedDays + 7, examDays + 7, 30);
  }, [examDays, groups]);

  const ticks: TickMark[] = useMemo(() => {
    const candidates: TickMark[] = [
      { days: 0, label: "今天", emphasized: true },
      { days: 7, label: "+7d" },
      { days: 14, label: "+14d" },
      { days: 30, label: "+1月" },
      { days: 60, label: "+2月" },
      { days: 90, label: "+3月" },
      { days: 180, label: "+6月" },
    ];
    return candidates.filter((tick) => tick.days <= totalDays);
  }, [totalDays]);

  if (stats.length === 0) {
    return null;
  }

  return (
    <section className="float-card rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-soft">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-soft">
              <TrendingUp className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold text-slate-950">进度时间轴</h2>
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
            已完成项目优先展示；其余项目统一按所选周期的自然日均速度计算和排序。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {TIMELINE_BUCKET_ORDER.map((bucket) => {
            const count = counts.get(bucket) ?? 0;
            if (count === 0) return null;
            return (
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold ${getBucketTone(bucket)}`}
                key={bucket}
              >
                {TIMELINE_BUCKET_META[bucket].title}
                <span className="tabular-nums">{count}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="mt-5 hidden grid-cols-[230px_minmax(0,1fr)_150px] items-end gap-3 md:grid">
        <div />
        <div className="relative h-7">
          {ticks.map((tick) => {
            const left = totalDays > 0 ? (tick.days / totalDays) * 100 : 0;
            return (
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                key={tick.label}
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
          {examDays > 0 && examDays <= totalDays ? (
            <div
              className="absolute flex -translate-x-1/2 flex-col items-center"
              style={{ left: `${(examDays / totalDays) * 100}%` }}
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

      <div className="mt-2 space-y-5">
        {groups.map((group) => (
          <section key={group.bucket}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
              <div>
                <h3 className="text-sm font-bold text-slate-950">
                  {group.title}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
                    {group.items.length}
                  </span>
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">{group.description}</p>
              </div>
            </div>
            <div className="space-y-1">
              {group.items.map((item) => (
                <TimelineRow
                  examDays={examDays}
                  examTargetDate={examCountdown.targetDate}
                  item={item}
                  key={item.stats.book.id}
                  onSelectBook={onSelectBook}
                  totalDays={totalDays}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        {examDays > 0 && examDays <= totalDays ? (
          <span className="inline-flex items-center gap-1">
            <Target className="h-3 w-3 text-amber-600" />
            考试日 {formatShortDate(examCountdown.targetDate)}
          </span>
        ) : null}
        {predictionWindow !== "today" ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-6 rounded-full"
              style={{
                background: "repeating-linear-gradient(90deg, #7c3aed 0 4px, #ddd6fe 4px 8px)",
              }}
            />
            虚线 = 按自然日均速度预测
          </span>
        ) : null}
      </div>
    </section>
  );
});
