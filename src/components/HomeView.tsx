import {
  ArrowRight,
  BellRing,
  BookMarked,
  BookOpen,
  Camera,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Flame,
  ListChecks,
  Repeat2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { memo, useMemo, useState } from "react";
import type { AppData, ExamCountdown, ProgressEntry } from "../types";
import { assetUrl } from "../lib/assets";
import { addDays, daysUntil, formatShortDate, todayString } from "../lib/date";
import { getBookColor, getStudyDays, getStudySummary } from "../lib/progress";
import { ExamCountdownCard } from "./ExamCountdownCard";

type Props = {
  data: AppData;
  examCountdown: ExamCountdown;
  today: string;
  onSelectBook: (bookId: string) => void;
  onOpenExamSettings: () => void;
  onOpenToday: () => void;
  onGoRecords: (date?: string) => void;
  onGoShelf: () => void;
  onGoTimeline: () => void;
  onGoCalendar: () => void;
  onGoNotes: () => void;
  onGoHabits: () => void;
};

function formatEntrySummary(entry: ProgressEntry): string {
  const prefix = entry.dailyPagesMode === "manual" ? "手动 " : "";
  return `${prefix}+${Math.max(entry.dailyPages, 0)} 页 → ${entry.page}`;
}

function StatTile({
  icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  accent: "emerald" | "amber" | "blue" | "violet";
}) {
  const palette = {
    emerald: "from-emerald-50 to-emerald-100/60 border-emerald-200/70 text-emerald-700",
    amber: "from-amber-50 to-orange-100/60 border-amber-200/70 text-amber-700",
    blue: "from-blue-50 to-indigo-100/60 border-blue-200/70 text-blue-700",
    violet: "from-violet-50 to-purple-100/60 border-violet-200/70 text-violet-700",
  };
  return (
    <div
      className={`float-card-sm relative overflow-hidden rounded-xl border bg-gradient-to-br p-4 ${palette[accent]}`}
    >
      <div className="flex items-center gap-2 text-xs font-medium opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">
        {value}
      </div>
      {hint ? <div className="mt-0.5 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

/** GitHub 风格热力图：以"今天"为右下角，往前展示固定周数。 */
function ActivityHeatmap({
  days,
  today,
  weeksToShow = 26,
}: {
  days: ReturnType<typeof getStudyDays>;
  today: string;
  weeksToShow?: number;
}) {
  const dayMap = useMemo(() => {
    const map = new Map<string, (typeof days)[number]>();
    for (const d of days) map.set(d.date, d);
    return map;
  }, [days]);

  const maxPages = useMemo(
    () => days.reduce((m, d) => Math.max(m, d.totalPages), 0),
    [days],
  );

  function intensity(pages: number, hasActivity: boolean): number {
    if (!hasActivity && pages === 0) return 0;
    if (pages === 0 && hasActivity) return 1;
    if (maxPages === 0) return 1;
    const ratio = pages / maxPages;
    if (ratio < 0.25) return 1;
    if (ratio < 0.5) return 2;
    if (ratio < 0.75) return 3;
    return 4;
  }

  const intensityColors = [
    "bg-slate-100",
    "bg-emerald-200",
    "bg-emerald-400",
    "bg-emerald-600",
    "bg-emerald-700",
  ];

  const todayParts = today.split("-").map(Number);
  const todayDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const todayWeekday = (todayDate.getDay() + 6) % 7;
  const lastColMonday = addDays(today, -todayWeekday);
  const firstColMonday = addDays(lastColMonday, -(weeksToShow - 1) * 7);

  const cols: { week: string; cells: { date: string; inFuture: boolean }[] }[] = [];
  for (let w = 0; w < weeksToShow; w += 1) {
    const monday = addDays(firstColMonday, w * 7);
    const cells = [] as { date: string; inFuture: boolean }[];
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(monday, d);
      cells.push({ date, inFuture: date > today });
    }
    cols.push({ week: monday, cells });
  }

  const monthLabels = useMemo(() => {
    const seen = new Set<string>();
    return cols.map((c, idx) => {
      const m = c.week.slice(0, 7);
      if (!seen.has(m)) {
        seen.add(m);
        return { idx, label: `${parseInt(c.week.slice(5, 7), 10)}月` };
      }
      return null;
    });
  }, [cols]);

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex flex-col gap-1 pb-1">
        <div className="flex gap-[3px] pl-7">
          {monthLabels.map((m, i) =>
            m ? (
              <div
                key={i}
                className="text-[10px] font-medium text-slate-400"
                style={{ width: 13 }}
              >
                {m.label}
              </div>
            ) : (
              <div key={i} style={{ width: 13 }} />
            ),
          )}
        </div>

        <div className="flex gap-[3px]">
          <div className="flex flex-col gap-[3px] pr-1 text-[9px] text-slate-400">
            {["一", "三", "五", "日"].map((d, i) => (
              <div
                key={d}
                style={{ height: 13, marginTop: i === 0 ? 0 : 13 }}
                className="flex items-center"
              >
                {d}
              </div>
            ))}
          </div>

          {cols.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-[3px]">
              {col.cells.map((cell) => {
                const day = dayMap.get(cell.date);
                const level = intensity(day?.totalPages ?? 0, day?.hasActivity ?? false);
                const isToday = cell.date === today;
                return (
                  <div
                    key={cell.date}
                    className={`h-[10px] w-[10px] rounded-[2px] ${
                      cell.inFuture
                        ? "border border-dashed border-slate-200 bg-transparent"
                        : intensityColors[level]
                    } ${isToday ? "ring-2 ring-amber-400 ring-offset-1" : ""}`}
                    title={`${cell.date}${
                      day
                        ? ` · ${day.totalPages} 页 · ${day.bookCount} 本`
                        : cell.inFuture
                          ? " · 未来"
                          : " · 无记录"
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>

        <div className="ml-7 mt-2 flex items-center gap-1.5 text-[10px] text-slate-500">
          <span>少</span>
          {intensityColors.map((c, i) => (
            <span key={i} className={`h-[10px] w-[10px] rounded-[2px] ${c}`} />
          ))}
          <span>多</span>
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  icon,
  title,
  desc,
  badge,
  onClick,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  badge?: string;
  onClick: () => void;
  accent: "emerald" | "blue" | "rose" | "amber" | "violet" | "cyan";
}) {
  const palette = {
    emerald:
      "border-emerald-200/70 hover:border-emerald-400 hover:shadow-glow bg-gradient-to-br from-white to-emerald-50/40",
    blue: "border-blue-200/70 hover:border-blue-400 bg-gradient-to-br from-white to-blue-50/40",
    rose: "border-rose-200/70 hover:border-rose-400 bg-gradient-to-br from-white to-rose-50/40",
    amber: "border-amber-200/70 hover:border-amber-400 bg-gradient-to-br from-white to-amber-50/40",
    violet:
      "border-violet-200/70 hover:border-violet-400 bg-gradient-to-br from-white to-violet-50/40",
    cyan: "border-cyan-200/70 hover:border-cyan-400 bg-gradient-to-br from-white to-cyan-50/40",
  };
  const iconBg = {
    emerald: "bg-gradient-to-br from-emerald-500 to-emerald-700",
    blue: "bg-gradient-to-br from-blue-500 to-indigo-600",
    rose: "bg-gradient-to-br from-rose-500 to-rose-600",
    amber: "bg-gradient-to-br from-amber-500 to-orange-600",
    violet: "bg-gradient-to-br from-violet-500 to-purple-600",
    cyan: "bg-gradient-to-br from-cyan-500 to-blue-600",
  };
  return (
    <button
      className={`float-card-sm group flex w-full items-center gap-3 rounded-xl border bg-white p-3.5 text-left transition ${palette[accent]}`}
      onClick={onClick}
      type="button"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-soft transition group-hover:scale-105 ${iconBg[accent]}`}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-950">{title}</span>
          {badge ? (
            <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">{desc}</div>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-slate-700" />
    </button>
  );
}

export const HomeView = memo(function HomeView({
  data,
  examCountdown,
  today,
  onSelectBook,
  onOpenExamSettings,
  onOpenToday,
  onGoRecords,
  onGoShelf,
  onGoTimeline,
  onGoCalendar,
  onGoNotes,
  onGoHabits,
}: Props) {
  const summary = useMemo(() => getStudySummary(data, today), [data, today]);
  const days = useMemo(() => getStudyDays(data), [data]);
  const activeDays = useMemo(() => days.filter((d) => d.hasActivity), [days]);
  const booksById = useMemo(
    () => new Map(data.books.map((b) => [b.id, b])),
    [data.books],
  );
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );
  const recentRecords = useMemo(
    () =>
      data.studyRecords
        .slice()
        .sort((left, right) => {
          if (left.date !== right.date) return right.date.localeCompare(left.date);
          return right.createdAt.localeCompare(left.createdAt);
        })
        .slice(0, 4),
    [data.studyRecords],
  );

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, typeof activeDays>();
    for (const d of activeDays) {
      const key = d.date.slice(0, 7);
      const list = groups.get(key) ?? [];
      list.push(d);
      groups.set(key, list);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, list]) => ({
        month,
        days: list.slice().reverse(),
      }));
  }, [activeDays]);

  const [expandedMonth, setExpandedMonth] = useState<string | null>(
    groupedByMonth[0]?.month ?? null,
  );

  // 临近提醒数（用于侧边按钮的 badge）
  const reminderCount = useMemo(() => {
    return data.notes.filter(
      (n) =>
        !n.isDone && !n.isArchived && n.dueDate && daysUntil(today, n.dueDate) <= 3,
    ).length;
  }, [data.notes, today]);

  return (
    <div className="space-y-5">
      {/* Hero：倒计时 + 6 个快捷跳转 */}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ExamCountdownCard
          countdown={examCountdown}
          today={today}
          onOpenSettings={onOpenExamSettings}
        />
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          <QuickAction
            accent="blue"
            icon={<CalendarCheck2 className="h-4 w-4" />}
            title="今天的计划"
            desc="阅读、计划、习惯"
            onClick={onOpenToday}
          />
          <QuickAction
            accent="cyan"
            icon={<Camera className="h-4 w-4" />}
            title="学习证据"
            desc={`${data.studyRecords.length} 条图片 / 备注`}
            onClick={() => onGoRecords(today)}
          />
          <QuickAction
            accent="emerald"
            icon={<BookMarked className="h-4 w-4" />}
            title="书架"
            desc={`${data.books.length} 本书 · 添加 / 编辑`}
            onClick={onGoShelf}
          />
          <QuickAction
            accent="violet"
            icon={<TrendingUp className="h-4 w-4" />}
            title="时间轴"
            desc="按完成日排序的进度"
            onClick={onGoTimeline}
          />
          <QuickAction
            accent="cyan"
            icon={<CalendarDays className="h-4 w-4" />}
            title="日历"
            desc="月度视图、完成日"
            onClick={onGoCalendar}
          />
          <QuickAction
            accent="rose"
            icon={<BellRing className="h-4 w-4" />}
            title="便签 / 提醒"
            desc="截止日、阶段调整"
            badge={reminderCount > 0 ? String(reminderCount) : undefined}
            onClick={onGoNotes}
          />
          <QuickAction
            accent="amber"
            icon={<Repeat2 className="h-4 w-4" />}
            title="每日习惯"
            desc={`${data.recurringPlans.filter((p) => p.isActive).length} 个进行中`}
            onClick={onGoHabits}
          />
        </div>
      </div>

      {/* 4 张统计卡 */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          accent="emerald"
          icon={<CalendarCheck2 className="h-4 w-4" />}
          label="累计学习天数"
          value={summary.totalDays}
          hint={`共 ${summary.totalPages} 页`}
        />
        <StatTile
          accent="amber"
          icon={<Flame className="h-4 w-4" />}
          label="当前连续天数"
          value={summary.currentStreak}
          hint={summary.currentStreak > 0 ? "保持下去" : "今天还没开始"}
        />
        <StatTile
          accent="blue"
          icon={<ListChecks className="h-4 w-4" />}
          label="活跃日均页数"
          value={summary.avgPagesPerActiveDay}
          hint="只统计有阅读的日子"
        />
        <StatTile
          accent="violet"
          icon={<Trophy className="h-4 w-4" />}
          label="最长连续 / 已完成轮次"
          value={`${summary.longestStreak} / ${summary.totalRoundsCompleted}`}
          hint={`最长 ${summary.longestStreak} 天 · ${summary.totalRoundsCompleted} 轮`}
        />
      </div>

      {recentRecords.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">最近学习证据</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                图片、备注和关联书籍会单独沉淀在学习记录页。
              </p>
            </div>
            <button
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
              onClick={() => onGoRecords()}
              type="button"
            >
              查看全部
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {recentRecords.map((record) => {
              const linkedBook = record.bookId ? booksById.get(record.bookId) ?? null : null;
              const color = linkedBook ? getBookColor(linkedBook) : null;
              const firstAsset = record.assetIds
                .map((assetId) => assetsById.get(assetId))
                .find(Boolean);
              return (
                <button
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-soft"
                  key={record.id}
                  onClick={() => onGoRecords(record.date)}
                  type="button"
                >
                  <div className="aspect-[16/9] bg-white">
                    {firstAsset ? (
                      <img
                        alt={firstAsset.originalName}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        src={assetUrl(firstAsset.id, "thumb")}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-300">
                        <Camera className="h-7 w-7" />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="truncate text-sm font-bold text-slate-950">{record.title}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <span>{formatShortDate(record.date)}</span>
                      {linkedBook && color ? (
                        <>
                          <span className="text-slate-300">·</span>
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: color.solid }}
                          />
                          <span className="truncate">{linkedBook.title}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 热力图 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-950">活跃热力图</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              过去半年每日学习强度，色块越深当天页数越多。
            </p>
          </div>
          <div className="text-xs text-slate-500">
            首条 {summary.firstDate ? formatShortDate(summary.firstDate) : "—"} · 最近{" "}
            {summary.lastDate ? formatShortDate(summary.lastDate) : "—"}
          </div>
        </div>
        <div className="mt-4">
          {activeDays.length > 0 ? (
            <ActivityHeatmap days={days} today={today} weeksToShow={26} />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-8 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">还没有学习记录</p>
              <button
                className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                onClick={onGoShelf}
                type="button"
              >
                去添加第一本书
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 每日记录 */}
      {activeDays.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-slate-950">每日记录</h2>
            <span className="text-xs text-slate-500">{activeDays.length} 个学习日</span>
          </div>

          <div className="space-y-3">
            {groupedByMonth.map(({ month, days: monthDays }) => {
              const expanded = expandedMonth === month;
              const totalPages = monthDays.reduce((s, d) => s + d.totalPages, 0);
              return (
                <div
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft"
                  key={month}
                >
                  <button
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
                    onClick={() => setExpandedMonth(expanded ? null : month)}
                    type="button"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-950">
                        {month.replace("-", "年")}月
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {monthDays.length} 天 · 累计 {totalPages} 页
                      </div>
                    </div>
                    <span className="text-xs text-slate-400">
                      {expanded ? "收起" : "展开"}
                    </span>
                  </button>
                  {expanded ? (
                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {monthDays.map((day) => (
                        <div className="px-4 py-3" key={day.date}>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-sm font-bold text-slate-950">
                              {formatShortDate(day.date)}
                            </span>
                            {day.totalPages > 0 ? (
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                +{day.totalPages} 页
                              </span>
                            ) : null}
                            {day.bookCount > 0 ? (
                              <span className="text-[11px] text-slate-500">
                                {day.bookCount} 本书
                              </span>
                            ) : null}
                            {day.totalDailyPlans > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                计划 {day.doneDailyPlans}/{day.totalDailyPlans}
                              </span>
                            ) : null}
                            {day.totalRecurring > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                <Repeat2 className="h-3 w-3 text-blue-600" />
                                习惯 {day.doneRecurring}/{day.totalRecurring}
                              </span>
                            ) : null}
                          </div>
                          {day.entries.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {day.entries.map((entry) => {
                                const book = booksById.get(entry.bookId);
                                if (!book) return null;
                                const color = getBookColor(book);
                                return (
                                  <button
                                    key={entry.id}
                                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition hover:-translate-y-0.5 hover:shadow-sm"
                                    onClick={() => onSelectBook(book.id)}
                                    type="button"
                                    style={{
                                      backgroundColor: color.soft,
                                      borderColor: color.border,
                                      color: color.text,
                                    }}
                                  >
                                    <span
                                      className="h-1.5 w-1.5 rounded-full"
                                      style={{ backgroundColor: color.solid }}
                                    />
                                    <span className="font-bold">{book.title}</span>
                                    <span className="opacity-80">
                                      {formatEntrySummary(entry)}
                                    </span>
                                    {entry.round > 1 ? (
                                      <span className="ml-1 rounded-sm bg-violet-100 px-1 text-[9px] font-bold text-violet-700">
                                        第{entry.round}轮
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
});
