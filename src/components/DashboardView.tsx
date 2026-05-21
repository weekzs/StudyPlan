import { BookOpen, CheckCircle2, Clock3, Library, ListChecks, Save } from "lucide-react";
import { memo } from "react";
import type { AppData, BookStats, ExamCountdown } from "../types";
import { addDays, formatShortDate } from "../lib/date";
import { StatCard } from "./StatCard";
import { ExamCountdownCard } from "./ExamCountdownCard";
import { AddBookPanel } from "./AddBookPanel";
import { BookCard } from "./BookCard";
import { CalendarPanel } from "./CalendarPanel";
import { RecurringPlanPanel } from "./RecurringPlanPanel";
import { NotesPanel } from "./NotesPanel";

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center shadow-soft">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
        <BookOpen className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-950">先添加一本书或一个科目</h2>
      <p className="mt-2 text-sm text-slate-500">
        添加后，每天输入读到第几页，日历会自动标出预计完成日。
      </p>
    </div>
  );
}

type Props = {
  data: AppData;
  stats: BookStats[];
  today: string;
  visibleMonth: string;
  selectedDate: string | null;
  examCountdown: ExamCountdown;
  onAddBook: (title: string, totalPages: number) => Promise<boolean>;
  onSelectBook: (bookId: string) => void;
  onEditBook: (bookId: string) => void;
  onOpenExamSettings: () => void;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
  onAddRecurringPlan: (title: string, bookId: string | null) => Promise<boolean>;
  onUpdateRecurringPlan: (planId: string, title: string, bookId: string | null) => Promise<boolean>;
  onToggleRecurringPlanActive: (planId: string) => void;
  onAddNote: (title: string, body: string, colorIndex?: number) => Promise<boolean>;
  onUpdateNote: (noteId: string, title: string, body: string, colorIndex: number) => Promise<boolean>;
  onDeleteNote: (noteId: string) => void;
};

export const DashboardView = memo(function DashboardView({
  data,
  stats,
  today,
  visibleMonth,
  selectedDate,
  examCountdown,
  onAddBook,
  onSelectBook,
  onEditBook,
  onOpenExamSettings,
  onMonthChange,
  onDateSelect,
  onAddRecurringPlan,
  onUpdateRecurringPlan,
  onToggleRecurringPlanActive,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: Props) {
  const completedCount = stats.filter((item) => item.isComplete).length;
  const activeCount = stats.length - completedCount;
  const todayPages = stats.reduce((sum, item) => sum + Math.max(item.todayPages, 0), 0);
  const projectedThisWeek = stats.filter((item) => {
    if (!item.completionDate || item.completionKind !== "projected") return false;
    return item.completionDate <= addDays(today, 7);
  }).length;
  const nextCompletion = stats
    .filter((item) => item.completionDate && item.completionKind === "projected")
    .slice()
    .sort((a, b) => (a.completionDate ?? "").localeCompare(b.completionDate ?? ""))[0];

  return (
    <div className="space-y-5">
      <section className="float-card rounded-lg border border-slate-200 bg-white/90 p-3 shadow-soft">
        <div className="grid gap-3 lg:grid-cols-[260px_minmax(0,1fr)]">
          <ExamCountdownCard
            countdown={examCountdown}
            today={today}
            onOpenSettings={onOpenExamSettings}
          />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<Library className="h-4 w-4" />}
              label="学习项目"
              value={`${data.books.length}`}
              hint={`${activeCount} 个进行中`}
            />
            <StatCard
              icon={<ListChecks className="h-4 w-4" />}
              label="今日新增"
              value={`${todayPages}`}
              hint="所有项目合计页"
            />
            <StatCard
              icon={<Clock3 className="h-4 w-4" />}
              label="7 天内预计"
              value={`${projectedThisWeek}`}
              hint="按今天速度"
            />
            <StatCard
              icon={<CheckCircle2 className="h-4 w-4" />}
              label="下一项完成"
              value={
                nextCompletion?.completionDate
                  ? formatShortDate(nextCompletion.completionDate)
                  : "暂无"
              }
              hint={nextCompletion?.book.title ?? `${completedCount} 项已完成`}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>今天是 {formatShortDate(today)}，继续按实际新增速度更新预测。</span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-100 bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
            <Save className="h-3.5 w-3.5" />
            数据已保存到 Docker 数据卷
          </span>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_430px]">
        <section className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-slate-950">书架总览</h1>
              <p className="mt-1 text-sm text-slate-500">
                每天录入当前页，列表和日历会一起更新。
              </p>
            </div>
            <div className="text-sm text-slate-500">
              {stats.length > 0 ? `${stats.length} 个学习项目` : "先添加第一个学习项目"}
            </div>
          </div>

          <AddBookPanel onAddBook={onAddBook} />

          {stats.length > 0 ? (
            <div className="space-y-2">
              {stats.map((item) => (
                <BookCard key={item.book.id} stats={item} onEdit={onEditBook} onOpen={onSelectBook} />
              ))}
            </div>
          ) : (
            <EmptyState />
          )}
        </section>

        <CalendarPanel
          title="预计完成日历"
          subtitle="完成标签会随着今天输入的页数自动移动"
          books={data.books}
          entries={data.entries}
          today={today}
          month={visibleMonth}
          selectedDate={selectedDate}
          onMonthChange={onMonthChange}
          onDateSelect={onDateSelect}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[0.95fr_1.05fr]">
        <RecurringPlanPanel
          books={data.books}
          plans={data.recurringPlans}
          onAddPlan={onAddRecurringPlan}
          onToggleActive={onToggleRecurringPlanActive}
          onUpdatePlan={onUpdateRecurringPlan}
        />
        <NotesPanel
          notes={data.notes}
          onAddNote={onAddNote}
          onDeleteNote={onDeleteNote}
          onUpdateNote={onUpdateNote}
        />
      </div>
    </div>
  );
});
