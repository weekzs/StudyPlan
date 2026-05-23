import { StickyNote } from "lucide-react";
import { memo } from "react";
import type { AppData } from "../types";
import { NotesPanel } from "./NotesPanel";

type Props = {
  data: AppData;
  onAddNote: (
    title: string,
    body: string,
    colorIndex?: number,
    dueDate?: string | null,
  ) => Promise<boolean>;
  onUpdateNote: (
    noteId: string,
    title: string,
    body: string,
    colorIndex: number,
    dueDate?: string | null,
  ) => Promise<boolean>;
  onToggleNoteDone: (noteId: string) => void;
  onArchiveNote: (noteId: string) => void;
  onUnarchiveNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
};

export const NotesView = memo(function NotesView({
  data,
  onAddNote,
  onUpdateNote,
  onToggleNoteDone,
  onArchiveNote,
  onUnarchiveNote,
  onDeleteNote,
}: Props) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
          <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
          <StickyNote className="h-6 w-6 text-indigo-600" />
          便签 / 提醒
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          整体调整、阶段安排、临时想法 · 设置截止日就变成倒计时提醒任务。
        </p>
      </header>

      <NotesPanel
        notes={data.notes}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
        onToggleDone={onToggleNoteDone}
        onArchiveNote={onArchiveNote}
        onUnarchiveNote={onUnarchiveNote}
        onUpdateNote={onUpdateNote}
      />
    </div>
  );
});
