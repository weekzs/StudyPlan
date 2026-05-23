import { ArrowRight, CalendarDays, Sparkles } from "lucide-react";
import { memo, useMemo } from "react";
import type { AppData, BookStats } from "../types";
import { addDays, formatShortDate } from "../lib/date";
import { getBookColor } from "../lib/progress";
import { CalendarPanel } from "./CalendarPanel";

type Props = {
  data: AppData;
  stats: BookStats[];
  today: string;
  visibleMonth: string;
  selectedDate: string | null;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
  onSelectBook: (bookId: string) => void;
};

export const CalendarView = memo(function CalendarView({
  data,
  stats,
  today,
  visibleMonth,
  selectedDate,
  onMonthChange,
  onDateSelect,
  onSelectBook,
}: Props) {
  // 接下来 30 天的预计完成清单
  const upcoming = useMemo(() => {
    const cutoff = addDays(today, 30);
    return stats
      .filter(
        (s) =>
          s.completionDate &&
          s.completionKind === "projected" &&
          s.completionDate >= today &&
          s.completionDate <= cutoff,
      )
      .sort((a, b) => (a.completionDate ?? "").localeCompare(b.completionDate ?? ""));
  }, [stats, today]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
          <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
          <CalendarDays className="h-6 w-6 text-blue-600" />
          日历
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          月度日历视图，点击日期查看当天计划与记录；预计完成日会随今日速度自动移动。
        </p>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <CalendarPanel
          title="预计完成日历"
          subtitle="完成标签会随着今天输入的页数自动移动，点击日期看当天详情"
          books={data.books}
          entries={data.entries}
          today={today}
          month={visibleMonth}
          selectedDate={selectedDate}
          onMonthChange={onMonthChange}
          onDateSelect={onDateSelect}
        />

        <aside className="space-y-4 xl:sticky xl:top-32">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-100 to-rose-100 text-amber-700">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-bold text-slate-950">未来 30 天预计完成</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              按今天速度推算，完成日越靠近越早完成。
            </p>

            <div className="mt-3 space-y-1.5">
              {upcoming.length > 0 ? (
                upcoming.map((item) => {
                  const color = getBookColor(item.book);
                  const days = (() => {
                    if (!item.completionDate) return 0;
                    let d = 0;
                    let cursor = today;
                    while (cursor < item.completionDate) {
                      cursor = addDays(cursor, 1);
                      d += 1;
                    }
                    return d;
                  })();
                  return (
                    <button
                      key={item.book.id}
                      onClick={() => onSelectBook(item.book.id)}
                      type="button"
                      className="group flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-soft"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: color.solid }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-slate-950">
                          {item.book.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatShortDate(item.completionDate ?? today)} ·{" "}
                          <span className="font-semibold" style={{ color: color.text }}>
                            {days} 天后
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
                    </button>
                  );
                })
              ) : (
                <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500">
                  未来 30 天没有预计完成项。
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-blue-50/40 to-indigo-50/30 p-4 shadow-soft">
            <h2 className="text-sm font-bold text-slate-950">日历用法</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-6 text-slate-600">
              <li>· 点击任意日期查看当天的计划、阅读记录和预计完成项</li>
              <li>· 月历上的彩色标签是该书"预计完成"的位置</li>
              <li>· 数字角标 +N 是当天合计阅读页数</li>
              <li>· 顶部"今天"按钮可快速跳到今天</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
});
