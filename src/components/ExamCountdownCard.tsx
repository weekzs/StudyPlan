import { Clock3, Settings2, Target } from "lucide-react";
import { memo } from "react";
import type { ExamCountdown } from "../types";
import { daysUntil, formatShortDate } from "../lib/date";

function getExamCountdownState(today: string, targetDate: string) {
  const remainingDays = daysUntil(today, targetDate);

  if (remainingDays > 0) {
    return {
      label: `${remainingDays}`,
      unit: "天",
      hint: `距离 ${formatShortDate(targetDate)}`,
      tone: "active" as const,
    };
  }

  if (remainingDays === 0) {
    return { label: "今天", unit: "", hint: "今天考试", tone: "today" as const };
  }

  return { label: "已过期", unit: "", hint: "请更新考试日期", tone: "expired" as const };
}

type Props = {
  countdown: ExamCountdown;
  today: string;
  onOpenSettings: () => void;
};

export const ExamCountdownCard = memo(function ExamCountdownCard({
  countdown,
  today,
  onOpenSettings,
}: Props) {
  const state = getExamCountdownState(today, countdown.targetDate);
  const isExpired = state.tone === "expired";
  const isToday = state.tone === "today";

  return (
    <div
      className={`float-card-sm relative overflow-hidden rounded-xl border px-4 py-3.5 ${
        isExpired
          ? "border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/60"
          : isToday
            ? "border-rose-200 bg-gradient-to-br from-rose-50 to-pink-50/60"
            : "border-emerald-200/70 bg-gradient-to-br from-emerald-50 to-teal-50/60"
      }`}
    >
      {/* 装饰性图标 */}
      <Target
        aria-hidden="true"
        className={`pointer-events-none absolute -right-3 -top-3 h-20 w-20 ${
          isExpired ? "text-amber-200/60" : isToday ? "text-rose-200/60" : "text-emerald-200/50"
        }`}
      />

      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Clock3
              className={`h-4 w-4 ${
                isExpired ? "text-amber-700" : isToday ? "text-rose-700" : "text-emerald-700"
              }`}
            />
            考研倒计时
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span
              className={`text-3xl font-extrabold tracking-tight tabular-nums ${
                isExpired
                  ? "text-amber-900"
                  : isToday
                    ? "text-rose-900"
                    : "text-emerald-900"
              }`}
            >
              {state.label}
            </span>
            {state.unit ? (
              <span className="text-sm font-semibold text-slate-500">{state.unit}</span>
            ) : null}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{state.hint}</div>
        </div>
        <button
          aria-label="设置考研倒计时"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/90 text-slate-600 shadow-sm transition hover:rotate-12 hover:text-slate-950"
          onClick={onOpenSettings}
          type="button"
        >
          <Settings2 className="h-4 w-4" />
        </button>
      </div>
      <div className="relative mt-3 rounded-lg bg-white/80 px-3 py-2 backdrop-blur">
        <div className="truncate text-sm font-bold tracking-tight text-slate-900">
          {countdown.title}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">
          目标日期 {formatShortDate(countdown.targetDate)}，可随时修改
        </div>
      </div>
    </div>
  );
});
