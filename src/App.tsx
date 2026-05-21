import { BookOpen, CalendarDays, Save } from "lucide-react";
import { formatShortDate } from "./lib/date";
import { useAppData } from "./hooks/useAppData";
import { DashboardView } from "./components/DashboardView";
import { BookDetailView } from "./components/BookDetailView";
import { DateDrawer } from "./components/DateDrawer";
import { BookEditModal } from "./components/BookEditModal";
import { ExamSettingsModal } from "./components/ExamSettingsModal";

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
    handleAddDailyPlan,
    handleUpdateDailyPlan,
    handleToggleDailyPlan,
    handleDeleteDailyPlan,
    handleAddRecurringPlan,
    handleUpdateRecurringPlan,
    handleToggleRecurringPlanActive,
    handleToggleRecurringPlanForDate,
    handleAddStudyNote,
    handleUpdateStudyNote,
    handleDeleteStudyNote,
  } = useAppData();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/60 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            className="flex items-center gap-3 text-left transition-opacity hover:opacity-80"
            onClick={() => openBookDetail("")}
            type="button"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-glow">
              <BookOpen className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-lg font-bold tracking-tight text-slate-950">读书进度计划</span>
              <span className="block text-xs text-slate-500">按今天真实速度预测完成时间</span>
            </span>
          </button>

          <div className="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-white/60 px-3.5 py-2 text-sm text-slate-600 shadow-sm sm:flex">
            <CalendarDays className="h-4 w-4 text-blue-600" />
            今天是 {formatShortDate(today)}
          </div>
        </div>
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
            onAddRecurringPlan={handleAddRecurringPlan}
            onUpdateRecurringPlan={handleUpdateRecurringPlan}
            onToggleRecurringPlanActive={handleToggleRecurringPlanActive}
            onAddNote={handleAddStudyNote}
            onUpdateNote={handleUpdateStudyNote}
            onDeleteNote={handleDeleteStudyNote}
          />
        )}
      </main>

      {isSaving ? (
        <div className="animate-saving fixed right-4 top-20 z-50 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm text-slate-600 shadow-soft backdrop-blur">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            正在保存到 Docker 数据卷...
          </span>
        </div>
      ) : null}

      {isDataLoaded && selectedDate ? (
        <DateDrawer
          date={selectedDate}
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

      {isDataLoaded && editingBook ? (
        <BookEditModal
          book={editingBook}
          entries={data.entries}
          onClose={closeBookEditor}
          onSave={handleUpdateBook}
        />
      ) : null}

      {isDataLoaded && isExamSettingsOpen ? (
        <ExamSettingsModal
          countdown={data.examCountdown}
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
    </div>
  );
}
