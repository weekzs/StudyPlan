import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Library,
  ListChecks,
  Plus,
  Save,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { AppData, Book, BookStats, ExamCountdown, ProgressEntry } from "./types";
import {
  addDays,
  daysUntil,
  formatMonthTitle,
  formatShortDate,
  getMonthGrid,
  monthString,
  shiftMonth,
  todayString,
} from "./lib/date";
import {
  addBook,
  deleteBook,
  deleteProgressEntry,
  getBookColor,
  getBookEntries,
  getBookStats,
  updateBook,
  upsertProgressEntry,
} from "./lib/progress";
import { loadData, saveData } from "./lib/storage";

type NoticeType = "success" | "error";

type Notice = {
  type: NoticeType;
  message: string;
} | null;

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function getExamCountdownState(today: string, targetDate: string) {
  const remainingDays = daysUntil(today, targetDate);

  if (remainingDays > 0) {
    return {
      remainingDays,
      label: `${remainingDays} 天`,
      hint: `距离 ${formatShortDate(targetDate)}`,
      tone: "active" as const,
    };
  }

  if (remainingDays === 0) {
    return {
      remainingDays,
      label: "今天",
      hint: "今天考试",
      tone: "today" as const,
    };
  }

  return {
    remainingDays,
    label: "已过期",
    hint: "请更新考试日期",
    tone: "expired" as const,
  };
}

