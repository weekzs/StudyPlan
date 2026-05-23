import { ChevronLeft, ChevronRight } from "lucide-react";
import { memo, useMemo } from "react";
import type { Book, ProgressEntry } from "../types";
import { formatMonthTitle, getMonthGrid, shiftMonth } from "../lib/date";
import { getBookColor, getBookStats } from "../lib/progress";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

type Props = {
  title: string;
  subtitle: string;
  books: Book[];
  entries: ProgressEntry[];
  today: string;
  month: string;
  selectedDate: string | null;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
};

export const CalendarPanel = memo(function CalendarPanel({
  title,
  subtitle,
  books,
  entries,
  today,
  month,
  selectedDate,
  onMonthChange,
  onDateSelect,
}: Props) {
  const days = useMemo(() => getMonthGrid(month), [month]);
  const stats = useMemo(
    () => books.map((book) => getBookStats(book, entries, today)),
    [books, entries, today],
  );
  const bookIds = useMemo(() => new Set(books.map((b) => b.id)), [books]);
  const booksById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  return (
    <section className="float-card rounded-lg border border-slate-200 bg-white p-4 shadow-soft xl:sticky xl:top-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            aria-label="上个月"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            type="button"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-24 text-center text-sm font-semibold text-slate-800">
            {formatMonthTitle(month)}
          </div>
          <button
            aria-label="下个月"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            type="button"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1.5">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const dayRecords = entries.filter(
            (entry) =>
              entry.date === day.date &&
              bookIds.has(entry.bookId) &&
              entry.dailyPages > 0,
          );
          const completionStats = stats.filter((item) => item.completionDate === day.date);
          const visibleCompletions = completionStats.slice(0, 2);
          const extraCount = Math.max(completionStats.length - visibleCompletions.length, 0);
          const totalRead = dayRecords.reduce(
            (sum, entry) => sum + Math.max(entry.dailyPages, 0),
            0,
          );
          const isToday = day.date === today;
          const isSelected = day.date === selectedDate;

          return (
            <button
              className={`min-h-[82px] rounded-md border p-2 text-left transition hover:border-blue-300 hover:bg-blue-50/40 ${
                isSelected
                  ? "border-blue-400 bg-blue-50"
                  : isToday
                    ? "border-emerald-300 bg-emerald-50/70"
                    : day.inMonth
                      ? "border-slate-200 bg-white"
                      : "border-slate-100 bg-slate-50/60 text-slate-400"
              }`}
              key={day.date}
              onClick={() => onDateSelect(day.date)}
              type="button"
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-sm font-semibold ${isToday ? "text-emerald-800" : ""}`}>
                  {day.dayNumber}
                </span>
                {totalRead > 0 ? (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    +{totalRead}
                  </span>
                ) : null}
              </div>

              <div className="mt-1.5 space-y-1">
                {visibleCompletions.map((item) => {
                  const color = getBookColor(item.book);
                  return (
                    <div
                      className="truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                      key={`${item.book.id}-${day.date}`}
                      style={{
                        backgroundColor: color.soft,
                        borderColor: color.border,
                        color: color.text,
                      }}
                    >
                      {item.book.title} 完成
                    </div>
                  );
                })}
                {extraCount > 0 ? (
                  <div className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    +{extraCount}
                  </div>
                ) : null}
                {dayRecords
                  .slice(0, completionStats.length > 0 ? 1 : 2)
                  .map((entry) => {
                    const book = booksById.get(entry.bookId);
                    if (!book || entry.dailyPages <= 0) return null;
                    const color = getBookColor(book);
                    return (
                      <div
                        className="truncate text-[10px] text-slate-500"
                        key={entry.id}
                        style={{ color: color.text }}
                      >
                        {book.title} +{entry.dailyPages} 页
                      </div>
                    );
                  })}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
});
