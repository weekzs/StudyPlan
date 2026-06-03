import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  Edit3,
  Images,
  ListChecks,
  NotebookPen,
  Plus,
  Repeat2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  memo,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import type { AppData, BookStats, DailyPlan } from "../types";
import { assetUrl } from "../lib/assets";
import { addDays, formatShortDate } from "../lib/date";
import {
  getActiveRecurringPlansForDate,
  getBookColor,
  getPlansForDate,
  getPreviousEntry,
  getRecurringPlanLog,
  getStudyRecordsForDate,
} from "../lib/progress";
import { buildBookHref, buildHref } from "../lib/router";
import { RecordComposer } from "./RecordComposer";

type Props = {
  data: AppData;
  stats: BookStats[];
  today: string;
  date: string;
  initialBookId?: string | null;
  onNavigate: (href: string, options?: { replace?: boolean; scroll?: boolean }) => void;
  onAddPlan: (date: string, title: string, bookId: string | null) => Promise<boolean>;
  onUpdatePlan: (planId: string, title: string, bookId: string | null) => Promise<boolean>;
  onTogglePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onToggleRecurringPlan: (planId: string, date: string) => void;
  onSaveProgress: (
    bookId: string,
    date: string,
    page: number,
    manualDailyPages?: number | null,
  ) => Promise<boolean>;
  onAddStudyRecord: (
    date: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assets: AppData["studyAssets"],
  ) => Promise<boolean>;
};

type ProgressMode = "delta" | "page";

type TrailDefaults = {
  bookId: string | null;
  planRef: string;
  title: string;
};

function formatEntrySummary(dailyPages: number, page: number, isManual: boolean) {
  const prefix = isManual ? "手动 " : "";
  return `${prefix}+${Math.max(dailyPages, 0)} 页，到 ${page}`;
}

function canHandleClientNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export const DayWorkspace = memo(function DayWorkspace({
  data,
  stats,
  today,
  date,
  initialBookId = null,
  onNavigate,
  onAddPlan,
  onUpdatePlan,
  onTogglePlan,
  onDeletePlan,
  onToggleRecurringPlan,
  onSaveProgress,
  onAddStudyRecord,
}: Props) {
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanBookId, setNewPlanBookId] = useState("");
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingBookId, setEditingBookId] = useState("");
  const [progressBookId, setProgressBookId] = useState(initialBookId ?? data.books[0]?.id ?? "");
  const [progressMode, setProgressMode] = useState<ProgressMode>("delta");
  const [draftPage, setDraftPage] = useState("");
  const [draftDelta, setDraftDelta] = useState("");
  const [progressError, setProgressError] = useState("");
  const [isTrailComposerOpen, setIsTrailComposerOpen] = useState(false);
  const [trailDefaults, setTrailDefaults] = useState<TrailDefaults>({
    bookId: initialBookId ?? null,
    planRef: "",
    title: "",
  });

  const booksById = useMemo(() => new Map(data.books.map((book) => [book.id, book])), [data.books]);
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );

  useEffect(() => {
    if (initialBookId && data.books.some((book) => book.id === initialBookId)) {
      setProgressBookId(initialBookId);
    } else if (!progressBookId && data.books[0]) {
      setProgressBookId(data.books[0].id);
    }
  }, [data.books, initialBookId, progressBookId]);

  const progressBook = progressBookId ? booksById.get(progressBookId) ?? null : null;
  const currentDayEntry = progressBook
    ? data.entries.find(
        (entry) =>
          entry.bookId === progressBook.id &&
          entry.date === date &&
          entry.round === progressBook.currentRound,
      ) ?? null
    : null;
  const previousEntry = progressBook
    ? getPreviousEntry(data.entries, progressBook.id, date, progressBook.currentRound)
    : null;
  const baselinePage = currentDayEntry?.baselinePage ?? previousEntry?.page ?? 0;

  useEffect(() => {
    const page = currentDayEntry?.page ?? baselinePage;
    const delta = currentDayEntry ? Math.max(currentDayEntry.dailyPages, 0) : "";
    setDraftPage(String(page));
    setDraftDelta(currentDayEntry ? String(delta) : "");
    setProgressMode("delta");
    setProgressError("");
  }, [
    baselinePage,
    currentDayEntry?.dailyPages,
    currentDayEntry?.page,
    progressBookId,
  ]);

  const dayPlans = useMemo(() => getPlansForDate(data.dailyPlans, date), [data.dailyPlans, date]);
  const recurringDayPlans = useMemo(
    () => getActiveRecurringPlansForDate(data.recurringPlans, date),
    [data.recurringPlans, date],
  );
  const dayEntries = useMemo(
    () =>
      data.entries
        .filter((entry) => entry.date === date && entry.dailyPages > 0)
        .slice()
        .sort((left, right) => left.bookId.localeCompare(right.bookId)),
    [data.entries, date],
  );
  const dayRecords = useMemo(
    () => getStudyRecordsForDate(data.studyRecords, date),
    [data.studyRecords, date],
  );
  const completionStats = useMemo(
    () => stats.filter((item) => item.completionDate === date),
    [stats, date],
  );
  const titleSuggestions = useMemo(() => {
    const values = [
      ...dayPlans.map((plan) => plan.title),
      ...recurringDayPlans.map((plan) => plan.title),
      ...data.studyRecords
        .slice()
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map((record) => record.title),
    ];
    return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).slice(0, 30);
  }, [data.studyRecords, dayPlans, recurringDayPlans]);

  const recurringDoneCount = recurringDayPlans.filter(
    (plan) => getRecurringPlanLog(data.recurringPlanLogs, plan.id, date)?.isDone,
  ).length;
  const totalPlanCount = dayPlans.length + recurringDayPlans.length;
  const completedPlanCount = dayPlans.filter((plan) => plan.isDone).length + recurringDoneCount;
  const totalPages = dayEntries.reduce((sum, entry) => sum + Math.max(entry.dailyPages, 0), 0);
  const isFutureDate = date > today;
  const progressDeltaPreview =
    progressMode === "delta"
      ? Number.isFinite(Number(draftDelta)) && draftDelta.trim() !== ""
        ? Math.max(Number(draftDelta), 0)
        : 0
      : Number.isFinite(Number(draftPage))
        ? Math.max(Number(draftPage) - baselinePage, 0)
        : 0;
  const progressPagePreview =
    progressMode === "delta"
      ? baselinePage + progressDeltaPreview
      : Number.isFinite(Number(draftPage))
        ? Number(draftPage)
        : baselinePage;

  function handleNavigateLink(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
    options?: { replace?: boolean; scroll?: boolean },
  ) {
    if (!canHandleClientNavigation(event)) return;
    event.preventDefault();
    onNavigate(href, options);
  }

  function dayHref(nextDate: string) {
    return buildHref("day", {
      date: nextDate,
      bookId: initialBookId,
    });
  }

  async function submitNewPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddPlan(date, newPlanTitle, newPlanBookId || null);
    if (saved) {
      setNewPlanTitle("");
      setNewPlanBookId("");
    }
  }

  function startEditingPlan(plan: DailyPlan) {
    setEditingPlanId(plan.id);
    setEditingTitle(plan.title);
    setEditingBookId(plan.bookId ?? "");
  }

  async function submitPlanEdit(event: FormEvent<HTMLFormElement>, planId: string) {
    event.preventDefault();
    const saved = await onUpdatePlan(planId, editingTitle, editingBookId || null);
    if (saved) setEditingPlanId(null);
  }

  function openTrailComposer(defaults: TrailDefaults) {
    setTrailDefaults(defaults);
    setIsTrailComposerOpen(true);
  }

  function handleDeltaChange(value: string) {
    setDraftDelta(value);
    const nextDelta = Number(value);
    if (value.trim() !== "" && Number.isFinite(nextDelta)) {
      setDraftPage(String(baselinePage + Math.max(nextDelta, 0)));
    }
  }

  function handlePageChange(value: string) {
    setDraftPage(value);
    const nextPage = Number(value);
    if (value.trim() !== "" && Number.isFinite(nextPage)) {
      setDraftDelta(String(Math.max(nextPage - baselinePage, 0)));
    }
  }

  async function submitProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProgressError("");
    if (!progressBookId || isFutureDate) return;

    const rawValue = progressMode === "delta" ? draftDelta : draftPage;
    const numericValue = rawValue.trim() === "" ? 0 : Number(rawValue);
    if (!Number.isFinite(numericValue)) {
      setProgressError(progressMode === "delta" ? "请输入有效的新增页数。" : "请输入有效的当前页码。");
      return;
    }
    if (numericValue < 0) {
      setProgressError(progressMode === "delta" ? "新增页数不能小于 0。" : "当前页不能小于 0。");
      return;
    }

    const page = progressMode === "delta" ? baselinePage + numericValue : numericValue;
    const manualDailyPages = progressMode === "delta" ? numericValue : null;
    const saved = await onSaveProgress(progressBookId, date, page, manualDailyPages);
    if (saved) {
      setDraftPage(String(page));
      setDraftDelta(String(Math.max(progressMode === "delta" ? numericValue : page - baselinePage, 0)));
    }
  }

  function renderBookMeta(bookId: string | null) {
    const linkedBook = bookId ? booksById.get(bookId) ?? null : null;
    const linkedColor = linkedBook ? getBookColor(linkedBook) : null;
    if (!linkedBook || !linkedColor) return <span>通用</span>;
    return (
      <>
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: linkedColor.solid }} />
        <span className="truncate">{linkedBook.title}</span>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <header className="float-card rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-soft backdrop-blur sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
              <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
              {date === today ? "今天工作台" : "日期工作台"}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {formatShortDate(date)}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              先打勾，再记录页数；需要留下图片或备注时，给计划补一条学习足迹。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
              href={dayHref(addDays(date, -1))}
              onClick={(event) => handleNavigateLink(event, dayHref(addDays(date, -1)))}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              前一天
            </a>
            {date !== today ? (
              <a
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-blue-100"
                href={dayHref(today)}
                onClick={(event) => handleNavigateLink(event, dayHref(today))}
              >
                回到今天
              </a>
            ) : null}
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
              href={dayHref(addDays(date, 1))}
              onClick={(event) => handleNavigateLink(event, dayHref(addDays(date, 1)))}
            >
              后一天
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { label: "计划完成", value: `${completedPlanCount}/${totalPlanCount}`, tone: "emerald" },
            { label: "阅读新增", value: `${totalPages} 页`, tone: "blue" },
            { label: "学习足迹", value: `${dayRecords.length} 条`, tone: "violet" },
          ].map((item) => (
            <div
              className={`rounded-xl border px-4 py-3 ${
                item.tone === "emerald"
                  ? "border-emerald-100 bg-emerald-50/70 text-emerald-700"
                  : item.tone === "blue"
                    ? "border-blue-100 bg-blue-50/70 text-blue-700"
                    : "border-violet-100 bg-violet-50/70 text-violet-700"
              }`}
              key={item.label}
            >
              <div className="text-xs font-semibold">{item.label}</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{item.value}</div>
            </div>
          ))}
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <section id="habits" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                  <ListChecks className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  今天要做
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  习惯自动出现；一次性计划只属于当前日期。
                </p>
              </div>
              <a
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 transition hover:-translate-y-0.5 hover:bg-amber-100"
                href={buildHref("habits")}
                onClick={(event) => handleNavigateLink(event, buildHref("habits"))}
              >
                <Repeat2 className="h-4 w-4" aria-hidden="true" />
                管理习惯
              </a>
            </div>

            <form className="mt-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_180px_auto]" onSubmit={submitNewPlan}>
              <label className="sr-only" htmlFor="day-plan-title">
                计划内容
              </label>
              <input
                autoComplete="off"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
                id="day-plan-title"
                name="day-plan-title"
                onChange={(event) => setNewPlanTitle(event.target.value)}
                placeholder="添加当天计划，例如：整理数学错题…"
                value={newPlanTitle}
              />
              <label className="sr-only" htmlFor="day-plan-book">
                关联书籍
              </label>
              <select
                autoComplete="off"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
                id="day-plan-book"
                name="day-plan-book"
                onChange={(event) => setNewPlanBookId(event.target.value)}
                value={newPlanBookId}
              >
                <option value="">通用计划</option>
                {data.books.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.title}
                  </option>
                ))}
              </select>
              <button
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-700"
                type="submit"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                添加
              </button>
            </form>

            <div className="mt-4 grid gap-2 lg:grid-cols-2">
              {recurringDayPlans.map((plan) => {
                const log = getRecurringPlanLog(data.recurringPlanLogs, plan.id, date);
                const isDone = Boolean(log?.isDone);
                return (
                  <div
                    className={`group flex items-center gap-3 rounded-xl border px-3 py-3 transition hover:-translate-y-0.5 ${
                      isDone
                        ? "border-emerald-100 bg-emerald-50/80"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-soft"
                    }`}
                    key={`recurring-${plan.id}`}
                  >
                    <button
                      aria-label={isDone ? `取消完成每日习惯：${plan.title}` : `完成每日习惯：${plan.title}`}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        isDone
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                      }`}
                      onClick={() => onToggleRecurringPlan(plan.id, date)}
                      type="button"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm font-semibold ${isDone ? "text-slate-500 line-through" : "text-slate-950"}`}>
                        {plan.title}
                      </div>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                          <Repeat2 className="h-3 w-3" aria-hidden="true" />
                          每日
                        </span>
                        {renderBookMeta(plan.bookId)}
                      </div>
                    </div>
                    <button
                      aria-label={`为 ${plan.title} 记录学习足迹`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-blue-700"
                      onClick={() =>
                        openTrailComposer({
                          bookId: plan.bookId,
                          planRef: `habit:${plan.id}`,
                          title: plan.title,
                        })
                      }
                      type="button"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}

              {dayPlans.map((plan) => {
                const isEditing = editingPlanId === plan.id;
                if (isEditing) {
                  return (
                    <form
                      className="rounded-xl border border-slate-200 bg-white p-3"
                      key={plan.id}
                      onSubmit={(event) => submitPlanEdit(event, plan.id)}
                    >
                      <label className="sr-only" htmlFor={`edit-plan-title-${plan.id}`}>
                        修改计划内容
                      </label>
                      <input
                        autoComplete="off"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white"
                        id={`edit-plan-title-${plan.id}`}
                        name={`edit-plan-title-${plan.id}`}
                        onChange={(event) => setEditingTitle(event.target.value)}
                        value={editingTitle}
                      />
                      <label className="sr-only" htmlFor={`edit-plan-book-${plan.id}`}>
                        修改关联书籍
                      </label>
                      <select
                        autoComplete="off"
                        className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white"
                        id={`edit-plan-book-${plan.id}`}
                        name={`edit-plan-book-${plan.id}`}
                        onChange={(event) => setEditingBookId(event.target.value)}
                        value={editingBookId}
                      >
                        <option value="">通用计划</option>
                        {data.books.map((book) => (
                          <option key={book.id} value={book.id}>
                            {book.title}
                          </option>
                        ))}
                      </select>
                      <div className="mt-2 flex gap-2">
                        <button className="flex-1 rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white" type="submit">
                          保存
                        </button>
                        <button
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                          onClick={() => setEditingPlanId(null)}
                          type="button"
                        >
                          取消
                        </button>
                      </div>
                    </form>
                  );
                }
                return (
                  <div
                    className={`group flex items-center gap-3 rounded-xl border px-3 py-3 transition hover:-translate-y-0.5 ${
                      plan.isDone ? "border-emerald-100 bg-emerald-50/80" : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-soft"
                    }`}
                    key={plan.id}
                  >
                    <button
                      aria-label={plan.isDone ? `取消完成计划：${plan.title}` : `完成计划：${plan.title}`}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        plan.isDone
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                      }`}
                      onClick={() => onTogglePlan(plan.id)}
                      type="button"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm font-semibold ${plan.isDone ? "text-slate-500 line-through" : "text-slate-950"}`}>
                        {plan.title}
                      </div>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                        {renderBookMeta(plan.bookId)}
                      </div>
                    </div>
                    <button
                      aria-label={`为 ${plan.title} 记录学习足迹`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-blue-700"
                      onClick={() =>
                        openTrailComposer({
                          bookId: plan.bookId,
                          planRef: `daily:${plan.id}`,
                          title: plan.title,
                        })
                      }
                      type="button"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      aria-label={`编辑计划：${plan.title}`}
                      className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-950 sm:flex"
                      onClick={() => startEditingPlan(plan)}
                      type="button"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      aria-label={`删除计划：${plan.title}`}
                      className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 sm:flex"
                      onClick={() => onDeletePlan(plan.id)}
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            {totalPlanCount === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center text-sm text-slate-500">
                这天还没有计划。上方可以添加一次性计划，常规任务去“习惯管理”里设置。
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                  <BookOpen className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  阅读进度
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  默认填今日新增。漏记昨天时，直接填今天真实新增页数即可。
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
                <button
                  className={`rounded-md px-3 py-1.5 transition ${
                    progressMode === "delta" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                  onClick={() => setProgressMode("delta")}
                  type="button"
                >
                  填新增
                </button>
                <button
                  className={`rounded-md px-3 py-1.5 transition ${
                    progressMode === "page" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                  onClick={() => setProgressMode("page")}
                  type="button"
                >
                  填当前页
                </button>
              </div>
            </div>

            <form className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_150px_160px_auto]" onSubmit={submitProgress}>
              <label className="block text-sm font-medium text-slate-700">
                书籍/科目
                <select
                  autoComplete="off"
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  name="progress-book"
                  onChange={(event) => setProgressBookId(event.target.value)}
                  value={progressBookId}
                >
                  {data.books.length === 0 ? <option value="">先添加书籍</option> : null}
                  {data.books.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title}
                    </option>
                  ))}
                </select>
              </label>

              {progressMode === "delta" ? (
                <label className="block text-sm font-medium text-slate-700">
                  今日新增
                  <input
                    autoComplete="off"
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
                    disabled={isFutureDate}
                    inputMode="numeric"
                    min={0}
                    name="progress-delta"
                    onChange={(event) => handleDeltaChange(event.target.value)}
                    placeholder="例如：4"
                    type="number"
                    value={draftDelta}
                  />
                </label>
              ) : (
                <label className="block text-sm font-medium text-slate-700">
                  当前页
                  <input
                    autoComplete="off"
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
                    disabled={isFutureDate}
                    inputMode="numeric"
                    max={progressBook?.totalPages}
                    min={0}
                    name="progress-page"
                    onChange={(event) => handlePageChange(event.target.value)}
                    placeholder="例如：16"
                    type="number"
                    value={draftPage}
                  />
                </label>
              )}

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <div className="text-xs font-medium text-slate-500">将保存为</div>
                <div className="mt-1 font-bold tabular-nums text-slate-950">
                  到 {Math.max(progressPagePreview, 0)} 页
                </div>
              </div>

              <button
                className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 lg:mt-[1.65rem]"
                disabled={!progressBookId || isFutureDate}
                type="submit"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                保存进度
              </button>
            </form>
            <div className="mt-3 rounded-lg bg-blue-50/60 px-3 py-2 text-xs leading-5 text-slate-600">
              上次基准：<span className="font-semibold tabular-nums text-slate-900">{baselinePage}</span> 页。
              {progressMode === "delta"
                ? ` 填新增 ${progressDeltaPreview} 页，会保存到第 ${Math.max(progressPagePreview, 0)} 页。`
                : ` 当前页模式会按 ${Math.max(progressPagePreview, 0)} - ${baselinePage} 自动计算今日新增。`}
              {isFutureDate ? " 未来日期只安排计划，不录入阅读页码。" : ""}
            </div>
            {progressError ? (
              <div aria-live="polite" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {progressError}
              </div>
            ) : null}
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
              <h2 className="text-sm font-bold text-slate-950">当天阅读记录</h2>
              <div className="mt-3 space-y-2">
                {dayEntries.length > 0 ? (
                  dayEntries.map((entry) => {
                    const book = booksById.get(entry.bookId);
                    if (!book) return null;
                    const color = getBookColor(book);
                    const href = buildBookHref(book.id);
                    return (
                      <a
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
                        href={href}
                        key={entry.id}
                        onClick={(event) => handleNavigateLink(event, href)}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color.solid }} />
                          <span className="truncate font-semibold text-slate-900">{book.title}</span>
                        </span>
                        <span className="shrink-0 text-sm text-slate-500">
                          {formatEntrySummary(entry.dailyPages, entry.page, entry.dailyPagesMode === "manual")}
                        </span>
                      </a>
                    );
                  })
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
                    这天还没有阅读记录。
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
              <h2 className="text-sm font-bold text-slate-950">预计完成</h2>
              <div className="mt-3 space-y-2">
                {completionStats.length > 0 ? (
                  completionStats.map((item) => {
                    const color = getBookColor(item.book);
                    const href = buildBookHref(item.book.id);
                    return (
                      <a
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition hover:-translate-y-0.5"
                        href={href}
                        key={item.book.id}
                        onClick={(event) => handleNavigateLink(event, href)}
                        style={{
                          backgroundColor: color.soft,
                          borderColor: color.border,
                          color: color.text,
                        }}
                      >
                        <span className="truncate font-semibold">{item.book.title}</span>
                        <span className="shrink-0 text-sm">
                          {item.completionKind === "actual" ? "已完成" : "预计完成"}
                        </span>
                      </a>
                    );
                  })
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
                    这天没有预计完成项。
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-28">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                  <NotebookPen className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  学习足迹
                </h2>
                <p className="mt-1 text-sm text-slate-500">截图、照片和备注都放这里。</p>
              </div>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
                onClick={() =>
                  openTrailComposer({
                    bookId: (initialBookId ?? progressBookId) || null,
                    planRef: "",
                    title: "",
                  })
                }
                type="button"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                添加
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {dayRecords.slice(0, 4).map((record) => {
                const firstAsset = record.assetIds
                  .map((assetId) => assetsById.get(assetId))
                  .find(Boolean);
                const href = buildHref("trail", { date });
                return (
                  <a
                    className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                    href={href}
                    key={record.id}
                    onClick={(event) => handleNavigateLink(event, href)}
                  >
                    {firstAsset ? (
                      <img
                        alt={firstAsset.originalName}
                        className="h-12 w-12 shrink-0 rounded-md object-cover"
                        height={48}
                        loading="lazy"
                        src={assetUrl(firstAsset.id, "thumb")}
                        width={48}
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-white text-slate-400">
                        <Images className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {record.title}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {record.note || `${record.assetIds.length} 张图片`}
                      </span>
                    </span>
                  </a>
                );
              })}
              {dayRecords.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
                  <Camera className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
                  <p className="mt-2 text-sm text-slate-500">
                    还没有足迹。可以粘贴截图或写一段备注。
                  </p>
                </div>
              ) : null}
            </div>

            <a
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
              href={buildHref("trail", { date })}
              onClick={(event) => handleNavigateLink(event, buildHref("trail", { date }))}
            >
              去足迹页
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        </aside>
      </div>

      {isTrailComposerOpen ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
        >
          <section className="animate-modal max-h-[92vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-4 shadow-panel sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                  <Camera className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  添加学习足迹
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  关联计划后，保存足迹会自动把该计划打勾。
                </p>
              </div>
              <button
                aria-label="关闭学习足迹弹窗"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"
                onClick={() => setIsTrailComposerOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <RecordComposer
              compact
              data={data}
              date={date}
              initialBookId={trailDefaults.bookId}
              initialPlanRef={trailDefaults.planRef}
              initialTitle={trailDefaults.title}
              onAddStudyRecord={onAddStudyRecord}
              onSaved={() => setIsTrailComposerOpen(false)}
              submitLabel="保存足迹"
              titleSuggestions={titleSuggestions}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
});
