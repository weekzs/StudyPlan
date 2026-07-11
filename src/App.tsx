import { BookOpen, CalendarDays, Save } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { daysUntil, formatShortDate } from "./lib/date";
import { buildBookHref, buildHref, parseRoute, withQuery } from "./lib/router";
import { useAppData } from "./hooks/useAppData";
import { useDeferredUnmount } from "./hooks/useDeferredUnmount";
import { HomeView } from "./components/HomeView";
import { BookEditModal } from "./components/BookEditModal";
import { ExamSettingsModal } from "./components/ExamSettingsModal";
import { BackToTop } from "./components/BackToTop";
import { SectionNav } from "./components/SectionNav";

const BookDetailView = lazy(() =>
  import("./components/BookDetailView").then((module) => ({ default: module.BookDetailView })),
);
const CalendarView = lazy(() =>
  import("./components/CalendarView").then((module) => ({ default: module.CalendarView })),
);
const DayWorkspace = lazy(() =>
  import("./components/DayWorkspace").then((module) => ({ default: module.DayWorkspace })),
);
const HabitsView = lazy(() =>
  import("./components/HabitsView").then((module) => ({ default: module.HabitsView })),
);
const NotesView = lazy(() =>
  import("./components/NotesView").then((module) => ({ default: module.NotesView })),
);
const RecordsView = lazy(() =>
  import("./components/RecordsView").then((module) => ({ default: module.RecordsView })),
);
const ShelfView = lazy(() =>
  import("./components/ShelfView").then((module) => ({ default: module.ShelfView })),
);
const TimelineView = lazy(() =>
  import("./components/TimelineView").then((module) => ({ default: module.TimelineView })),
);

function RouteSkeleton() {
  return (
    <div aria-label="正在加载页面" className="grid animate-pulse gap-4" role="status">
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="h-24 rounded-2xl border border-slate-200 bg-white/70" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-48 rounded-2xl border border-slate-200 bg-white/70" />
        <div className="h-48 rounded-2xl border border-slate-200 bg-white/70" />
      </div>
    </div>
  );
}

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

