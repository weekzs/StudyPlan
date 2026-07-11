import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Paperclip,
  Plus,
  Save,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type FormEvent } from "react";
import type { AppData, StudyAsset, StudyNote } from "../types";
import { assetUrl, rollbackStudyAssets, uploadStudyAssets } from "../lib/assets";
import { daysUntil, formatShortDate, todayString } from "../lib/date";
import { downloadNotesMarkdown } from "../lib/notes-export";
import { NOTE_COLORS, getBookColor } from "../lib/progress";
import { buildBookHref, buildHref } from "../lib/router";
import { ImageDraftInput, useDraftImages } from "./ImageDraftInput";
import { MarkdownText } from "./MarkdownText";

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
    assets?: StudyAsset[],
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
    bookId?: string | null,
    assetIds?: string[],
    assets?: StudyAsset[],
  ) => Promise<boolean>;
};

type NoteScope = "all" | "book" | "category" | "unlinked";
type NoteTab = "active" | "archive";

function getDueText(note: StudyNote, today: string): string | null {
  if (!note.dueDate) return null;
  const days = daysUntil(today, note.dueDate);
  if (days < 0) return `逾期 ${Math.abs(days)} 天`;
  if (days === 0) return "今天截止";
  return `${days} 天后`;
}

function sortNotes(notes: StudyNote[], today: string): StudyNote[] {
  return notes.slice().sort((a, b) => {
    if (Boolean(a.isDone) !== Boolean(b.isDone)) return a.isDone ? 1 : -1;
    if (a.dueDate && b.dueDate) return daysUntil(today, a.dueDate) - daysUntil(today, b.dueDate);
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function getBookCategory(book: AppData["books"][number] | null): string {
  return book?.category?.trim() || "未分类";
}

function NoteForm({
  data,
  note,
  initialBookId = null,
  onCancel,
  onSubmit,
}: {
  data: AppData;
  note?: StudyNote;
  initialBookId?: string | null;
  onCancel: () => void;
  onSubmit: (
    title: string,
    body: string,
    colorIndex: number,
    dueDate: string | null,
    bookId: string | null,
    keptAssetIds: string[],
    assets: StudyAsset[],
  ) => Promise<boolean>;
}) {
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [colorIndex, setColorIndex] = useState(note?.colorIndex ?? 0);
  const [dueDate, setDueDate] = useState(note?.dueDate ?? "");
  const [bookId, setBookId] = useState(note?.bookId ?? initialBookId ?? "");
  const [keptAssetIds, setKeptAssetIds] = useState(
    note?.assetIds.filter((assetId) => assetsById.has(assetId)) ?? [],
  );
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(
    null,
  );
  const {
    draftImages,
    draftImageError,
    appendFiles,
    handlePaste,
    removeDraftImage,
    clearDraftImages,
  } = useDraftImages();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!title.trim() && !body.trim() && keptAssetIds.length === 0 && draftImages.length === 0) {
      setError("写一点内容，或至少保留一张图片。");
      return;
    }
    setIsUploading(true);
    setUploadProgress(
      draftImages.length > 0 ? { completed: 0, total: draftImages.length } : null,
    );
    let uploadedAssets: StudyAsset[] = [];
    try {
      uploadedAssets = await uploadStudyAssets(
        draftImages.map((image) => image.file),
        (completed, total) => setUploadProgress({ completed, total }),
      );
      const saved = await onSubmit(
        title,
        body,
        colorIndex,
        dueDate || null,
        bookId || null,
        keptAssetIds,
        uploadedAssets,
      );
      if (saved) {
        clearDraftImages();
      } else {
        await rollbackStudyAssets(uploadedAssets);
        setError("保存失败，请检查输入后重试。");
      }
    } catch (uploadError) {
      await rollbackStudyAssets(uploadedAssets);
      setError(uploadError instanceof Error ? uploadError.message : "图片上传失败，请重试。");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  }

  return (
    <form
      className="rounded-2xl border border-blue-100 bg-white p-4 shadow-soft"
      onPaste={handlePaste}
      onSubmit={submit}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-950">
            {note ? "编辑笔记" : "写一条笔记"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            支持 Markdown、可点击链接和图片附件。
          </p>
        </div>
        <button
          aria-label="关闭笔记表单"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          onClick={onCancel}
          type="button"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          标题
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name={note ? "note-edit-title" : "note-title"}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：本周复盘…"
            value={title}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          关联书籍
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name={note ? "note-edit-book" : "note-book"}
            onChange={(event) => setBookId(event.target.value)}
            value={bookId}
          >
            <option value="">不关联</option>
            {data.books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.category ? `${book.category} · ${book.title}` : book.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="block text-sm font-medium text-slate-700">
          截止日
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name={note ? "note-edit-due" : "note-due"}
            onChange={(event) => setDueDate(event.target.value)}
            type="date"
            value={dueDate}
          />
        </label>
        <div className="text-sm font-medium text-slate-700">
          颜色
          <div className="mt-2 flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2">
            {NOTE_COLORS.map((color, index) => (
              <button
                aria-label={`选择${color.name}颜色`}
                className={`h-6 w-6 rounded-md border transition-[box-shadow,transform] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  colorIndex === index ? "ring-2 ring-slate-500 ring-offset-1" : ""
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

      <label className="mt-3 block text-sm font-medium text-slate-700">
        正文
        <textarea
          autoComplete="off"
          className="mt-2 min-h-[130px] w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
          name={note ? "note-edit-body" : "note-body"}
          onChange={(event) => setBody(event.target.value)}
          placeholder="支持 Markdown：# 标题、- 清单、**重点**、链接 /books/…"
          value={body}
        />
      </label>

      <div className="mt-2 flex justify-end">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          onClick={() => setPreview((value) => !value)}
          type="button"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          {preview ? "继续编辑" : "预览 Markdown"}
        </button>
      </div>

      {preview ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2">
          <MarkdownText text={body || "还没有正文。"} />
        </div>
      ) : null}

      {keptAssetIds.length > 0 ? (
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-slate-500">已保存图片</div>
          <div className="max-h-72 overflow-y-auto pr-1">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {keptAssetIds.map((assetId) => {
                const asset = assetsById.get(assetId);
                if (!asset) return null;
                return (
                  <div
                    className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
                    key={assetId}
                  >
                    <a
                      aria-label={`打开 ${asset.originalName}`}
                      className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                      href={assetUrl(asset.id, "original")}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <img
                        alt={asset.originalName}
                        className="h-full w-full object-cover"
                        decoding="async"
                        height={144}
                        loading="lazy"
                        src={assetUrl(asset.id, "thumb")}
                        width={144}
                      />
                    </a>
                    <button
                      aria-label={`移除 ${asset.originalName}`}
                      className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      onClick={() =>
                        setKeptAssetIds((current) => current.filter((id) => id !== assetId))
                      }
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <ImageDraftInput
          draftImages={draftImages}
          error={draftImageError}
          name={note ? "note-edit-images" : "note-images"}
          onAddFiles={appendFiles}
          onRemove={removeDraftImage}
        />
      </div>

      {error ? (
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-950 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          disabled={isUploading}
          type="submit"
        >
          {isUploading ? (
            <Paperclip className="h-4 w-4 animate-pulse" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {isUploading && uploadProgress && uploadProgress.completed < uploadProgress.total
            ? `正在上传 ${uploadProgress.completed}/${uploadProgress.total}…`
            : isUploading
              ? "正在保存…"
              : "保存笔记"}
        </button>
        <button
          className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          onClick={onCancel}
          type="button"
        >
          取消
        </button>
      </div>
    </form>
  );
}

export const NotesPanel = memo(function NotesPanel({
  data,
  initialBookId = null,
  initialCategory = null,
  initialCompose = false,
  onNavigate,
  onAddNote,
  onDeleteNote,
  onToggleDone,
  onArchiveNote,
  onUnarchiveNote,
  onUpdateNote,
}: Props) {
  const today = todayString();
  const [tab, setTab] = useState<NoteTab>("active");
  const [scope, setScope] = useState<NoteScope>(
    initialBookId ? "book" : initialCategory ? "category" : "all",
  );
  const [selectedBookId, setSelectedBookId] = useState(initialBookId ?? "");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory ?? "");
  const [composing, setComposing] = useState(initialCompose);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const booksById = useMemo(() => new Map(data.books.map((book) => [book.id, book])), [data.books]);
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );
  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const book of data.books) set.add(getBookCategory(book));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "zh"));
  }, [data.books]);

  useEffect(() => {
    if (initialBookId) {
      setScope("book");
      setSelectedBookId(initialBookId);
    } else if (initialCategory) {
      setScope("category");
      setSelectedCategory(initialCategory);
    }
  }, [initialBookId, initialCategory]);

  useEffect(() => {
    if (initialCompose) setComposing(true);
  }, [initialCompose]);

  const activeNotes = useMemo(
    () => data.notes.filter((note) => !note.isArchived),
    [data.notes],
  );
  const archivedNotes = useMemo(
    () => data.notes.filter((note) => note.isArchived),
    [data.notes],
  );

  const filteredNotes = useMemo(() => {
    const base = tab === "archive" ? archivedNotes : activeNotes;
    const filtered = base.filter((note) => {
      if (scope === "unlinked") return !note.bookId;
      if (scope === "book") return selectedBookId ? note.bookId === selectedBookId : true;
      if (scope === "category") {
        if (!selectedCategory) return true;
        if (!note.bookId) return false;
        const book = note.bookId ? booksById.get(note.bookId) ?? null : null;
        return getBookCategory(book) === selectedCategory;
      }
      return true;
    });
    return sortNotes(filtered, today);
  }, [activeNotes, archivedNotes, booksById, scope, selectedBookId, selectedCategory, tab, today]);

  const exportScopeLabel = useMemo(() => {
    let rangeLabel = "全部笔记";
    if (scope === "unlinked") rangeLabel = "未关联";
    if (scope === "book") rangeLabel = booksById.get(selectedBookId)?.title ?? "全部书籍";
    if (scope === "category") rangeLabel = selectedCategory || "全部分类";
    return `${tab === "active" ? "主列表" : "归档"}-${rangeLabel}`;
  }, [booksById, scope, selectedBookId, selectedCategory, tab]);

  const dueCount = activeNotes.filter((note) => {
    if (note.isDone || !note.dueDate) return false;
    return daysUntil(today, note.dueDate) <= 3;
  }).length;

  function resetRouteForScope(nextScope: NoteScope, value?: string) {
    if (nextScope === "book") {
      onNavigate(buildHref("notes", { bookId: value || selectedBookId || null }));
    } else if (nextScope === "category") {
      onNavigate(buildHref("notes", { category: value || selectedCategory || null }));
    } else {
      onNavigate(buildHref("notes"));
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-soft">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-soft">
            <StickyNote className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-950">便签 / 书籍笔记</h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              写整体复习调整，也可以关联到单本书；正文支持 Markdown 和可点击链接。
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dueCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
              <AlarmClock className="h-3 w-3" aria-hidden="true" />
              {dueCount} 项临近
            </span>
          ) : null}
          <button
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            disabled={filteredNotes.length === 0}
            onClick={() =>
              downloadNotesMarkdown({
                notes: filteredNotes,
                books: data.books,
                assets: data.studyAssets,
                baseUrl: window.location.href,
                scopeLabel: exportScopeLabel,
                exportedAt: new Date(),
                exportDate: today,
              })
            }
            type="button"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            导出 MD
          </button>
          {!composing && tab === "active" ? (
            <button
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              onClick={() => setComposing(true)}
              type="button"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              写笔记
            </button>
          ) : null}
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          {(["active", "archive"] as const).map((item) => (
            <button
              className={`rounded-md px-3 py-1.5 transition ${
                tab === item ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"
              }`}
              key={item}
              onClick={() => setTab(item)}
              type="button"
            >
              {item === "active" ? "主列表" : "归档"}
              <span className="ml-1 tabular-nums">
                {item === "active" ? activeNotes.length : archivedNotes.length}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="筛选便签范围"
            autoComplete="off"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
            name="note-scope"
            onChange={(event) => {
              const nextScope = event.target.value as NoteScope;
              setScope(nextScope);
              resetRouteForScope(nextScope);
            }}
            value={scope}
          >
            <option value="all">全部笔记</option>
            <option value="book">按书籍</option>
            <option value="category">按分类</option>
            <option value="unlinked">未关联</option>
          </select>
          {scope === "book" ? (
            <select
              aria-label="选择书籍"
              autoComplete="off"
              className="h-9 min-w-[180px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
              name="note-book-filter"
              onChange={(event) => {
                setSelectedBookId(event.target.value);
                resetRouteForScope("book", event.target.value);
              }}
              value={selectedBookId}
            >
              <option value="">全部书籍</option>
              {data.books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.category ? `${book.category} · ${book.title}` : book.title}
                </option>
              ))}
            </select>
          ) : null}
          {scope === "category" ? (
            <select
              aria-label="选择分类"
              autoComplete="off"
              className="h-9 min-w-[160px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
              name="note-category-filter"
              onChange={(event) => {
                setSelectedCategory(event.target.value);
                resetRouteForScope("category", event.target.value);
              }}
              value={selectedCategory}
            >
              <option value="">全部分类</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {tab === "active" && composing ? (
        <div className="mt-4">
          <NoteForm
            data={data}
            initialBookId={scope === "book" ? selectedBookId : initialBookId}
            onCancel={() => setComposing(false)}
            onSubmit={async (title, body, colorIndex, dueDate, bookId, _keptAssetIds, assets) => {
              const saved = await onAddNote(title, body, colorIndex, dueDate, bookId, assets);
              if (saved) setComposing(false);
              return saved;
            }}
          />
        </div>
      ) : null}

      {filteredNotes.length > 0 ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {filteredNotes.map((note) => {
            const color = NOTE_COLORS[note.colorIndex % NOTE_COLORS.length];
            const book = note.bookId ? booksById.get(note.bookId) ?? null : null;
            const bookColor = book ? getBookColor(book) : null;
            const dueText = getDueText(note, today);
            const isEditing = editingNoteId === note.id;
            const isArchived = Boolean(note.isArchived);
            const isDone = Boolean(note.isDone);

            if (isEditing) {
              return (
                <div className="lg:col-span-2" key={note.id}>
                  <NoteForm
                    data={data}
                    note={note}
                    onCancel={() => setEditingNoteId(null)}
                    onSubmit={async (
                      title,
                      body,
                      colorIndex,
                      dueDate,
                      bookId,
                      keptAssetIds,
                      assets,
                    ) => {
                      const saved = await onUpdateNote(
                        note.id,
                        title,
                        body,
                        colorIndex,
                        dueDate,
                        bookId,
                        keptAssetIds,
                        assets,
                      );
                      if (saved) setEditingNoteId(null);
                      return saved;
                    }}
                  />
                </div>
              );
            }

            return (
              <article
                className={`deferred-list-item float-card group relative flex min-h-[190px] flex-col overflow-hidden rounded-xl border bg-white p-4 shadow-soft transition-[transform,box-shadow,border-color,opacity] ${
                  isDone ? "opacity-65" : ""
                }`}
                key={note.id}
                style={{ borderColor: color.border }}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-0 h-full w-1"
                  style={{ backgroundColor: color.dot }}
                />
                <div className="flex items-start gap-2.5">
                  {note.dueDate && !isArchived ? (
                    <button
                      aria-label={isDone ? "标记为未完成" : "标记为已完成"}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        isDone
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-300 bg-white text-transparent hover:border-emerald-400 hover:bg-emerald-50"
                      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300`}
                      onClick={() => onToggleDone(note.id)}
                      type="button"
                    >
                      {isDone ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : null}
                    </button>
                  ) : (
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color.dot }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3
                      className={`truncate text-sm font-bold ${
                        isDone ? "text-slate-500 line-through" : "text-slate-950"
                      }`}
                      title={note.title}
                    >
                      {note.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {book && bookColor ? (
                        <a
                          className="inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                          href={buildBookHref(book.id)}
                          onClick={(event) => {
                            if (
                              event.defaultPrevented ||
                              event.button !== 0 ||
                              event.metaKey ||
                              event.ctrlKey ||
                              event.shiftKey ||
                              event.altKey
                            ) {
                              return;
                            }
                            event.preventDefault();
                            onNavigate(buildBookHref(book.id));
                          }}
                          style={{
                            backgroundColor: bookColor.soft,
                            borderColor: bookColor.border,
                            color: bookColor.text,
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: bookColor.solid }}
                          />
                          <span className="truncate">
                            {book.category ? `${book.category} · ${book.title}` : book.title}
                          </span>
                        </a>
                      ) : (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5">未关联</span>
                      )}
                      {dueText && note.dueDate ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                          <CalendarClock className="h-3 w-3" aria-hidden="true" />
                          {dueText} · {formatShortDate(note.dueDate)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {note.body ? (
                  <MarkdownText
                    className={`mt-3 line-clamp-6 ${isDone ? "text-slate-400" : ""}`}
                    onNavigate={onNavigate}
                    text={note.body}
                  />
                ) : null}

                {note.assetIds.length > 0 ? (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {note.assetIds.map((assetId) => {
                      const asset = assetsById.get(assetId);
                      if (!asset) return null;
                      return (
                        <a
                          aria-label={`打开 ${asset.originalName}`}
                          className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                          href={assetUrl(asset.id, "original")}
                          key={assetId}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          <img
                            alt={asset.originalName}
                            className="h-full w-full object-cover"
                            height={64}
                            loading="lazy"
                            src={assetUrl(asset.id, "thumb")}
                            width={64}
                          />
                        </a>
                      );
                    })}
                  </div>
                ) : null}

                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <span className="text-[10px] text-slate-400">
                    {isArchived
                      ? `${formatShortDate((note.archivedAt ?? note.updatedAt).slice(0, 10))} 归档`
                      : `${formatShortDate(note.updatedAt.slice(0, 10))} 更新`}
                  </span>
                  <div className="flex gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    {isArchived ? (
                      <button
                        aria-label="恢复便签"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                        onClick={() => onUnarchiveNote(note.id)}
                        type="button"
                      >
                        <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <>
                        <button
                          aria-label="编辑便签"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
                          onClick={() => setEditingNoteId(note.id)}
                          type="button"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          aria-label="归档便签"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
                          onClick={() => onArchiveNote(note.id)}
                          type="button"
                        >
                          <Archive className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button
                      aria-label="删除便签"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      onClick={() => onDeleteNote(note.id)}
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
          <StickyNote className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm text-slate-500">
            当前筛选下还没有笔记。
            {tab === "active" ? (
              <button
                className="ml-1 font-semibold text-blue-700 underline-offset-2 hover:underline"
                onClick={() => setComposing(true)}
                type="button"
              >
                写第一条
              </button>
            ) : null}
          </p>
        </div>
      )}
    </section>
  );
});
