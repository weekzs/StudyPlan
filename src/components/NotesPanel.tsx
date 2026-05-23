import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Flame,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { memo, useMemo, useState, type FormEvent } from "react";
import type { StudyNote } from "../types";
import { daysUntil, formatShortDate, todayString } from "../lib/date";
import { NOTE_COLORS } from "../lib/progress";

type DueState =
  | { kind: "none" }
  | { kind: "overdue"; days: number }
  | { kind: "today" }
  | { kind: "soon"; days: number }
  | { kind: "later"; days: number };

function getDueState(note: StudyNote, today: string): DueState {
  if (!note.dueDate) return { kind: "none" };
  const days = daysUntil(today, note.dueDate);
  if (days < 0) return { kind: "overdue", days: -days };
  if (days === 0) return { kind: "today" };
  if (days <= 3) return { kind: "soon", days };
  return { kind: "later", days };
}

function dueWeight(note: StudyNote, today: string): number {
  if (note.isDone) return 1_000_000;
  if (!note.dueDate) return 999_999;
  return daysUntil(today, note.dueDate);
}

function DueChip({ state, dueDate }: { state: DueState; dueDate: string }) {
  if (state.kind === "none") return null;
  const text = formatShortDate(dueDate);

  if (state.kind === "overdue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-300/80 bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-700">
        <AlarmClock className="h-3 w-3" />
        逾期 {state.days} 天
      </span>
    );
  }
  if (state.kind === "today") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
        <Flame className="h-3 w-3" />
        今日截止
      </span>
    );
  }
  if (state.kind === "soon") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50/70 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">
        <CalendarClock className="h-3 w-3" />
        还剩 {state.days} 天
        <span className="text-amber-500/80">·</span>
        <span className="font-medium">{text}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-blue-100 bg-blue-50/70 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
      <CalendarClock className="h-3 w-3" />
      {state.days} 天后
      <span className="text-blue-400">·</span>
      <span className="font-medium">{text}</span>
    </span>
  );
}

type Props = {
  notes: StudyNote[];
  onAddNote: (
    title: string,
    body: string,
    colorIndex?: number,
    dueDate?: string | null,
  ) => Promise<boolean>;
  onDeleteNote: (noteId: string) => void;
  onToggleDone: (noteId: string) => void;
  onArchiveNote: (noteId: string) => void;
  onUnarchiveNote: (noteId: string) => void;
  onUpdateNote: (
    noteId: string,
    title: string,
    body: string,
    colorIndex: number,
    dueDate?: string | null,
  ) => Promise<boolean>;
};

type Tab = "active" | "archive";

