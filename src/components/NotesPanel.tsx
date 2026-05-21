import { Edit3, StickyNote, Trash2 } from "lucide-react";
import { memo, useState, type FormEvent } from "react";
import type { StudyNote } from "../types";
import { formatShortDate } from "../lib/date";
import { NOTE_COLORS } from "../lib/progress";

type Props = {
  notes: StudyNote[];
  onAddNote: (title: string, body: string, colorIndex?: number) => Promise<boolean>;
  onDeleteNote: (noteId: string) => void;
  onUpdateNote: (noteId: string, title: string, body: string, colorIndex: number) => Promise<boolean>;
};

export const NotesPanel = memo(function NotesPanel({
  notes,
  onAddNote,
  onDeleteNote,
  onUpdateNote,
}: Props) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [colorIndex, setColorIndex] = useState(0);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingBody, setEditingBody] = useState("");
  const [editingColorIndex, setEditingColorIndex] = useState(0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddNote(title, body, colorIndex);
    if (saved) {
      setTitle("");
      setBody("");
      setColorIndex((v) => (v + 1) % NOTE_COLORS.length);
    }
  }

  function startEditing(note: StudyNote) {
    setEditingNoteId(note.id);
    setEditingTitle(note.title);
    setEditingBody(note.body);
    setEditingColorIndex(note.colorIndex % NOTE_COLORS.length);
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>, noteId: string) {
    event.preventDefault();
    const saved = await onUpdateNote(noteId, editingTitle, editingBody, editingColorIndex);
    if (saved) {
      setEditingNoteId(null);
      setEditingTitle("");
      setEditingBody("");
      setEditingColorIndex(0);
    }
  }

  return (
    <section className="float-card rounded-lg border border-slate-200 bg-white/95 p-4 shadow-soft">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
            <StickyNote className="h-4 w-4 text-blue-700" />
            复习便签
          </div>
          <p className="mt-1 text-sm text-slate-500">记录整体调整计划、阶段安排和临时想法。</p>
        </div>
        <span className="rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-500">
          {notes.length} 条
        </span>
      </div>

      <form className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3" onSubmit={submit}>
        <div className="grid gap-2 md:grid-cols-[170px_minmax(0,1fr)]">
          <input
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题，例如：本周调整"
            value={title}
          />
          <textarea
            className="min-h-20 resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400"
            onChange={(e) => setBody(e.target.value)}
            placeholder="写下整体复习安排、临时提醒或下一步调整..."
            value={body}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {NOTE_COLORS.map((color, index) => (
              <button
                aria-label={`选择${color.name}便签颜色`}
                className={`h-6 w-6 rounded-md border transition ${
                  colorIndex === index ? "ring-2 ring-slate-400 ring-offset-2" : ""
                }`}
                key={color.name}
                onClick={() => setColorIndex(index)}
                style={{ backgroundColor: color.bg, borderColor: color.border }}
                type="button"
              />
            ))}
          </div>
          <button
            className="rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            type="submit"
          >
            添加便签
          </button>
        </div>
      </form>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {notes.length > 0 ? (
          notes.map((note) => {
            const color = NOTE_COLORS[note.colorIndex % NOTE_COLORS.length];
            const isEditing = editingNoteId === note.id;

            if (isEditing) {
              return (
                <form
                  className="rounded-lg border p-3"
                  key={note.id}
                  onSubmit={(e) => submitEdit(e, note.id)}
                  style={{ backgroundColor: color.bg, borderColor: color.border }}
                >
                  <input
                    className="w-full rounded-md border border-white/70 bg-white/80 px-3 py-2 text-sm font-semibold text-slate-950"
                    onChange={(e) => setEditingTitle(e.target.value)}
                    value={editingTitle}
                  />
                  <textarea
                    className="mt-2 min-h-24 w-full resize-y rounded-md border border-white/70 bg-white/80 px-3 py-2 text-sm text-slate-700"
                    onChange={(e) => setEditingBody(e.target.value)}
                    value={editingBody}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {NOTE_COLORS.map((item, index) => (
                        <button
                          aria-label={`改为${item.name}便签颜色`}
                          className={`h-6 w-6 rounded-md border ${
                            editingColorIndex === index
                              ? "ring-2 ring-slate-400 ring-offset-2"
                              : ""
                          }`}
                          key={item.name}
                          onClick={() => setEditingColorIndex(index)}
                          style={{ backgroundColor: item.bg, borderColor: item.border }}
                          type="button"
                        />
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white"
                        type="submit"
                      >
                        保存
                      </button>
                      <button
                        className="rounded-md border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        onClick={() => setEditingNoteId(null)}
                        type="button"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <article
                className="float-card rounded-lg border p-3"
                key={note.id}
                style={{ backgroundColor: color.bg, borderColor: color.border }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color.dot }}
                      />
                      <h3 className="truncate text-sm font-semibold text-slate-950">
                        {note.title}
                      </h3>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      更新于 {formatShortDate(note.updatedAt.slice(0, 10))}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      aria-label="编辑便签"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-white/80 hover:text-slate-950"
                      onClick={() => startEditing(note)}
                      type="button"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      aria-label="删除便签"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-white/80 hover:text-rose-600"
                      onClick={() => onDeleteNote(note.id)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {note.body ? (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                    {note.body}
                  </p>
                ) : null}
              </article>
            );
          })
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500 sm:col-span-2">
            这里可以写"本周数学错题优先""英语阅读改到晚上"这类全局调整。
          </p>
        )}
      </div>
    </section>
  );
});
