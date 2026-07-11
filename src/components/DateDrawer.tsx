import {
  CheckCircle2,
  Edit3,
  Images,
  Plus,
  Repeat2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { memo, useEffect, useState, type FormEvent } from "react";
import type { AppData, Book, DailyPlan, ProgressEntry, RecurringPlan } from "../types";
import { assetUrl } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import {
  getActiveRecurringPlansForDate,
  getBookColor,
  getBookStats,
  getPlansForDate,
  getRecurringPlanLog,
  getStudyRecordsForDate,
} from "../lib/progress";

function formatEntrySummary(entry: ProgressEntry): string {
  const prefix = entry.dailyPagesMode === "manual" ? "手动 " : "";
  return `${prefix}+${Math.max(entry.dailyPages, 0)} 页，到 ${entry.page}`;
}

type Props = {
  date: string;
  isClosing?: boolean;
  books: Book[];
  allBooks: Book[];
  entries: ProgressEntry[];
  dailyPlans: DailyPlan[];
  recurringPlans: RecurringPlan[];
  recurringPlanLogs: AppData["recurringPlanLogs"];
  studyAssets: AppData["studyAssets"];
  studyRecords: AppData["studyRecords"];
  today: string;
  onAddPlan: (date: string, title: string, bookId: string | null) => Promise<boolean>;
  onClose: () => void;
  onDeletePlan: (planId: string) => void;
  onOpenBook: (bookId: string) => void;
  onOpenRecords: (date: string) => void;
  onTogglePlan: (planId: string) => void;
  onToggleRecurringPlan: (planId: string, date: string) => void;
  onUpdatePlan: (planId: string, title: string, bookId: string | null) => Promise<boolean>;
};

export const DateDrawer = memo(function DateDrawer({
  date,
  isClosing = false,
  books,
  allBooks,
  entries,
  dailyPlans,
  recurringPlans,
  recurringPlanLogs,
  studyAssets,
  studyRecords,
  today,
  onAddPlan,
  onClose,
  onDeletePlan,
  onOpenBook,
  onOpenRecords,
  onTogglePlan,
  onToggleRecurringPlan,
  onUpdatePlan,
}: Props) {
  const bookIds = new Set(books.map((b) => b.id));
  const booksById = new Map(books.map((b) => [b.id, b]));
  const allBooksById = new Map(allBooks.map((b) => [b.id, b]));
  const dayEntries = entries.filter(
    (e) => e.date === date && bookIds.has(e.bookId) && e.dailyPages > 0,
  );
  const dayPlans = getPlansForDate(dailyPlans, date);
  const dayStudyRecords = getStudyRecordsForDate(studyRecords, date).slice(0, 3);
  const assetsById = new Map(studyAssets.map((asset) => [asset.id, asset]));
  const recurringDayPlans = getActiveRecurringPlansForDate(recurringPlans, date);
  const recurringDoneCount = recurringDayPlans.filter(
    (p) => getRecurringPlanLog(recurringPlanLogs, p.id, date)?.isDone,
  ).length;
  const totalPlanCount = dayPlans.length + recurringDayPlans.length;
  const completedPlanCount = dayPlans.filter((p) => p.isDone).length + recurringDoneCount;
  const completionStats = books
    .map((book) => getBookStats(book, entries, today))
    .filter((item) => item.completionDate === date);

  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanBookId, setNewPlanBookId] = useState("");
  const [isAddingPlan, setIsAddingPlan] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingBookId, setEditingBookId] = useState("");

  useEffect(() => {
    setNewPlanTitle("");
    setNewPlanBookId("");
    setIsAddingPlan(false);
    setEditingPlanId(null);
    setEditingTitle("");
    setEditingBookId("");
  }, [date]);

  // ESC 关闭抽屉
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  async function submitNewPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddPlan(date, newPlanTitle, newPlanBookId || null);
    if (saved) {
      setNewPlanTitle("");
      setNewPlanBookId("");
      setIsAddingPlan(false);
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
    if (saved) {
      setEditingPlanId(null);
      setEditingTitle("");
      setEditingBookId("");
    }
  }

  return (
    <>
      {/* 半透明遮罩：点击关闭抽屉 */}
      <div
        className={`fixed inset-0 z-30 bg-slate-950/20 backdrop-blur-[2px] ${
          isClosing ? "animate-overlay-out" : "animate-overlay"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-[500px] flex-col border-l border-slate-200 bg-slate-50/95 shadow-panel backdrop-blur-sm ${
          isClosing ? "animate-drawer-out" : "animate-drawer"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={`${formatShortDate(date)} 详情`}
      >
      <div className="border-b border-slate-200 bg-white px-5 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">{formatShortDate(date)}</h2>
            <p className="mt-1 text-sm text-slate-500">计划、阅读记录和预计完成项</p>
          </div>
          <button
            aria-label="关闭日期详情"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {/* 日常计划 */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-950">日常计划</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {totalPlanCount > 0
                  ? `${completedPlanCount}/${totalPlanCount} 已完成`
                  : "今天还没有安排"}
              </p>
            </div>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => setIsAddingPlan((v) => !v)}
              type="button"
            >
              <Plus className="h-3.5 w-3.5" />
              添加
            </button>
          </div>

          {isAddingPlan || totalPlanCount === 0 ? (
            <form
              className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3"
              onSubmit={submitNewPlan}
            >
              <label className="block text-xs font-medium text-slate-600">
                计划内容
                <input
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
                  onChange={(e) => setNewPlanTitle(e.target.value)}
                  placeholder="例如：背英语单词 100 个"
                  value={newPlanTitle}
                />
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                <label className="block text-xs font-medium text-slate-600">
                  关联
                  <select
                    className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
                    onChange={(e) => setNewPlanBookId(e.target.value)}
                    value={newPlanBookId}
                  >
                    <option value="">通用计划</option>
                    {allBooks.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="self-end rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  type="submit"
                >
                  保存
                </button>
              </div>
            </form>
          ) : null}

          <div className="mt-3 space-y-1.5">
            {recurringDayPlans.map((plan) => {
              const linkedBook = plan.bookId ? allBooksById.get(plan.bookId) ?? null : null;
              const linkedColor = linkedBook ? getBookColor(linkedBook) : null;
              const log = getRecurringPlanLog(recurringPlanLogs, plan.id, date);
              const isDone = Boolean(log?.isDone);

              return (
                <div
                  className={`group flex items-center gap-3 rounded-lg border px-3 py-2.5 transition ${
                    isDone
                      ? "border-emerald-100 bg-emerald-50/70"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                  key={`recurring-${plan.id}`}
                >
                  <button
                    aria-label={isDone ? "取消完成每日习惯" : "完成每日习惯"}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                      isDone
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                    }`}
                    onClick={() => void onToggleRecurringPlan(plan.id, date)}
                    type="button"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-medium ${
                        isDone ? "text-slate-500 line-through" : "text-slate-950"
                      }`}
                    >
                      {plan.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                        <Repeat2 className="h-3 w-3" />
                        每日
                      </span>
                      {linkedBook && linkedColor ? (
                        <>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: linkedColor.solid }}
                          />
                          <span className="truncate">{linkedBook.title}</span>
                        </>
                      ) : (
                        <span>通用习惯</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {dayPlans.map((plan) => {
              const linkedBook = plan.bookId ? allBooksById.get(plan.bookId) ?? null : null;
              const linkedColor = linkedBook ? getBookColor(linkedBook) : null;
              const isEditing = editingPlanId === plan.id;

              if (isEditing) {
                return (
                  <form
                    className="rounded-lg border border-slate-200 bg-white p-3"
                    key={plan.id}
                    onSubmit={(e) => submitPlanEdit(e, plan.id)}
                  >
                    <input
                      aria-label="修改计划内容"
                      autoComplete="off"
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
                      name={`drawer-plan-title-${plan.id}`}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      value={editingTitle}
                    />
                    <select
                      aria-label="修改关联书籍"
                      autoComplete="off"
                      className="mt-2 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
                      name={`drawer-plan-book-${plan.id}`}
                      onChange={(e) => setEditingBookId(e.target.value)}
                      value={editingBookId}
                    >
                      <option value="">通用计划</option>
                      {allBooks.map((book) => (
                        <option key={book.id} value={book.id}>
                          {book.title}
                        </option>
                      ))}
                    </select>
                    <div className="mt-2 flex gap-2">
                      <button
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                        type="submit"
                      >
                        <Save className="h-4 w-4" />
                        保存
                      </button>
                      <button
                        className="inline-flex flex-1 items-center justify-center rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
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
                  className={`group flex items-center gap-3 rounded-lg border px-3 py-2.5 transition ${
                    plan.isDone
                      ? "border-emerald-100 bg-emerald-50/70"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                  key={plan.id}
                >
                  <button
                    aria-label={plan.isDone ? "取消完成计划" : "完成计划"}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                      plan.isDone
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                    }`}
                    onClick={() => void onTogglePlan(plan.id)}
                    type="button"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-medium ${
                        plan.isDone ? "text-slate-500 line-through" : "text-slate-950"
                      }`}
                    >
                      {plan.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      {linkedBook && linkedColor ? (
                        <>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: linkedColor.solid }}
                          />
                          <span className="truncate">{linkedBook.title}</span>
                        </>
                      ) : (
                        <span>通用计划</span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      aria-label="编辑计划"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-950"
                      onClick={() => startEditingPlan(plan)}
                      type="button"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      aria-label="删除计划"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => void onDeletePlan(plan.id)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {totalPlanCount === 0 ? (
              <p className="rounded-md bg-slate-50 px-3 py-3 text-sm text-slate-500">
                添加一条小计划，今天的安排就会留在这里。
              </p>
            ) : null}
          </div>
        </section>

        {/* 学习足迹 */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-950">学习足迹</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {dayStudyRecords.length > 0
                  ? `最近 ${dayStudyRecords.length} 条图片/备注`
                  : "这天还没有学习足迹"}
              </p>
            </div>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => onOpenRecords(date)}
              type="button"
            >
              <Images className="h-3.5 w-3.5" />
              去足迹页
            </button>
          </div>
          {dayStudyRecords.length > 0 ? (
            <div className="mt-3 space-y-2">
              {dayStudyRecords.map((record) => {
                const firstAsset = record.assetIds
                  .map((assetId) => assetsById.get(assetId))
                  .find(Boolean);
                return (
                  <button
                    className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                    key={record.id}
                    onClick={() => onOpenRecords(date)}
                    type="button"
                  >
                    {firstAsset ? (
                      <img
                        alt={firstAsset.originalName}
                        className="h-12 w-12 shrink-0 rounded-md object-cover"
                        src={assetUrl(firstAsset.id, "thumb")}
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-white text-slate-400">
                        <Images className="h-5 w-5" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {record.title}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {record.note || `${record.assetIds.length} 张图片`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
              可以把今天的打卡图、笔记截图上传到学习足迹页。
            </p>
          )}
        </section>

        {/* 预计完成 */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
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
              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
                这天没有预计完成项。
              </p>
            )}
          </div>
        </section>

        {/* 当天记录 */}
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <h3 className="text-sm font-semibold text-slate-950">当天记录</h3>
          <div className="mt-3 space-y-2">
            {dayEntries.length > 0 ? (
              dayEntries.map((entry) => {
                const book = booksById.get(entry.bookId);
                if (!book) return null;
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
                      {formatEntrySummary(entry)}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
                这天还没有阅读记录。
              </p>
            )}
          </div>
        </section>
      </div>
    </aside>
    </>
  );
});