export const NotesPanel = memo(function NotesPanel({
  notes,
  onAddNote,
  onDeleteNote,
  onToggleDone,
  onArchiveNote,
  onUnarchiveNote,
  onUpdateNote,
}: Props) {
  const today = todayString();

  const [tab, setTab] = useState<Tab>("active");
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [colorIndex, setColorIndex] = useState(0);
  const [dueDate, setDueDate] = useState("");

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingBody, setEditingBody] = useState("");
  const [editingColorIndex, setEditingColorIndex] = useState(0);
  const [editingDueDate, setEditingDueDate] = useState("");

  const activeNotes = useMemo(() => notes.filter((n) => !n.isArchived), [notes]);
  const archivedNotes = useMemo(() => notes.filter((n) => n.isArchived), [notes]);

  // 主列表排序
  const sortedActive = useMemo(() => {
    return activeNotes.slice().sort((a, b) => {
      const aDone = Boolean(a.isDone);
      const bDone = Boolean(b.isDone);
      if (aDone !== bDone) return aDone ? 1 : -1;
      const aDue = a.dueDate;
      const bDue = b.dueDate;
      if (aDue && bDue) return dueWeight(a, today) - dueWeight(b, today);
      if (aDue && !bDue) return -1;
      if (!aDue && bDue) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [activeNotes, today]);

  // 归档排序：按归档时间倒序
  const sortedArchive = useMemo(() => {
    return archivedNotes
      .slice()
      .sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""));
  }, [archivedNotes]);

  const dueCount = activeNotes.filter(
    (n) =>
      !n.isDone &&
      n.dueDate &&
      ["overdue", "today", "soon"].includes(getDueState(n, today).kind),
  ).length;

  const list = tab === "active" ? sortedActive : sortedArchive;

  function resetCompose() {
    setTitle("");
    setBody("");
    setDueDate("");
    setColorIndex((v) => (v + 1) % NOTE_COLORS.length);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddNote(title, body, colorIndex, dueDate || null);
    if (saved) {
      resetCompose();
      setComposing(false);
    }
  }

  function startEditing(note: StudyNote) {
    setEditingNoteId(note.id);
    setEditingTitle(note.title);
    setEditingBody(note.body);
    setEditingColorIndex(note.colorIndex % NOTE_COLORS.length);
    setEditingDueDate(note.dueDate ?? "");
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>, noteId: string) {
    event.preventDefault();
    const saved = await onUpdateNote(
      noteId,
      editingTitle,
      editingBody,
      editingColorIndex,
      editingDueDate || null,
    );
    if (saved) setEditingNoteId(null);
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-soft">
      {/* 标题栏 */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-soft">
            <StickyNote className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-950">
              便签 / 提醒
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              整体调整、阶段安排、临时想法 ·
              <span className="ml-1 font-medium text-slate-700">设置截止日变成提醒任务</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {dueCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 shadow-sm">
              <AlarmClock className="h-3 w-3" />
              {dueCount} 项临近
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100/80 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <Sparkles className="h-3 w-3 text-slate-400" />
            {activeNotes.length} 条
          </span>
        </div>
      </header>

      {/* Tabs：主列表 / 归档 */}
      <div className="mt-4 flex items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex items-center gap-0.5">
          <button
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition ${
              tab === "active"
                ? "text-slate-950"
                : "text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setTab("active")}
            type="button"
          >
            <StickyNote className="h-3.5 w-3.5" />
            主列表
            <span
              className={`ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                tab === "active" ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-600"
              }`}
            >
              {activeNotes.length}
            </span>
            {tab === "active" ? (
              <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-slate-900" />
            ) : null}
          </button>
          <button
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition ${
              tab === "archive"
                ? "text-slate-950"
                : "text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setTab("archive")}
            type="button"
          >
            <Archive className="h-3.5 w-3.5" />
            归档
            {archivedNotes.length > 0 ? (
              <span
                className={`ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                  tab === "archive" ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-600"
                }`}
              >
                {archivedNotes.length}
              </span>
            ) : null}
            {tab === "archive" ? (
              <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-slate-900" />
            ) : null}
          </button>
        </div>

        {tab === "active" && !composing ? (
          <button
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            onClick={() => setComposing(true)}
            type="button"
          >
            <Plus className="h-3.5 w-3.5" />
            添加
          </button>
        ) : null}
      </div>

      {/* 添加表单（仅主列表 + composing） */}
      {tab === "active" && composing ? (
        <form
          className="mt-4 overflow-hidden rounded-xl border border-blue-200/80 bg-gradient-to-br from-blue-50/40 to-indigo-50/30 p-3 shadow-sm"
          onSubmit={submit}
        >
          <div className="space-y-2">
            <input
              autoFocus
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-950 transition focus:border-blue-400 focus:outline-none"
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题，例如：本周调整"
              value={title}
            />
            <textarea
              className="block w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-950 transition focus:border-blue-400 focus:outline-none"
              onChange={(e) => setBody(e.target.value)}
              placeholder="写下整体复习安排、临时提醒或下一步调整..."
              rows={2}
              value={body}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <CalendarClock className="h-3.5 w-3.5 text-blue-600" />
                <span>截止日</span>
                <input
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-950 transition focus:border-blue-400 focus:outline-none"
                  onChange={(e) => setDueDate(e.target.value)}
                  type="date"
                  value={dueDate}
                />
                {dueDate ? (
                  <button
                    className="text-[11px] text-slate-400 hover:text-slate-700"
                    onClick={() => setDueDate("")}
                    type="button"
                  >
                    清除
                  </button>
                ) : null}
              </label>
              <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3">
                <span className="text-xs font-medium text-slate-500">颜色</span>
                <div className="flex gap-1">
                  {NOTE_COLORS.map((color, index) => (
                    <button
                      aria-label={`选择${color.name}便签颜色`}
                      className={`h-5 w-5 rounded-md border transition ${
                        colorIndex === index
                          ? "ring-2 ring-slate-400 ring-offset-1"
                          : "hover:scale-110"
                      }`}
                      key={color.name}
                      onClick={() => setColorIndex(index)}
                      style={{ backgroundColor: color.bg, borderColor: color.border }}
                      type="button"
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                onClick={() => {
                  resetCompose();
                  setComposing(false);
                }}
                type="button"
              >
                取消
              </button>
              <button
                className="rounded-md bg-gradient-to-r from-slate-950 to-slate-800 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:from-slate-900 hover:to-slate-700"
                type="submit"
              >
                添加
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* 列表 */}
      {list.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((note) => {
            const color = NOTE_COLORS[note.colorIndex % NOTE_COLORS.length];
            const dueState = getDueState(note, today);
            const isEditing = editingNoteId === note.id;
            const isDone = Boolean(note.isDone);
            const isArchived = Boolean(note.isArchived);
            const isUrgent =
              !isDone &&
              !isArchived &&
              (dueState.kind === "today" || dueState.kind === "overdue");

            if (isEditing) {
              return (
                <form
                  className="rounded-xl border-2 p-3 shadow-soft sm:col-span-2 xl:col-span-3"
                  key={note.id}
                  onSubmit={(e) => submitEdit(e, note.id)}
                  style={{ backgroundColor: color.bg, borderColor: color.dot }}
                >
                  <input
                    className="w-full rounded-md border border-white/70 bg-white/80 px-3 py-2 text-sm font-semibold text-slate-950 focus:outline-none"
                    onChange={(e) => setEditingTitle(e.target.value)}
                    value={editingTitle}
                  />
                  <textarea
                    className="mt-2 min-h-[80px] w-full resize-y rounded-md border border-white/70 bg-white/80 px-3 py-2 text-sm leading-6 text-slate-700 focus:outline-none"
                    onChange={(e) => setEditingBody(e.target.value)}
                    value={editingBody}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <CalendarClock className="h-3.5 w-3.5" />
                        截止日
                        <input
                          className="rounded-md border border-white/70 bg-white/80 px-2 py-1 text-xs focus:outline-none"
                          onChange={(e) => setEditingDueDate(e.target.value)}
                          type="date"
                          value={editingDueDate}
                        />
                        {editingDueDate ? (
                          <button
                            className="text-[11px] text-slate-500 hover:text-slate-700"
                            onClick={() => setEditingDueDate("")}
                            type="button"
                          >
                            清除
                          </button>
                        ) : null}
                      </label>
                      <div className="flex gap-1">
                        {NOTE_COLORS.map((item, index) => (
                          <button
                            aria-label={`改为${item.name}便签颜色`}
                            className={`h-5 w-5 rounded-md border ${
                              editingColorIndex === index
                                ? "ring-2 ring-slate-400 ring-offset-1"
                                : ""
                            }`}
                            key={item.name}
                            onClick={() => setEditingColorIndex(index)}
                            style={{ backgroundColor: item.bg, borderColor: item.border }}
                            type="button"
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="rounded-md border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        onClick={() => setEditingNoteId(null)}
                        type="button"
                      >
                        取消
                      </button>
                      <button
                        className="rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white"
                        type="submit"
                      >
                        保存
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <article
                className={`float-card group relative flex h-full flex-col overflow-hidden rounded-xl border bg-white p-3.5 shadow-soft transition ${
                  isArchived ? "opacity-75" : ""
                } ${isDone ? "opacity-60" : ""} ${isUrgent ? "ring-2 ring-rose-200" : ""}`}
                key={note.id}
                style={{ borderColor: color.border }}
              >
                {/* 左侧色条 */}
                <div
                  className={`absolute left-0 top-0 h-full w-1 ${
                    isUrgent ? "animate-saving" : ""
                  }`}
                  style={{
                    background:
                      dueState.kind === "overdue"
                        ? "#dc2626"
                        : dueState.kind === "today"
                          ? "#f59e0b"
                          : color.dot,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full opacity-40"
                  style={{
                    background: `radial-gradient(circle, ${color.bg}, transparent 70%)`,
                  }}
                />

                <div className="relative flex items-start gap-2.5">
                  {note.dueDate && !isArchived ? (
                    <button
                      aria-label={isDone ? "标记为未完成" : "标记为完成"}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        isDone
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-300 bg-white text-transparent hover:border-emerald-400 hover:bg-emerald-50"
                      }`}
                      onClick={() => onToggleDone(note.id)}
                      type="button"
                    >
                      {isDone ? <CheckCircle2 className="h-3 w-3" /> : null}
                    </button>
                  ) : (
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color.dot }}
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <h3
                      className={`text-sm font-bold leading-tight ${
                        isDone ? "text-slate-500 line-through" : "text-slate-900"
                      }`}
                    >
                      {note.title}
                    </h3>
                    {note.dueDate ? (
                      <div className="mt-1.5">
                        <DueChip state={dueState} dueDate={note.dueDate} />
                      </div>
                    ) : null}
                  </div>
                </div>

                {note.body ? (
                  <p
                    className={`relative mt-2.5 whitespace-pre-wrap break-words text-sm leading-6 ${
                      isDone ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    {note.body}
                  </p>
                ) : null}

                <div className="relative mt-auto flex items-center justify-between gap-2 pt-3">
                  <span className="text-[10px] text-slate-400">
                    {isArchived
                      ? `${formatShortDate((note.archivedAt ?? note.updatedAt).slice(0, 10))} 归档`
                      : `${formatShortDate(note.updatedAt.slice(0, 10))} 更新`}
                  </span>
                  <div className="flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    {isArchived ? (
                      <button
                        aria-label="恢复便签"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-500 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                        onClick={() => onUnarchiveNote(note.id)}
                        type="button"
                        title="恢复到主列表"
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <>
                        <button
                          aria-label="编辑便签"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-500 transition hover:border-slate-200 hover:bg-white hover:text-slate-900"
                          onClick={() => startEditing(note)}
                          type="button"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          aria-label="归档便签"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-500 transition hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                          onClick={() => onArchiveNote(note.id)}
                          type="button"
                          title="归档（暂时收起）"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      aria-label="删除便签"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => onDeleteNote(note.id)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center text-sm text-slate-500">
          {tab === "active" ? (
            <>
              还没有便签 ·{" "}
              <button
                className="font-semibold text-blue-600 underline-offset-2 hover:underline"
                onClick={() => setComposing(true)}
                type="button"
              >
                写下第一条
              </button>{" "}
              ，加上截止日就会变成提醒任务。
            </>
          ) : (
            <>
              归档区是空的。完成的便签可以归档收起，主列表会保持清爽。
            </>
          )}
        </p>
      )}
    </section>
  );
});
