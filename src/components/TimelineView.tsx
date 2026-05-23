import { ArrowRight, BookMarked, TrendingUp } from "lucide-react";
import { memo } from "react";
import type { BookStats, ExamCountdown } from "../types";
import { ProgressTimeline } from "./ProgressTimeline";

type Props = {
  stats: BookStats[];
  today: string;
  examCountdown: ExamCountdown;
  onSelectBook: (bookId: string) => void;
  onGoShelf: () => void;
};

export const TimelineView = memo(function TimelineView({
  stats,
  today,
  examCountdown,
  onSelectBook,
  onGoShelf,
}: Props) {
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-violet-500 to-purple-600" />
            <TrendingUp className="h-6 w-6 text-violet-600" />
            进度时间轴
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            所有书横向排在一条时间线上，按预计完成日排序，远期完成日也能一眼看到。
          </p>
        </div>
        <button
          className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-700"
          onClick={onGoShelf}
          type="button"
        >
          <BookMarked className="h-4 w-4" />
          去书架
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </button>
      </header>

      {stats.length > 0 ? (
        <ProgressTimeline
          stats={stats}
          examCountdown={examCountdown}
          today={today}
          onSelectBook={onSelectBook}
        />
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center shadow-soft backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 text-violet-700 shadow-soft">
            <TrendingUp className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-950">还没有任何书可以排</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            到「书架」添加第一本书或科目，时间轴就会自动显示。
          </p>
          <button
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
            onClick={onGoShelf}
            type="button"
          >
            去书架添加
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
});