export default function App() {
  const {
    today,
    data,
    isDataLoaded,
    storageError,
    isSaving,
    visibleMonth,
    selectedBookId,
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
    handleSetBookTimelineHidden,
    handleDeleteBook,
    handleUpdateExamCountdown,
    handleSaveProgress,
    handleDeleteProgress,
    handleStartNewRound,
    handleAddStudyRecord,
    handleUpdateStudyRecord,
    handleDeleteStudyRecord,
    handleAddDailyPlan,
    handleUpdateDailyPlan,
    handleToggleDailyPlan,
    handleToggleDailyPlanImportant,
    handleDeleteDailyPlan,
    handleAddRecurringPlan,
    handleUpdateRecurringPlan,
    handleToggleRecurringPlanActive,
    handleToggleRecurringPlanImportant,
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

  const [route, setRoute] = useState(() => parseRoute());
  const currentRouteKey = route.bookId
    ? `book:${route.bookId}`
    : route.view === "day"
      ? `day:${route.date ?? today}`
      : route.view === "timeline"
        ? `timeline:${route.category ?? "all"}:${route.prediction ?? "30d"}`
      : route.view;

  const navigate = useCallback(
    (href: string, options: { replace?: boolean; scroll?: boolean } = {}) => {
      const currentHref = `${window.location.pathname}${window.location.search}`;
      if (href === currentHref) {
        if (options.scroll !== false) window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (options.replace) {
        window.history.replaceState(null, "", href);
      } else {
        window.history.pushState(null, "", href);
      }
      setRoute(parseRoute());
      if (options.scroll !== false) {
        setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
      }
    },
    [],
  );

  const addBookFromShelf = useCallback(
    async (
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
    ) => {
      const bookId = await handleAddBook(title, totalPages, category, deadline);
      if (!bookId) return false;
      navigate(buildBookHref(bookId));
      return true;
    },
    [handleAddBook, navigate],
  );

  const addBookFromTimeline = useCallback(
    async (
      title: string,
      totalPages: number,
      category?: string | null,
      deadline?: string | null,
    ) => Boolean(await handleAddBook(title, totalPages, category, deadline)),
    [handleAddBook],
  );

  useEffect(() => {
    const handler = () => setRoute(parseRoute());
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, []);

  useEffect(() => {
    if (route.legacyRecordsPath) {
      navigate(buildHref("trail", { date: route.date, bookId: route.filterBookId }), {
        replace: true,
        scroll: false,
      });
      return;
    }

    if (route.view === "today") {
      navigate(buildHref("day", { date: today }), {
        replace: true,
        scroll: false,
      });
      return;
    }

    if (route.view === "calendar" && route.date) {
      navigate(buildHref("day", { date: route.date }), { replace: true, scroll: false });
      return;
    }

    if (route.bookId && route.date) {
      navigate(buildHref("day", { date: route.date, bookId: route.bookId }), {
        replace: true,
        scroll: false,
      });
      return;
    }

    if (route.month && route.month !== visibleMonth) {
      setVisibleMonth(route.month);
    }

    if (route.bookId && data.books.some((book) => book.id === route.bookId)) {
      if (route.bookId !== selectedBookId) {
        openBookDetail(route.bookId);
      }
    } else if (!route.bookId && selectedBookId) {
      openBookDetail("");
    } else if (route.bookId && isDataLoaded && selectedBookId) {
      openBookDetail("");
    }

    setSelectedDate(route.bookId || route.view === "calendar" ? route.date : null);
  }, [
    navigate,
    openBookDetail,
    data.books,
    isDataLoaded,
    route.bookId,
    route.date,
    route.filterBookId,
    route.legacyRecordsPath,
    route.month,
    route.view,
    selectedBookId,
    setSelectedDate,
    setVisibleMonth,
    today,
    visibleMonth,
  ]);

  // 已存在的分类列表（去重 + 排序），传给添加 / 编辑面板做自动补全
  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const b of data.books) {
      if (b.category && b.category.trim()) set.add(b.category.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "zh"));
  }, [data.books]);

  // 页面切换动画：用 key 触发 fade-in
  const [transitionKey, setTransitionKey] = useState(0);
  const previousView = useRef(currentRouteKey);
  useEffect(() => {
    if (previousView.current !== currentRouteKey) {
      previousView.current = currentRouteKey;
      setTransitionKey((k) => k + 1);
    }
  }, [currentRouteKey]);

  function changeVisibleMonth(month: string) {
    setVisibleMonth(month);
    if (route.view === "calendar" || route.bookId) {
      navigate(withQuery(route, { month }), { replace: true, scroll: false });
    }
  }

  function openEditor(bookId: string) {
    if ((route.view === "calendar" || route.bookId) && route.date) {
      navigate(withQuery(route, { date: null }), { replace: true, scroll: false });
    }
    openBookEditor(bookId);
  }

  function openExamSettings() {
    if ((route.view === "calendar" || route.bookId) && route.date) {
      navigate(withQuery(route, { date: null }), { replace: true, scroll: false });
    }
    setIsExamSettingsOpen(true);
  }

  // 抽屉/弹窗延迟卸载
  const editingBookDeferred = useDeferredUnmount(editingBook, 220);
  const editingBookForModal = editingBookDeferred.shouldRender;
  const examSettingsDeferred = useDeferredUnmount(
    isExamSettingsOpen ? "open" : null,
    220,
  );

  const showTabs = isDataLoaded && !selectedBook;

  return (
    <div className="min-h-screen">
      <a
        className="sr-only z-[80] rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        href="#main-content"
      >
        跳到主要内容
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 shadow-sm backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a
            href="/"
            className="flex items-center gap-2.5 text-left transition hover:opacity-80"
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigate("/");
            }}
            title="返回首页"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-glow">
              <BookOpen aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-950 sm:text-lg">
              读书进度计划
            </span>
          </a>

          <a
            href={buildHref("day", { date: today })}
            className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 sm:flex"
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigate(buildHref("day", { date: today }));
            }}
            title="打开今天工作台"
          >
            <CalendarDays aria-hidden="true" className="h-4 w-4 text-blue-600" />
            <span className="font-semibold">今天</span>
            <span className="text-slate-500">{formatShortDate(today)}</span>
          </a>
        </div>

        {showTabs ? (
          <div className="mx-auto max-w-7xl border-t border-slate-100 px-4 sm:px-6">
            <SectionNav
              active={route.view}
              onNavigate={navigate}
              reminderCount={reminderCount}
              bookCount={data.books.length}
              habitCount={habitCount}
              today={today}
              activeDate={route.date}
            />
          </div>
        ) : null}
      </header>

      <main
        className="mx-auto max-w-7xl scroll-mt-28 px-4 py-5 sm:px-6"
        id="main-content"
        tabIndex={-1}
      >
        <Suspense fallback={<RouteSkeleton />}>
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
            periodRange={route.range ?? "30d"}
            onBack={() => navigate(buildHref("shelf"))}
            onMonthChange={changeVisibleMonth}
            onDateSelect={(date) =>
              navigate(buildHref("day", { date, bookId: selectedBook.id }), {
                scroll: false,
              })
            }
            onPeriodRangeChange={(range) =>
              navigate(buildBookHref(selectedBook.id, { range }), {
                scroll: false,
              })
            }
            onEditBook={openEditor}
            onSaveProgress={handleSaveProgress}
            onUpdateBook={handleUpdateBook}
            onDeleteBook={handleDeleteBook}
            onDeleteProgress={handleDeleteProgress}
            onStartNewRound={handleStartNewRound}
            onOpenRecords={(date) =>
              navigate(buildHref("trail", { date, bookId: selectedBook.id }))
            }
            onOpenNotes={(compose = false) =>
              navigate(
                buildHref("notes", {
                  bookId: selectedBook.id,
                  compose: compose ? "1" : null,
                }),
              )
            }
          />
        ) : (
          <div key={transitionKey} className="page-fade-in">
            {route.view === "home" ? (
              <HomeView
                data={data}
                examCountdown={data.examCountdown}
                today={today}
                onSelectBook={(bookId) => navigate(buildBookHref(bookId))}
                onOpenExamSettings={openExamSettings}
                onOpenToday={() => navigate(buildHref("day", { date: today }))}
                onGoRecords={(date) => navigate(buildHref("trail", { date }))}
                onGoShelf={() => navigate(buildHref("shelf"))}
                onGoTimeline={() => navigate(buildHref("timeline"))}
                onGoCalendar={() => navigate(buildHref("calendar", { month: visibleMonth }))}
                onGoNotes={() => navigate(buildHref("notes"))}
                onGoHabits={() => navigate(buildHref("habits"))}
              />
            ) : route.view === "today" || route.view === "day" ? (
              <DayWorkspace
                data={data}
                stats={bookStats}
                today={today}
                date={route.date ?? today}
                initialBookId={route.filterBookId}
                onNavigate={navigate}
                onAddPlan={handleAddDailyPlan}
                onUpdatePlan={handleUpdateDailyPlan}
                onTogglePlan={handleToggleDailyPlan}
                onTogglePlanImportant={handleToggleDailyPlanImportant}
                onDeletePlan={handleDeleteDailyPlan}
                onToggleRecurringPlan={handleToggleRecurringPlanForDate}
                onToggleRecurringPlanImportant={handleToggleRecurringPlanImportant}
                onSaveProgress={handleSaveProgress}
                onAddStudyRecord={handleAddStudyRecord}
              />
            ) : route.view === "trail" ? (
              <RecordsView
                data={data}
                today={today}
                initialDate={route.date}
                initialBookId={route.filterBookId}
                onAddStudyRecord={handleAddStudyRecord}
                onUpdateStudyRecord={handleUpdateStudyRecord}
                onDeleteStudyRecord={handleDeleteStudyRecord}
                onNavigate={navigate}
              />
            ) : route.view === "shelf" ? (
              <ShelfView
                data={data}
                stats={bookStats}
                onAddBook={addBookFromShelf}
                onSelectBook={(bookId) => navigate(buildBookHref(bookId))}
                onEditBook={openEditor}
                onGoTimeline={() => navigate(buildHref("timeline"))}
                onGoCalendar={() => navigate(buildHref("calendar", { month: visibleMonth }))}
                onGoNotes={(category) => navigate(buildHref("notes", { category }))}
              />
            ) : route.view === "timeline" ? (
              <TimelineView
                stats={bookStats}
                entries={data.entries}
                today={today}
                examCountdown={data.examCountdown}
                categories={existingCategories}
                activeCategory={route.category}
                predictionWindow={route.prediction ?? "30d"}
                onSelectBook={(bookId) => navigate(buildBookHref(bookId))}
                onGoShelf={() => navigate(buildHref("shelf"))}
                onCategoryChange={(category) =>
                  navigate(withQuery(route, { category }), { scroll: false })
                }
                onPredictionChange={(prediction) =>
                  navigate(withQuery(route, { prediction }), { scroll: false })
                }
                onAddBook={addBookFromTimeline}
                onSetTimelineHidden={handleSetBookTimelineHidden}
              />
            ) : route.view === "calendar" ? (
              <CalendarView
                data={data}
                stats={bookStats}
                today={today}
                visibleMonth={visibleMonth}
                selectedDate={selectedDate}
                onMonthChange={changeVisibleMonth}
                onDateSelect={(date) =>
                  navigate(buildHref("day", { date }), {
                    scroll: false,
                  })
                }
                onSelectBook={(bookId) => navigate(buildBookHref(bookId))}
              />
            ) : route.view === "notes" ? (
              <NotesView
                data={data}
                initialBookId={route.filterBookId}
                initialCategory={route.category}
                initialCompose={route.compose}
                onNavigate={navigate}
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
                onToggleRecurringPlanImportant={handleToggleRecurringPlanImportant}
                onDeleteRecurringPlan={handleDeleteRecurringPlan}
              />
            )}
          </div>
          )}
        </Suspense>
      </main>

      {isSaving ? (
        <div
          aria-live="polite"
          className="animate-saving fixed right-4 top-24 z-50 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm text-slate-600 shadow-soft backdrop-blur"
          role="status"
        >
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            正在保存…
          </span>
        </div>
      ) : null}

      {isDataLoaded && editingBookForModal ? (
        <BookEditModal
          book={editingBookForModal}
          isClosing={editingBookDeferred.isClosing}
          entries={data.entries}
          roundDeadline={
            data.roundGoals.find(
              (goal) =>
                goal.bookId === editingBookForModal.id &&
                goal.round === editingBookForModal.currentRound,
            )?.deadline ?? null
          }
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
          aria-live="polite"
          className={`animate-toast fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border px-4 py-3 text-sm shadow-panel backdrop-blur ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50/95 text-emerald-800"
              : "border-rose-200 bg-rose-50/95 text-rose-800"
          }`}
          role={notice.type === "error" ? "alert" : "status"}
        >
          {notice.message}
        </div>
      ) : null}

      <BackToTop />
    </div>
  );
}
