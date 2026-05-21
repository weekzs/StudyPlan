import { Clock3, Settings2 } from "lucide-react";
import { memo } from "react";
import type { ExamCountdown } from "../types";
import { daysUntil, formatShortDate } from "../lib/date";

function getExamCountdownState(today: string, targetDate: string) {
  const remainingDays = daysUntil(today, targetDate);

  if (remainingDays > 0) {
    return {
      label: `${remainingDays} 天`,
      hint: `距离 ${formatShortDate(targetDate)}`,
      tone: "active" as const,
    };
  }

  if (remainingDays === 0) {
    return { label: "今天", hint: "今天考试", tone: "today" as const };
  }

  return { label: "已过期", hint: "请更新考试日期", tone: "expired" as const };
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

  return (
    <div
      className={`float-card-sm rounded-lg border px-3 py-3 ${
        isExpired ? "border-amber-200 bg-amber-50/80" : "border-emerald-100 bg-emerald-50/70"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Clock3 className={`h-4 w-4 ${isExpired ? "text-amber-700" : "text-emerald-700"}`} />
            考研倒计时
          </div>
          <div className="mt-1 flex items-end gap-2">
            <div className="text-2xl font-semibold leading-none text-slate-950">{state.label}</div>
            <div className="pb-0.5 text-xs text-slate-500">{state.hint}</div>
          </div>
        </div>
        <button
          aria-label="设置考研倒计时"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/80 bg-white/90 text-slate-600 shadow-soft transition-transform hover:-translate-y-0.5 hover:text-slate-950"
          onClick={onOpenSettings}
          type="button"
        >
          <Settings2 className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 rounded-md bg-white/70 px-2.5 py-2">
        <div className="truncate text-sm font-semibold text-slate-900">{countdown.title}</div>
        <div className="mt-0.5 text-xs text-slate-500">
          目标日期 {formatShortDate(countdown.targetDate)}，可随时修改
        </div>
      </div>
    </div>
  );
});
