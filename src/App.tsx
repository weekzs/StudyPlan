import { BookOpen, CalendarDays, Save } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { daysUntil, formatShortDate } from "./lib/date";
import { useAppData } from "./hooks/useAppData";
import { useDeferredUnmount } from "./hooks/useDeferredUnmount";
import { HomeView } from "./components/HomeView";
import { ShelfView } from "./components/ShelfView";
import { TimelineView } from "./components/TimelineView";
import { CalendarView } from "./components/CalendarView";
import { NotesView } from "./components/NotesView";
import { HabitsView } from "./components/HabitsView";
import { BookDetailView } from "./components/BookDetailView";
import { DateDrawer } from "./components/DateDrawer";
import { BookEditModal } from "./components/BookEditModal";
import { ExamSettingsModal } from "./components/ExamSettingsModal";
import { BackToTop } from "./components/BackToTop";
import { SectionNav, type ViewId } from "./components/SectionNav";

function StorageState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <section className="mx-auto mt-10 max-w-xl rounded-lg border border-slate-200 bg-white p-6 text-center shadow-panel">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
        <Save className="h-5 w-5" />
      </div>
      <h1 className="mt-4 text-xl font-semibold text-slate-950">
        {error ? "数据服务不可用" : "正在连接数据服务"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        {error
          ? "正式部署模式下，数据只写入 Docker 数据卷。请确认 Docker 服务正在运行，然后重试。"
          : "正在从 /api/data 读取书籍、进度、计划和倒计时数据。"}
      </p>
      {error ? (
        <div className="mt-4 rounded-md border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      <button
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        onClick={onRetry}
        type="button"
      >
        <Save className="h-4 w-4" />
        重新连接
      </button>
    </section>
  );
}

const VIEW_STORAGE_KEY = "studyplan.view";
const VALID_VIEWS: ViewId[] = ["home", "shelf", "timeline", "calendar", "notes", "habits"];

export default function App() {
  const {
    today,
    data,
    isDataLoaded,
    storageError,
    isSaving,
    visibleMonth,
    selectedDate,
    isExamSettingsOpen,
    notice,
    bookStats,
    selectedBook,
    editingBook,
    selectedStats,
    setVisibleMonth,
    setSelectedDate,
    setIsExamSettingsOpen,
    loadRemoteData,
    openBookDetail,
    openBookEditor,
    closeBookEditor,
    handleAddBook,
    handleUpdateBook,
    handleDeleteBook,
    handleUpdateExamCountdown,
    handleSaveProgress,
    handleDeleteProgress,
    handleStartNewRound,
    handleAddDailyPlan,
    handleUpdateDailyPlan,
    handleToggleDailyPlan,
    handleDeleteDailyPlan,
    handleAddRecurringPlan,
    handleUpdateRecurringPlan,
    handleToggleRecurringPlanActive,
    handleToggleRecurringPlanForDate,
    handleDeleteRecurringPlan,
    handleAddStudyNote,
    handleUpdateStudyNote,
    handleToggleStudyNoteDone,
    handleArchiveStudyNote,
    handleUnarchiveStudyNote,
    handleDeleteStudyNote,
  } = useAppData();

  const reminderCount = useMemo(() => {
    return data.notes.filter(
      (n) =>
        !n.isDone && !n.isArchived && n.dueDate && daysUntil(today, n.dueDate) <= 3,
    ).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.notes, today]);

  const habitCount = useMemo(
    () => data.recurringPlans.filter((p) => p.isActive).length,
    [data.recurringPlans],
  );

  // 已存在的分类列表（去重 + 排序），传给添加 / 编辑面板做自动补全
  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const b of data.books) {
      if (b.category && b.category.trim()) set.add(b.category.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "zh"));
  }, [data.books]);

  // 主视图：home / shelf / calendar / notes / habits。持久化到 localStorage。
  const [view, setView] = useState<ViewId>(() => {
    if (typeof window === "undefined") return "home";
    const v = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (v && VALID_VIEWS.includes(v as ViewId)) return v as ViewId;
    return "home";
  });

  useEffect(() => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  }, [view]);

  // 页面切换动画：用 key 触发 fade-in
  const [transitionKey, setTransitionKey] = useState(0);
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current !== view) {
      previousView.current = view;
      setTransitionKey((k) => k + 1);
    }
  }, [view]);

  function changeView(next: ViewId) {
    if (next === view) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setView(next);
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
  }

  // 抽屉/弹窗延迟卸载
  const drawer = useDeferredUnmount(selectedDate, 220);
  const editingBookDeferred = useDeferredUnmount(editingBook, 220);
  const examSettingsDeferred = useDeferredUnmount(
    isExamSettingsOpen ? "open" : null,
    220,
  );

  const showTabs = isDataLoaded && !selectedBook;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 shadow-sm backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            className="flex items-center gap-2.5 text-left transition hover:opacity-80"
            onClick={() => {
              openBookDetail("");
              setView("home");
            }}
            type="button"
            title="返回首页"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-glow">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-950 sm:text-lg">
              读书进度计划
            </span>
          </button>

          <button
            className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 sm:flex"
            onClick={() => setSelectedDate(today)}
            type="button"
            title="查看今天的计划与记录"
          >
            <CalendarDays className="h-4 w-4 text-blue-600" />
            <span className="font-semibold">今天</span>
            <span className="text-slate-500">{formatShortDate(today)}</span>
          </button>
        </div>

        {showTabs ? (
          <div className="mx-auto max-w-7xl border-t border-slate-100 px-4 sm:px-6">
            <SectionNav
              active={view}
              onChange={changeView}
              reminderCount={reminderCount}
              bookCount={data.books.length}
              habitCount={habitCount}
            />
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {!isDataLoaded ? (
          <StorageState error={storageError} onRetry={loadRemoteData} />
        ) : selectedBook && selectedStats ? (
          <BookDetailView
            book={selectedBook}
            data={data}
            stats={selectedStats}
            today={today}
            visibleMonth={visibleMonth}
            selectedDate={selectedDate}
            onBack={() => openBookDetail("")}
            onMonthChange={setVisibleMonth}
            onDateSelect={setSelectedDate}
            onEditBook={openBookEditor}
            onSaveProgress={handleSaveProgress}
            onUpdateBook={handleUpdateBook}
            onDeleteBook={handleDeleteBook}
            onDeleteProgress={handleDeleteProgress}
            onStartNewRound={handleStartNewRound}
          />
        ) : (
          <div key={transitionKey} className="page-fade-in">
            {view === "home" ? (
              <HomeView
                data={data}
                examCountdown={data.examCountdown}
                today={today}
                onSelectBook={openBookDetail}
                onOpenExamSettings={() => {
                  setSelectedDate(null);
                  setIsExamSettingsOpen(true);
                }}
                onOpenToday={() => setSelectedDate(today)}
                onGoShelf={() => changeView("shelf")}
                onGoTimeline={() => changeView("timeline")}
                onGoCalendar={() => changeView("calendar")}
                onGoNotes={() => changeView("notes")}
                onGoHabits={() => changeView("habits")}
              />
            ) : view === "shelf" ? (
              <ShelfView
                data={data}
                stats={bookStats}
                onAddBook={handleAddBook}
                onSelectBook={openBookDetail}
                onEditBook={openBookEditor}
                onGoTimeline={() => changeView("timeline")}
                onGoCalendar={() => changeView("calendar")}
              />
            ) : view === "timeline" ? (
              <TimelineView
                stats={bookStats}
                today={today}
                examCountdown={data.examCountdown}
                onSelectBook={openBookDetail}
                onGoShelf={() => changeView("shelf")}
              />
            ) : view === "calendar" ? (
              <CalendarView
                data={data}
                stats={bookStats}
                today={today}
                visibleMonth={visibleMonth}
                selectedDate={selectedDate}
                onMonthChange={setVisibleMonth}
                onDateSelect={setSelectedDate}
                onSelectBook={openBookDetail}
              />
            ) : view === "notes" ? (
              <NotesView
                data={data}
                onAddNote={handleAddStudyNote}
                onUpdateNote={handleUpdateStudyNote}
                onToggleNoteDone={handleToggleStudyNoteDone}
                onArchiveNote={handleArchiveStudyNote}
                onUnarchiveNote={handleUnarchiveStudyNote}
                onDeleteNote={handleDeleteStudyNote}
              />
            ) : (
              <HabitsView
                data={data}
                onAddRecurringPlan={handleAddRecurringPlan}
                onUpdateRecurringPlan={handleUpdateRecurringPlan}
                onToggleRecurringPlanActive={handleToggleRecurringPlanActive}
                onDeleteRecurringPlan={handleDeleteRecurringPlan}
              />
            )}
          </div>
        )}
      </main>

      {isSaving ? (
        <div className="animate-saving fixed right-4 top-24 z-50 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm text-slate-600 shadow-soft backdrop-blur">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            正在保存...
          </span>
        </div>
      ) : null}

      {isDataLoaded && drawer.shouldRender ? (
        <DateDrawer
          date={drawer.shouldRender}
          isClosing={drawer.isClosing}
          books={selectedBook ? [selectedBook] : data.books}
          allBooks={data.books}
          entries={data.entries}
          dailyPlans={data.dailyPlans}
          recurringPlans={data.recurringPlans}
          recurringPlanLogs={data.recurringPlanLogs}
          today={today}
          onAddPlan={handleAddDailyPlan}
          onClose={() => setSelectedDate(null)}
          onDeletePlan={handleDeleteDailyPlan}
          onOpenBook={(bookId) => {
            setSelectedDate(null);
            openBookDetail(bookId);
          }}
          onTogglePlan={handleToggleDailyPlan}
          onToggleRecurringPlan={handleToggleRecurringPlanForDate}
          onUpdatePlan={handleUpdateDailyPlan}
        />
      ) : null}

      {isDataLoaded && editingBookDeferred.shouldRender ? (
        <BookEditModal
          book={editingBookDeferred.shouldRender}
          isClosing={editingBookDeferred.isClosing}
          entries={data.entries}
          existingCategories={existingCategories}
          onClose={closeBookEditor}
          onSave={handleUpdateBook}
        />
      ) : null}

      {isDataLoaded && examSettingsDeferred.shouldRender ? (
        <ExamSettingsModal
          countdown={data.examCountdown}
          isClosing={examSettingsDeferred.isClosing}
          onClose={() => setIsExamSettingsOpen(false)}
          onSave={handleUpdateExamCountdown}
        />
      ) : null}

      {notice ? (
        <div
          className={`animate-toast fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border px-4 py-3 text-sm shadow-panel backdrop-blur ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50/95 text-emerald-800"
              : "border-rose-200 bg-rose-50/95 text-rose-800"
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <BackToTop />
    </div>
  );
}
