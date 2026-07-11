import { Edit3, Repeat2, Star, Trash2 } from "lucide-react";
import { memo, useMemo, useState, type FormEvent } from "react";
import type { Book, RecurringPlan, RecurringPlanLog } from "../types";
import { daysUntil, todayString } from "../lib/date";
import { getBookColor } from "../lib/progress";

type Props = {
  books: Book[];
  plans: RecurringPlan[];
  logs: RecurringPlanLog[];
  onAddPlan: (title: string, bookId: string | null) => Promise<boolean>;
  onToggleActive: (planId: string) => void;
  onToggleImportant: (planId: string) => void;
  onUpdatePlan: (planId: string, title: string, bookId: string | null) => Promise<boolean>;
  onDeletePlan: (planId: string) => void;
};

export const RecurringPlanPanel = memo(function RecurringPlanPanel({
  books,
  plans,
  logs,
  onAddPlan,
  onToggleActive,
  onToggleImportant,
  onUpdatePlan,
  onDeletePlan,
}: Props) {
  const today = todayString();
  // 每个习惯的统计：完成天数、当前连续天数、坚持天数
  const planStats = useMemo(() => {
    const m = new Map<string, { doneDays: number; streak: number; daysSinceStart: number }>();
    for (const plan of plans) {
      const planLogs = logs
        .filter((l) => l.recurringPlanId === plan.id && l.isDone)
        .map((l) => l.date);
      const doneSet = new Set(planLogs);
      const doneDays = doneSet.size;

      // 当前连续：从今天往前数
      let streak = 0;
      let cursor = doneSet.has(today) ? today : "";
      if (!cursor) {
        // 如果今天没完成，从昨天开始数
        const yesterday = (() => {
          const t = today.split("-").map(Number);
          const d = new Date(t[0], t[1] - 1, t[2]);
          d.setDate(d.getDate() - 1);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        })();
        if (doneSet.has(yesterday)) cursor = yesterday;
      }
      while (cursor && doneSet.has(cursor)) {
        streak += 1;
        const t = cursor.split("-").map(Number);
        const d = new Date(t[0], t[1] - 1, t[2]);
        d.setDate(d.getDate() - 1);
        cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      }

      const daysSinceStart = Math.max(daysUntil(plan.startDate, today) + 1, 1);
      m.set(plan.id, { doneDays, streak, daysSinceStart });
    }
    return m;
  }, [plans, logs, today]);
  const [title, setTitle] = useState("");
  const [bookId, setBookId] = useState("");
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingBookId, setEditingBookId] = useState("");
  const activeCount = plans.filter((p) => p.isActive).length;
  const sortedPlans = plans.slice().sort((a, b) => {
    if (a.isActive !== b.isActive) return Number(b.isActive) - Number(a.isActive);
    if (a.isImportant !== b.isImportant) return Number(b.isImportant) - Number(a.isImportant);
    return a.createdAt.localeCompare(b.createdAt);
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddPlan(title, bookId || null);
    if (saved) {
      setTitle("");
      setBookId("");
    }
  }

  function startEditing(plan: RecurringPlan) {
    setEditingPlanId(plan.id);
    setEditingTitle(plan.title);
    setEditingBookId(plan.bookId ?? "");
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>, planId: string) {
    event.preventDefault();
    const saved = await onUpdatePlan(planId, editingTitle, editingBookId || null);
    if (saved) {
      setEditingPlanId(null);
      setEditingTitle("");
      setEditingBookId("");
    }
  }

  return (
    <section className="float-card rounded-lg border border-slate-200 bg-white/95 p-4 shadow-soft">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
            <Repeat2 className="h-4 w-4 text-emerald-700" />
            每日习惯
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {activeCount > 0
              ? `${activeCount} 个习惯会自动出现在每天计划里`
              : "添加后每天自动出现"}
          </p>
        </div>
        <span className="rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-500">
          每天重复
        </span>
      </div>

      <form
        className="mt-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_180px_auto]"
        onSubmit={submit}
      >
        <label className="block text-xs font-medium text-slate-600">
          习惯内容
          <input
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：背英语单词 100 个"
            value={title}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          关联
          <select
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            onChange={(e) => setBookId(e.target.value)}
            value={bookId}
          >
            <option value="">通用习惯</option>
            {books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}
              </option>
            ))}
          </select>
        </label>
        <button
          className="self-end rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          type="submit"
        >
          添加
        </button>
      </form>

      <div className="mt-4 space-y-2">
        {sortedPlans.length > 0 ? (
          sortedPlans.map((plan) => {
            const linkedBook = plan.bookId
              ? books.find((b) => b.id === plan.bookId) ?? null
              : null;
            const linkedColor = linkedBook ? getBookColor(linkedBook) : null;
            const isEditing = editingPlanId === plan.id;

            if (isEditing) {
              return (
                <form
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                  key={plan.id}
                  onSubmit={(e) => submitEdit(e, plan.id)}
                >
                  <label className="sr-only" htmlFor={`habit-edit-title-${plan.id}`}>
                    修改习惯内容
                  </label>
                  <input
                    autoComplete="off"
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400"
                    id={`habit-edit-title-${plan.id}`}
                    name={`habit-edit-title-${plan.id}`}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    value={editingTitle}
                  />
                  <label className="sr-only" htmlFor={`habit-edit-book-${plan.id}`}>
                    修改关联书籍
                  </label>
                  <select
                    autoComplete="off"
                    className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400"
                    id={`habit-edit-book-${plan.id}`}
                    name={`habit-edit-book-${plan.id}`}
                    onChange={(e) => setEditingBookId(e.target.value)}
                    value={editingBookId}
                  >
                    <option value="">通用习惯</option>
                    {books.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                      </option>
                    ))}
                  </select>
                  <div className="mt-2 flex gap-2">
                    <button
                      className="flex-1 rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                      type="submit"
                    >
                      保存
                    </button>
                    <button
                      className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                      onClick={() => setEditingPlanId(null)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </form>
              );
            }

            const stat = planStats.get(plan.id);

            return (
              <div
                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition ${
                  plan.isActive
                    ? "border-slate-200 bg-white hover:border-emerald-200"
                    : "border-slate-100 bg-slate-50 text-slate-400"
                }`}
                key={plan.id}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                    plan.isActive ? "bg-emerald-50 text-emerald-700" : "bg-white text-slate-400"
                  }`}
                >
                  <Repeat2 className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-slate-950">
                      {plan.title}
                    </span>
                    {stat && stat.streak > 0 ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                        🔥 连续 {stat.streak} 天
                      </span>
                    ) : null}
                    {stat && stat.doneDays > 0 ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        共 {stat.doneDays} 天
                      </span>
                    ) : null}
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
                      <span>通用习惯</span>
                    )}
                    <span>·</span>
                    <span>{plan.isActive ? "已启用" : "已停用"}</span>
                    {stat && stat.daysSinceStart > 0 ? (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">
                          坚持率 {Math.round((stat.doneDays / stat.daysSinceStart) * 100)}%
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    aria-label={plan.isImportant ? "取消重要习惯" : "标为重要习惯"}
                    className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
                      plan.isImportant
                        ? "bg-amber-50 text-amber-600 hover:bg-amber-100"
                        : "text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                    }`}
                    onClick={() => onToggleImportant(plan.id)}
                    title={plan.isImportant ? "取消重要" : "标为重要"}
                    type="button"
                  >
                    <Star className={`h-4 w-4 ${plan.isImportant ? "fill-current" : ""}`} />
                  </button>
                  <button
                    aria-label="编辑每日习惯"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
                    onClick={() => startEditing(plan)}
                    type="button"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    className="rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                    onClick={() => onToggleActive(plan.id)}
                    type="button"
                  >
                    {plan.isActive ? "停用" : "启用"}
                  </button>
                  <button
                    aria-label="删除每日习惯"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => onDeletePlan(plan.id)}
                    type="button"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">
            适合放每天都要做的事，比如背单词、错题回顾、政治选择题。
          </p>
        )}
      </div>
    </section>
  );
});
