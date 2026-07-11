import { StickyNote } from "lucide-react";
import { memo } from "react";
import type { AppData } from "../types";
import { NotesPanel } from "./NotesPanel";

type Props = {
  data: AppData;
  initialBookId?: string | null;
  initialCategory?: string | null;
  initialCompose?: boolean;
  onNavigate: (href: string) => void;
  onAddNote: (
    title: string,
    body: string,
    colorIndex?: number,
    dueDate?: string | null,
    bookId?: string | null,
    assets?: AppData["studyAssets"],
  ) => Promise<boolean>;
  onUpdateNote: (
    noteId: string,
    title: string,
    body: string,
    colorIndex: number,
    dueDate?: string | null,
    bookId?: string | null,
    assetIds?: string[],
    assets?: AppData["studyAssets"],
  ) => Promise<boolean>;
  onToggleNoteDone: (noteId: string) => void;
  onArchiveNote: (noteId: string) => void;
  onUnarchiveNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
};

export const NotesView = memo(function NotesView({
  data,
  initialBookId = null,
  initialCategory = null,
  initialCompose = false,
  onNavigate,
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
          <StickyNote className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          便签 / 书籍笔记
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          写整体调整、书籍笔记和阶段安排；支持 Markdown、链接与图片附件。
        </p>
      </header>

      <NotesPanel
        data={data}
        initialBookId={initialBookId}
        initialCategory={initialCategory}
        initialCompose={initialCompose}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
        onNavigate={onNavigate}
        onToggleDone={onToggleNoteDone}
        onArchiveNote={onArchiveNote}
        onUnarchiveNote={onUnarchiveNote}
        onUpdateNote={onUpdateNote}
      />
    </div>
  );
});
