import type { AppData, StudyNote } from "../types";
import { assetUrl } from "./assets";

const WINDOWS_INVALID_FILENAME_CHARACTERS = /[<>:"/\\|?*\u0000-\u001f]/g;

export type NotesExportOptions = {
  notes: readonly StudyNote[];
  books: AppData["books"];
  assets: AppData["studyAssets"];
  baseUrl: string;
  scopeLabel: string;
  exportedAt: Date;
  exportDate: string;
};

function escapeMarkdownInline(value: string): string {
  return value.replace(/([\\`*_[\]<>#])/g, "\\$1");
}

function escapeMarkdownAlt(value: string): string {
  return value.replace(/([\\[\]])/g, "\\$1");
}

function noteStatus(note: StudyNote): string {
  const status = [note.isArchived ? "已归档" : "主列表"];
  if (note.dueDate) status.push(note.isDone ? "已完成" : "未完成");
  return status.join(" · ");
}

function appendNote(
  lines: string[],
  note: StudyNote,
  assetsById: Map<string, AppData["studyAssets"][number]>,
  baseUrl: string,
  headingLevel: 3 | 4,
) {
  const heading = "#".repeat(headingLevel);
  lines.push(`${heading} ${escapeMarkdownInline(note.title.trim() || "无标题笔记")}`, "");
  lines.push(`- 状态：${noteStatus(note)}`);
  lines.push(`- 截止日：${note.dueDate || "无"}`);
  lines.push(`- 创建于：${note.createdAt}`);
  lines.push(`- 更新于：${note.updatedAt}`);
  if (note.archivedAt) lines.push(`- 归档于：${note.archivedAt}`);
  lines.push("", `${heading}# 正文（原始 Markdown）`, "");
  lines.push(note.body || "（无正文）", "");

  if (note.assetIds.length > 0) {
    lines.push(`${heading}# 附件`, "");
    for (const assetId of note.assetIds) {
      const asset = assetsById.get(assetId);
      if (!asset) {
        lines.push(`- 附件缺失：\`${assetId.replace(/`/g, "\\`")}\``);
        continue;
      }
      const url = new URL(assetUrl(asset.id, "original"), baseUrl).href;
      lines.push(`![${escapeMarkdownAlt(asset.originalName)}](${url})`);
    }
    lines.push("");
  }
}

export function buildNotesMarkdown(options: NotesExportOptions): string {
  const { assets, baseUrl, books, exportedAt, notes, scopeLabel } = options;
  const booksById = new Map(books.map((book) => [book.id, book]));
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
  const grouped = new Map<string, Map<string, StudyNote[]>>();
  const unlinked: StudyNote[] = [];

  for (const note of notes) {
    const book = note.bookId ? booksById.get(note.bookId) : null;
    if (!book) {
      unlinked.push(note);
      continue;
    }
    const category = (book.category ?? "").trim() || "未分类";
    const booksInCategory = grouped.get(category) ?? new Map<string, StudyNote[]>();
    const bookNotes = booksInCategory.get(book.id) ?? [];
    bookNotes.push(note);
    booksInCategory.set(book.id, bookNotes);
    grouped.set(category, booksInCategory);
  }

  const lines = [
    "# 读书笔记",
    "",
    `> 导出范围：${scopeLabel}`,
    `> 导出时间：${exportedAt.toISOString()}`,
    "> 附件图片使用当前服务的绝对原图链接；服务关闭或地址变化后，链接可能无法访问。",
    "",
  ];

  const categories = Array.from(grouped.entries()).sort(([left], [right]) =>
    left.localeCompare(right, "zh-CN"),
  );
  for (const [category, bookGroups] of categories) {
    lines.push(`## ${escapeMarkdownInline(category)}`, "");
    const sortedBooks = Array.from(bookGroups.entries()).sort(([leftId], [rightId]) => {
      const leftTitle = booksById.get(leftId)?.title ?? "";
      const rightTitle = booksById.get(rightId)?.title ?? "";
      return leftTitle.localeCompare(rightTitle, "zh-CN");
    });
    for (const [bookId, bookNotes] of sortedBooks) {
      const book = booksById.get(bookId);
      if (!book) continue;
      lines.push(`### ${escapeMarkdownInline(book.title)}`, "");
      for (const note of bookNotes) appendNote(lines, note, assetsById, baseUrl, 4);
    }
  }

  if (unlinked.length > 0) {
    lines.push("## 未关联", "");
    for (const note of unlinked) appendNote(lines, note, assetsById, baseUrl, 3);
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

export function buildNotesExportContent(options: NotesExportOptions): string {
  return `\uFEFF${buildNotesMarkdown(options)}`;
}

export function buildNotesExportFilename(scopeLabel: string, exportDate: string): string {
  const safeScope = scopeLabel
    .replace(WINDOWS_INVALID_FILENAME_CHARACTERS, "-")
    .replace(/-+/g, "-")
    .replace(/[. ]+$/g, "")
    .trim() || "当前筛选";
  const prefix = "读书笔记-";
  const suffix = `-${exportDate}.md`;
  return `${prefix}${safeScope.slice(0, 180 - prefix.length - suffix.length)}${suffix}`;
}

export function downloadNotesMarkdown(options: NotesExportOptions): string {
  const filename = buildNotesExportFilename(options.scopeLabel, options.exportDate);
  const blob = new Blob([buildNotesExportContent(options)], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return filename;
}
