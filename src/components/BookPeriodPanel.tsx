import {
  BarChart3,
  CalendarRange,
  Camera,
  CheckCircle2,
  Target,
  TrendingUp,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppData, BookPeriodDay, BookPeriodRange, BookStats } from "../types";
import { formatShortDate } from "../lib/date";
import { getBookColor, getBookPeriodStats } from "../lib/progress";

const RANGE_OPTIONS: Array<{ id: BookPeriodRange; label: string }> = [
  { id: "week", label: "本周" },
  { id: "7d", label: "近7天" },
  { id: "month", label: "本月" },
  { id: "30d", label: "近30天" },
];

function Metric({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
        <span className="truncate">{label}</span>
        <span className="shrink-0 text-slate-400">{icon}</span>
      </div>
      <div className="mt-1 truncate text-xl font-bold tabular-nums text-slate-950">{value}</div>
      <div className="mt-0.5 truncate text-[11px] text-slate-500">{hint}</div>
    </div>
  );
}

function getDefaultSelectedDate(days: BookPeriodDay[], today: string, endDate: string) {
  return (
    days
      .slice()
      .reverse()
      .find((day) => day.pages > 0 || day.date === today)?.date ?? endDate
  );
}

type Props = {
  data: AppData;
  stats: BookStats;
  today: string;
  range: BookPeriodRange;
  onRangeChange: (range: BookPeriodRange) => void;
};

export const BookPeriodPanel = memo(function BookPeriodPanel({
  data,
  stats,
  today,
  range,
  onRangeChange,
}: Props) {
  const color = getBookColor(stats.book);
  const period = useMemo(
    () => getBookPeriodStats(data, stats.book.id, range, today),
    [data, range, stats.book.id, today],
  );
  const defaultSelectedDate = useMemo(
    () => getDefaultSelectedDate(period.days, today, period.endDate),
    [period.days, period.endDate, today],
  );
  const [selectedDate, setSelectedDate] = useState(defaultSelectedDate);

  useEffect(() => {
    setSelectedDate(defaultSelectedDate);
  }, [defaultSelectedDate, range, stats.book.id]);

  const maxPages = Math.max(1, ...period.days.map((day) => day.pages));
  const selectedDay =
    period.days.find((day) => day.date === selectedDate) ?? period.days.at(-1) ?? null;
  const dateRangeText = `${formatShortDate(period.startDate)} - ${formatShortDate(period.endDate)}`;
  const planText =
    period.planCompletionPercent !== null
      ? `${period.donePlans}/${period.totalPlans}`
      : "暂无计划";
  const paceText =
    stats.dailyRequiredPages !== null
      ? period.averagePagesPerDay >= stats.dailyRequiredPages
        ? `日均已达到 ${stats.dailyRequiredPages} 页要求`
        : `日均还差 ${stats.dailyRequiredPages - period.averagePagesPerDay} 页`
      : "设置截止日后可看节奏";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
            <CalendarRange className="h-4 w-4" style={{ color: color.solid }} aria-hidden="true" />
            周期进度
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {dateRangeText} · 只统计当前第 {stats.currentRound} 轮
          </p>
        </div>
        <div className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold sm:w-auto">
          {RANGE_OPTIONS.map((option) => (
            <button
              aria-pressed={range === option.id}
              className={`flex-1 rounded-lg px-3 py-1.5 transition-colors sm:flex-none ${
                range === option.id
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:bg-white/70 hover:text-slate-900"
              }`}
              key={option.id}
              onClick={() => onRangeChange(option.id)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Metric
          label="新增页数"
          value={`${period.totalPages} 页`}
          hint={`${period.activeDays}/${period.days.length} 天有阅读`}
          icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
        />
        <Metric
          label="日均页数"
          value={`${period.averagePagesPerDay} 页`}
          hint={`活跃日均 ${period.averagePagesPerActiveDay} 页`}
          icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
        />
        <Metric
          label="计划完成"
          value={planText}
          hint={
            period.planCompletionPercent !== null
              ? `${period.planCompletionPercent}% 完成`
              : "暂无关联计划"
          }
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <Metric
          label="学习足迹"
          value={`${period.recordCount} 条`}
          hint="关联到本书的图片/备注"
          icon={<Camera className="h-4 w-4" aria-hidden="true" />}
        />
        <Metric
          label="截止节奏"
          value={stats.dailyRequiredPages !== null ? `${stats.dailyRequiredPages} 页/天` : "未设置"}
          hint={paceText}
          icon={<Target className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white/70 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-950">每日新增趋势</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              点击柱子查看当天计划、足迹和页数。
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
            最高 {maxPages} 页
          </span>
        </div>

        <div className="overflow-x-auto px-3 py-4">
          <div
            className="grid min-w-[720px] items-end gap-1 sm:min-w-0"
            style={{ gridTemplateColumns: `repeat(${period.days.length}, minmax(24px, 1fr))` }}
          >
            {period.days.map((day) => {
              const height = day.pages > 0 ? Math.max(12, (day.pages / maxPages) * 100) : 4;
              const isToday = day.date === today;
              const isSelected = selectedDay?.date === day.date;
              const label = formatShortDate(day.date).replace("月", "/").replace("日", "");
              return (
                <button
                  aria-label={`${formatShortDate(day.date)}，新增 ${day.pages} 页，完成 ${day.donePlans}/${day.totalPlans} 个计划，${day.recordCount} 条足迹`}
                  className={`group flex h-32 min-w-0 flex-col items-center justify-end rounded-xl px-0.5 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${
                    isSelected ? "bg-white shadow-sm ring-1 ring-blue-200" : "hover:bg-white/70"
                  }`}
                  key={day.date}
                  onClick={() => setSelectedDate(day.date)}
                  type="button"
                >
                  <span className="mb-1 h-4 text-[10px] font-semibold tabular-nums text-slate-500">
                    {day.pages > 0 ? day.pages : ""}
                  </span>
                  <span className="flex h-20 w-full items-end justify-center">
                    <span
                      className="w-3.5 rounded-t-md transition-[height,transform,background-color,opacity] duration-200 group-hover:scale-x-110"
                      style={{
                        height: `${height}%`,
                        backgroundColor: day.pages > 0 ? color.solid : "#DDE5EF",
                        opacity: day.pages > 0 ? (isSelected ? 1 : 0.78) : 0.8,
                      }}
                    />
                  </span>
                  <span
                    className={`mt-1 h-1.5 w-1.5 rounded-full ${
                      isToday ? "bg-blue-600" : day.hasReading ? "bg-slate-400" : "bg-transparent"
                    }`}
                  />
                  <span className="mt-1 text-[10px] tabular-nums text-slate-500">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedDay ? (
          <div className="border-t border-slate-200 bg-white px-4 py-3">
            <div className="grid gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">选中日期</div>
                <div className="mt-0.5 font-semibold text-slate-950">
                  {formatShortDate(selectedDay.date)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">新增页数</div>
                <div className="mt-0.5 font-semibold tabular-nums text-slate-950">
                  {selectedDay.pages} 页
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">计划完成</div>
                <div className="mt-0.5 font-semibold tabular-nums text-slate-950">
                  {selectedDay.totalPlans > 0
                    ? `${selectedDay.donePlans}/${selectedDay.totalPlans}`
                    : "暂无"}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">学习足迹</div>
                <div className="mt-0.5 font-semibold tabular-nums text-slate-950">
                  {selectedDay.recordCount} 条
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
});