export default function App() {
  const today = todayString();
  const [data, setData] = useState<AppData>(() => loadData());
  const [visibleMonth, setVisibleMonth] = useState(() => monthString(today));
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [isExamSettingsOpen, setIsExamSettingsOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    saveData(data);
  }, [data]);

  useEffect(() => {
    if (selectedBookId && !data.books.some((book) => book.id === selectedBookId)) {
      setSelectedBookId(null);
    }
    if (editingBookId && !data.books.some((book) => book.id === editingBookId)) {
      setEditingBookId(null);
    }
  }, [data.books, editingBookId, selectedBookId]);

  const bookStats = useMemo(
    () => data.books.map((book) => getBookStats(book, data.entries, today)),
    [data.books, data.entries, today],
  );
  const selectedBook = data.books.find((book) => book.id === selectedBookId) ?? null;
  const editingBook = data.books.find((book) => book.id === editingBookId) ?? null;
  const selectedStats = selectedBook
    ? getBookStats(selectedBook, data.entries, today)
    : null;

  function showNotice(type: NoticeType, message: string) {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 3200);
  }

  function openBookDetail(bookId: string) {
    setSelectedDate(null);
    setSelectedBookId(bookId);
  }

  function openBookEditor(bookId: string) {
    setSelectedDate(null);
    setEditingBookId(bookId);
  }

  function closeBookEditor() {
    setEditingBookId(null);
  }

  function handleAddBook(title: string, totalPages: number): boolean {
    const result = addBook(data, title, totalPages);

    if (!result.ok) {
      showNotice("error", result.message);
      return false;
    }

    const newBook = result.data.books.at(-1);
    setData(result.data);
    setSelectedBookId(newBook?.id ?? null);
    setSelectedDate(null);
    showNotice("success", "已添加新的学习项目。");
    return true;
  }

  function handleUpdateBook(bookId: string, title: string, totalPages: number): boolean {
    const result = updateBook(data, bookId, title, totalPages);

    if (!result.ok) {
      showNotice("error", result.message);
      return false;
    }

    setData(result.data);
    setEditingBookId(null);
    showNotice("success", "书籍信息已更新。");
    return true;
  }

  function handleDeleteBook(bookId: string) {
    const book = data.books.find((item) => item.id === bookId);
    if (!book || !window.confirm(`删除「${book.title}」及其所有进度记录？`)) {
      return;
    }

    setData(deleteBook(data, bookId));
    setSelectedBookId(null);
    setSelectedDate(null);
    setEditingBookId(null);
    showNotice("success", "已删除学习项目。");
  }

  function handleUpdateExamCountdown(title: string, targetDate: string): boolean {
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      showNotice("error", "请输入考试名称。");
      return false;
    }

    if (!targetDate) {
      showNotice("error", "请选择考试日期。");
      return false;
    }

    setData({
      ...data,
      examCountdown: {
        title: trimmedTitle,
        targetDate,
        updatedAt: new Date().toISOString(),
      },
    });
    setIsExamSettingsOpen(false);
    showNotice("success", "考研倒计时已更新。");
    return true;
  }

  function handleSaveProgress(bookId: string, date: string, page: number): boolean {
    const result = upsertProgressEntry(data, bookId, date, page);

    if (!result.ok) {
      showNotice("error", result.message);
      return false;
    }

    setData(result.data);
    setVisibleMonth(monthString(date));
    showNotice("success", "进度已保存，预测日期已刷新。");
    return true;
  }

  function handleDeleteProgress(entryId: string) {
    setData(deleteProgressEntry(data, entryId));
    showNotice("success", "记录已删除。");
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/88 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <button
            className="flex items-center gap-3 text-left"
            onClick={() => setSelectedBookId(null)}
            type="button"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-soft">
              <BookOpen className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-lg font-semibold text-slate-950">读书进度计划</span>
              <span className="block text-sm text-slate-500">按今天真实速度预测完成时间</span>
            </span>
          </button>

          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:flex">
            <CalendarDays className="h-4 w-4 text-blue-600" />
            今天是 {formatShortDate(today)}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {selectedBook && selectedStats ? (
          <BookDetailView
            book={selectedBook}
            data={data}
            stats={selectedStats}
            today={today}
            visibleMonth={visibleMonth}
            selectedDate={selectedDate}
            onBack={() => setSelectedBookId(null)}
            onMonthChange={setVisibleMonth}
            onDateSelect={setSelectedDate}
            onEditBook={openBookEditor}
            onSaveProgress={handleSaveProgress}
            onUpdateBook={handleUpdateBook}
            onDeleteBook={handleDeleteBook}
            onDeleteProgress={handleDeleteProgress}
          />
        ) : (
          <DashboardView
            data={data}
            stats={bookStats}
            today={today}
            visibleMonth={visibleMonth}
            selectedDate={selectedDate}
            examCountdown={data.examCountdown}
            onAddBook={handleAddBook}
            onSelectBook={openBookDetail}
            onEditBook={openBookEditor}
            onOpenExamSettings={() => {
              setSelectedDate(null);
              setIsExamSettingsOpen(true);
            }}
            onMonthChange={setVisibleMonth}
            onDateSelect={setSelectedDate}
          />
        )}
      </main>

      {selectedDate ? (
        <DateDrawer
          date={selectedDate}
          books={selectedBook ? [selectedBook] : data.books}
          entries={data.entries}
          today={today}
          onClose={() => setSelectedDate(null)}
          onOpenBook={(bookId) => {
            setSelectedDate(null);
            setSelectedBookId(bookId);
          }}
        />
      ) : null}

      {editingBook ? (
        <BookEditModal
          book={editingBook}
          entries={data.entries}
          onClose={closeBookEditor}
          onSave={handleUpdateBook}
        />
      ) : null}

      {isExamSettingsOpen ? (
        <ExamSettingsModal
          countdown={data.examCountdown}
          onClose={() => setIsExamSettingsOpen(false)}
          onSave={handleUpdateExamCountdown}
        />
      ) : null}

      {notice ? (
        <div
          className={`fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-sm shadow-panel ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.message}
        </div>
      ) : null}
    </div>
  );
}

function DashboardView({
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
}: {
  data: AppData;
  stats: BookStats[];
  today: string;
  visibleMonth: string;
  selectedDate: string | null;
  examCountdown: ExamCountdown;
  onAddBook: (title: string, totalPages: number) => boolean;
  onSelectBook: (bookId: string) => void;
  onEditBook: (bookId: string) => void;
  onOpenExamSettings: () => void;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
}) {
  const completedCount = stats.filter((item) => item.isComplete).length;
  const todayPages = stats.reduce((sum, item) => sum + Math.max(item.todayPages, 0), 0);
  const projectedThisWeek = stats.filter((item) => {
    if (!item.completionDate || item.completionKind !== "projected") {
      return false;
    }
    return item.completionDate <= addDays(today, 7);
  }).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <section className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <ExamCountdownCard
            countdown={examCountdown}
            today={today}
            onOpenSettings={onOpenExamSettings}
          />
          <StatCard
            icon={<Library className="h-5 w-5" />}
            label="学习项目"
            value={`${data.books.length}`}
            hint="书籍与科目"
          />
          <StatCard
            icon={<CheckCircle2 className="h-5 w-5" />}
            label="已完成"
            value={`${completedCount}`}
            hint="到达总页数"
          />
          <StatCard
            icon={<ListChecks className="h-5 w-5" />}
            label="今日新增"
            value={`${todayPages}`}
            hint="所有项目合计页"
          />
          <StatCard
            icon={<Clock3 className="h-5 w-5" />}
            label="7 天内预计完成"
            value={`${projectedThisWeek}`}
            hint="按今天速度"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
          <AddBookPanel onAddBook={onAddBook} />
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold text-slate-950">书架总览</h1>
                <p className="mt-1 text-sm text-slate-500">点击项目进入详情，记录今天读到第几页。</p>
              </div>
            </div>

            {stats.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {stats.map((item) => (
                  <BookCard
                    key={item.book.id}
                    stats={item}
                    onEdit={onEditBook}
                    onOpen={onSelectBook}
                  />
                ))}
              </div>
            ) : (
              <EmptyState />
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4">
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
      </section>
    </div>
  );
}

function BookDetailView({
  book,
  data,
  stats,
  today,
  visibleMonth,
  selectedDate,
  onBack,
  onMonthChange,
  onDateSelect,
  onEditBook,
  onSaveProgress,
  onUpdateBook,
  onDeleteBook,
  onDeleteProgress,
}: {
  book: Book;
  data: AppData;
  stats: BookStats;
  today: string;
  visibleMonth: string;
  selectedDate: string | null;
  onBack: () => void;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
  onEditBook: (bookId: string) => void;
  onSaveProgress: (bookId: string, date: string, page: number) => boolean;
  onUpdateBook: (bookId: string, title: string, totalPages: number) => boolean;
  onDeleteBook: (bookId: string) => void;
  onDeleteProgress: (entryId: string) => void;
}) {
  const color = getBookColor(book);
  const entries = getBookEntries(data.entries, book.id).slice().reverse();
  const [draftDate, setDraftDate] = useState(today);
  const [draftPage, setDraftPage] = useState(String(stats.latestEntry?.page ?? 0));

  useEffect(() => {
    setDraftDate(today);
    setDraftPage(String(stats.latestEntry?.page ?? 0));
  }, [book.id, book.title, book.totalPages, stats.latestEntry?.page, today]);

  function submitProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = onSaveProgress(book.id, draftDate, Number(draftPage));
    if (saved) {
      setDraftPage(String(Number(draftPage)));
    }
  }

  function useEntryForEdit(entry: ProgressEntry) {
    setDraftDate(entry.date);
    setDraftPage(String(entry.page));
  }

  return (
    <div className="space-y-6">
      <button
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-soft transition hover:-translate-y-0.5 hover:border-slate-300"
        onClick={onBack}
        type="button"
      >
        <ArrowLeft className="h-4 w-4" />
        返回书架
      </button>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-panel">
        <div
          className="border-b border-slate-200 px-5 py-5"
          style={{ background: `linear-gradient(90deg, ${color.soft}, #ffffff)` }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium" style={{ color: color.text }}>
                <Sparkles className="h-4 w-4" />
                {color.name}项目
              </div>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950">{book.title}</h1>
              <p className="mt-2 text-sm text-slate-600">
                当前 {stats.currentPage} / {book.totalPages} 页，完成 {stats.progressPercent}%
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300"
                onClick={() => onEditBook(book.id)}
                type="button"
              >
                <Edit3 className="h-4 w-4" />
                编辑
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 transition hover:border-rose-300"
                onClick={() => onDeleteBook(book.id)}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
                删除
              </button>
            </div>
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/80">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${stats.progressPercent}%`, backgroundColor: color.solid }}
            />
          </div>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="剩余页数" value={`${stats.remainingPages}`} hint="离完成还差" />
          <StatCard label="今日新增" value={`${Math.max(stats.todayPages, 0)}`} hint="按最近记录计算" />
          <StatCard
            label="预计还需"
            value={stats.projectedDays !== null ? `${stats.projectedDays} 天` : "待记录"}
            hint={stats.isComplete ? "已完成" : "今天需要有效速度"}
          />
          <StatCard
            label="完成日期"
            value={stats.completionDate ? formatShortDate(stats.completionDate) : "暂无"}
            hint={stats.completionKind === "actual" ? "实际完成" : "动态预测"}
          />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="space-y-5">
          <form
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft"
            onSubmit={submitProgress}
          >
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Save className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-semibold text-slate-950">记录进度</h2>
                <p className="text-sm text-slate-500">输入当天最后读到的页码</p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                日期
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  max={today}
                  onChange={(event) => setDraftDate(event.target.value)}
                  type="date"
                  value={draftDate}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                当前读到第几页
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
                  min={0}
                  max={book.totalPages}
                  onChange={(event) => setDraftPage(event.target.value)}
                  type="number"
                  value={draftPage}
                />
              </label>
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
                type="submit"
              >
                <Save className="h-4 w-4" />
                保存并刷新预测
              </button>
            </div>
          </form>

          <RecentEntries
            entries={entries}
            onEdit={useEntryForEdit}
            onDelete={onDeleteProgress}
          />
        </section>

        <CalendarPanel
          title="单书进度日历"
          subtitle="同时显示每日新增与该书完成日期"
          books={[book]}
          entries={data.entries}
          today={today}
          month={visibleMonth}
          selectedDate={selectedDate}
          onMonthChange={onMonthChange}
          onDateSelect={onDateSelect}
        />
      </div>
    </div>
  );
}

function ExamCountdownCard({
  countdown,
  today,
  onOpenSettings,
}: {
  countdown: ExamCountdown;
  today: string;
  onOpenSettings: () => void;
}) {
  const state = getExamCountdownState(today, countdown.targetDate);
  const isExpired = state.tone === "expired";

  return (
    <div
      className={`rounded-lg border p-4 shadow-soft sm:col-span-2 xl:col-span-1 ${
        isExpired
          ? "border-amber-200 bg-amber-50"
          : "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <Clock3 className={`h-4 w-4 ${isExpired ? "text-amber-700" : "text-emerald-700"}`} />
            考研倒计时
          </div>
          <div className="mt-2 text-3xl font-semibold text-slate-950">{state.label}</div>
          <div className="mt-1 text-xs text-slate-500">{state.hint}</div>
        </div>
        <button
          aria-label="设置考研倒计时"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white text-slate-600 shadow-soft transition hover:-translate-y-0.5 hover:text-slate-950"
          onClick={onOpenSettings}
          type="button"
        >
          <Settings2 className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4 rounded-md bg-white/80 px-3 py-2">
        <div className="truncate text-sm font-semibold text-slate-900">{countdown.title}</div>
        <div className="mt-0.5 text-xs text-slate-500">
          目标日期 {formatShortDate(countdown.targetDate)}，可随时修改
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
        <span>{label}</span>
        {icon ? <span className="text-slate-400">{icon}</span> : null}
      </div>
      <div className="mt-2 text-2xl font-semibold text-slate-950">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
}

function AddBookPanel({ onAddBook }: { onAddBook: (title: string, totalPages: number) => boolean }) {
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = onAddBook(title, Number(totalPages));
    if (saved) {
      setTitle("");
      setTotalPages("");
    }
  }

  return (
    <form className="rounded-lg border border-slate-200 bg-white p-5 shadow-panel" onSubmit={submit}>
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Plus className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-semibold text-slate-950">添加书籍/科目</h2>
          <p className="text-sm text-slate-500">第一条记录会从 0 页开始计算。</p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          书名/科目名
          <input
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：高数、英语阅读"
            value={title}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          总页数
          <input
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            min={1}
            onChange={(event) => setTotalPages(event.target.value)}
            placeholder="例如：300"
            type="number"
            value={totalPages}
          />
        </label>
        <button
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-800"
          type="submit"
        >
          <Plus className="h-4 w-4" />
          添加到书架
        </button>
      </div>
    </form>
  );
}

function BookCard({
  stats,
  onEdit,
  onOpen,
}: {
  stats: BookStats;
  onEdit: (bookId: string) => void;
  onOpen: (bookId: string) => void;
}) {
  const color = getBookColor(stats.book);
  const completionText = stats.completionDate
    ? `${stats.completionKind === "actual" ? "完成于" : "预计"} ${formatShortDate(stats.completionDate)}`
    : "今天还没有有效速度";

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft transition hover:-translate-y-1 hover:shadow-panel">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: color.solid }}
            />
            <h2 className="truncate text-lg font-semibold text-slate-950">{stats.book.title}</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {stats.currentPage} / {stats.book.totalPages} 页
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className="rounded-md border px-2 py-1 text-xs font-semibold"
            style={{ backgroundColor: color.soft, borderColor: color.border, color: color.text }}
          >
            {stats.progressPercent}%
          </span>
          <button
            aria-label={`编辑 ${stats.book.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
            onClick={() => onEdit(stats.book.id)}
            type="button"
          >
            <Edit3 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${stats.progressPercent}%`, backgroundColor: color.solid }}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
        <MiniMetric label="今日" value={`${Math.max(stats.todayPages, 0)} 页`} />
        <MiniMetric label="剩余" value={`${stats.remainingPages} 页`} />
        <MiniMetric label="还需" value={stats.projectedDays !== null ? `${stats.projectedDays} 天` : "暂无"} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="text-sm text-slate-600">{completionText}</div>
        <button
          className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          onClick={() => onOpen(stats.book.id)}
          type="button"
        >
          记录
        </button>
      </div>
    </article>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-50 px-2 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center shadow-soft">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
        <BookOpen className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-950">先添加一本书或一个科目</h2>
      <p className="mt-2 text-sm text-slate-500">添加后，每天输入读到第几页，日历会自动标出预计完成日。</p>
    </div>
  );
}

function CalendarPanel({
  title,
  subtitle,
  books,
  entries,
  today,
  month,
  selectedDate,
  onMonthChange,
  onDateSelect,
}: {
  title: string;
  subtitle: string;
  books: Book[];
  entries: ProgressEntry[];
  today: string;
  month: string;
  selectedDate: string | null;
  onMonthChange: (month: string) => void;
  onDateSelect: (date: string) => void;
}) {
  const days = useMemo(() => getMonthGrid(month), [month]);
  const stats = useMemo(
    () => books.map((book) => getBookStats(book, entries, today)),
    [books, entries, today],
  );
  const bookIds = useMemo(() => new Set(books.map((book) => book.id)), [books]);
  const booksById = useMemo(() => new Map(books.map((book) => [book.id, book])), [books]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-panel">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            aria-label="上个月"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50"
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
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            type="button"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-2">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const dayRecords = entries.filter(
            (entry) => entry.date === day.date && bookIds.has(entry.bookId),
          );
          const completionStats = stats.filter((item) => item.completionDate === day.date);
          const visibleCompletions = completionStats.slice(0, 2);
          const extraCount = Math.max(completionStats.length - visibleCompletions.length, 0);
          const totalRead = dayRecords.reduce((sum, entry) => sum + Math.max(entry.dailyPages, 0), 0);
          const isToday = day.date === today;
          const isSelected = day.date === selectedDate;

          return (
            <button
              className={`min-h-28 rounded-lg border p-2 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-soft ${
                isSelected
                  ? "border-blue-400 bg-blue-50"
                  : isToday
                    ? "border-emerald-300 bg-emerald-50/80"
                    : day.inMonth
                      ? "border-slate-200 bg-white"
                      : "border-slate-100 bg-slate-50/70 text-slate-400"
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
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    +{totalRead}
                  </span>
                ) : null}
              </div>

              <div className="mt-2 space-y-1">
                {visibleCompletions.map((item) => {
                  const color = getBookColor(item.book);
                  return (
                    <div
                      className="truncate rounded-md border px-1.5 py-1 text-[11px] font-semibold"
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
                  <div className="rounded-md bg-slate-100 px-1.5 py-1 text-[11px] font-semibold text-slate-600">
                    +{extraCount}
                  </div>
                ) : null}
                {dayRecords.slice(0, completionStats.length > 0 ? 1 : 2).map((entry) => {
                  const book = booksById.get(entry.bookId);
                  if (!book || entry.dailyPages <= 0) {
                    return null;
                  }
                  const color = getBookColor(book);
                  return (
                    <div
                      className="truncate text-[11px] text-slate-500"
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
}

function DateDrawer({
  date,
  books,
  entries,
  today,
  onClose,
  onOpenBook,
}: {
  date: string;
  books: Book[];
  entries: ProgressEntry[];
  today: string;
  onClose: () => void;
  onOpenBook: (bookId: string) => void;
}) {
  const bookIds = new Set(books.map((book) => book.id));
  const booksById = new Map(books.map((book) => [book.id, book]));
  const dayEntries = entries.filter((entry) => entry.date === date && bookIds.has(entry.bookId));
  const completionStats = books
    .map((book) => getBookStats(book, entries, today))
    .filter((item) => item.completionDate === date);

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-slate-200 bg-white p-5 shadow-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">{formatShortDate(date)}</h2>
          <p className="mt-1 text-sm text-slate-500">阅读记录与预计完成项</p>
        </div>
        <button
          aria-label="关闭"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 space-y-6">
        <section>
          <h3 className="text-sm font-semibold text-slate-950">预计完成</h3>
          <div className="mt-3 space-y-2">
            {completionStats.length > 0 ? (
              completionStats.map((item) => {
                const color = getBookColor(item.book);
                return (
                  <button
                    className="flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition hover:-translate-y-0.5"
                    key={item.book.id}
                    onClick={() => onOpenBook(item.book.id)}
                    style={{
                      backgroundColor: color.soft,
                      borderColor: color.border,
                      color: color.text,
                    }}
                    type="button"
                  >
                    <span className="font-semibold">{item.book.title}</span>
                    <span className="text-sm">
                      {item.completionKind === "actual" ? "已完成" : "预计完成"}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">这天没有预计完成项。</p>
            )}
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-950">当天记录</h3>
          <div className="mt-3 space-y-2">
            {dayEntries.length > 0 ? (
              dayEntries.map((entry) => {
                const book = booksById.get(entry.bookId);
                if (!book) {
                  return null;
                }
                const color = getBookColor(book);
                return (
                  <button
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3 text-left transition hover:border-slate-300"
                    key={entry.id}
                    onClick={() => onOpenBook(book.id)}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color.solid }}
                      />
                      <span className="truncate font-medium text-slate-900">{book.title}</span>
                    </span>
                    <span className="shrink-0 text-sm text-slate-500">
                      +{Math.max(entry.dailyPages, 0)} 页，到 {entry.page}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">这天还没有阅读记录。</p>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}

function BookEditModal({
  book,
  entries,
  onClose,
  onSave,
}: {
  book: Book;
  entries: ProgressEntry[];
  onClose: () => void;
  onSave: (bookId: string, title: string, totalPages: number) => boolean;
}) {
  const [titleDraft, setTitleDraft] = useState(book.title);
  const [totalPagesDraft, setTotalPagesDraft] = useState(String(book.totalPages));
  const [error, setError] = useState("");
  const currentPage = getBookStats(book, entries).currentPage;

  useEffect(() => {
    setTitleDraft(book.title);
    setTotalPagesDraft(String(book.totalPages));
    setError("");
  }, [book.id, book.title, book.totalPages]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const totalPages = Number(totalPagesDraft);

    if (!titleDraft.trim()) {
      setError("请输入书名或科目名。");
      return;
    }

    if (!Number.isFinite(totalPages) || totalPages <= 0) {
      setError("总页数必须大于 0。");
      return;
    }

    if (totalPages < currentPage) {
      setError(`总页数不能小于当前已读页 ${currentPage}。`);
      return;
    }

    const saved = onSave(book.id, titleDraft, totalPages);
    if (!saved) {
      setError("保存失败，请检查输入。");
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/35 px-4 py-6 backdrop-blur-sm">
      <form
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-panel"
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">编辑书籍/科目</h2>
            <p className="mt-1 text-sm text-slate-500">修改后会同步更新书架、详情页和日历标签。</p>
          </div>
          <button
            aria-label="关闭编辑弹窗"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            书名/科目名
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              onChange={(event) => setTitleDraft(event.target.value)}
              value={titleDraft}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            总页数
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              min={1}
              onChange={(event) => setTotalPagesDraft(event.target.value)}
              type="number"
              value={totalPagesDraft}
            />
          </label>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
            当前已读 {currentPage} 页，总页数不能低于这个数。
          </div>
          {error ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            type="submit"
          >
            <Save className="h-4 w-4" />
            保存修改
          </button>
          <button
            className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
}

function ExamSettingsModal({
  countdown,
  onClose,
  onSave,
}: {
  countdown: ExamCountdown;
  onClose: () => void;
  onSave: (title: string, targetDate: string) => boolean;
}) {
  const [titleDraft, setTitleDraft] = useState(countdown.title);
  const [targetDateDraft, setTargetDateDraft] = useState(countdown.targetDate);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!titleDraft.trim()) {
      setError("请输入考试名称。");
      return;
    }

    if (!targetDateDraft) {
      setError("请选择考试日期。");
      return;
    }

    const saved = onSave(titleDraft, targetDateDraft);
    if (!saved) {
      setError("保存失败，请检查输入。");
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/35 px-4 py-6 backdrop-blur-sm">
      <form
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-panel"
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">设置考研倒计时</h2>
            <p className="mt-1 text-sm text-slate-500">默认日期可改成你的实际考试日期。</p>
          </div>
          <button
            aria-label="关闭考研倒计时设置"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            考试名称
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
              onChange={(event) => setTitleDraft(event.target.value)}
              value={titleDraft}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            目标日期
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
              onChange={(event) => setTargetDateDraft(event.target.value)}
              type="date"
              value={targetDateDraft}
            />
          </label>
          <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            当前默认日期是 2026-12-19。官方日期变动时，可以在这里手动更新。
          </div>
          {error ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            type="submit"
          >
            <Save className="h-4 w-4" />
            保存倒计时
          </button>
          <button
            className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
}

function RecentEntries({
  entries,
  onEdit,
  onDelete,
}: {
  entries: ProgressEntry[];
  onEdit: (entry: ProgressEntry) => void;
  onDelete: (entryId: string) => void;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
      <h2 className="font-semibold text-slate-950">最近记录</h2>
      <div className="mt-4 space-y-2">
        {entries.length > 0 ? (
          entries.slice(0, 8).map((entry) => (
            <div
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              key={entry.id}
            >
              <div>
                <div className="text-sm font-medium text-slate-900">{formatShortDate(entry.date)}</div>
                <div className="text-xs text-slate-500">
                  +{Math.max(entry.dailyPages, 0)} 页，到 {entry.page} 页
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  aria-label="修正记录"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-slate-900"
                  onClick={() => onEdit(entry)}
                  type="button"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  aria-label="删除记录"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-rose-500 transition hover:bg-white hover:text-rose-700"
                  onClick={() => onDelete(entry.id)}
                  type="button"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">还没有记录。保存一次页码后会出现在这里。</p>
        )}
      </div>
    </section>
  );
}
