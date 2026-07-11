import { describe, expect, it } from "vitest";
import type { AppData, StudyNote } from "../types";
import {
  buildNotesExportContent,
  buildNotesExportFilename,
  buildNotesMarkdown,
  type NotesExportOptions,
} from "./notes-export";

const books: AppData["books"] = [
  {
    id: "book-math",
    title: "高等数学",
    totalPages: 500,
    colorIndex: 0,
    currentRound: 1,
    category: "数学",
    predictionPaused: false,
    timelineHidden: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "book-english",
    title: "英语阅读",
    totalPages: 300,
    colorIndex: 1,
    currentRound: 1,
    category: "英语",
    predictionPaused: false,
    timelineHidden: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const assets: AppData["studyAssets"] = [
  {
    id: "asset-1",
    originalName: "公式[草稿].png",
    mimeType: "image/png",
    size: 100,
    extension: "png",
    originalPath: "asset-1.png",
    thumbPath: "asset-1.thumb.jpg",
    createdAt: "2026-07-01T00:00:00.000Z",
  },
];

function note(overrides: Partial<StudyNote> & Pick<StudyNote, "id" | "title">): StudyNote {
  const { id, title, ...rest } = overrides;
  return {
    id,
    title,
    body: "",
    colorIndex: 0,
    bookId: null,
    assetIds: [],
    dueDate: null,
    isDone: false,
    isArchived: false,
    archivedAt: null,
    createdAt: "2026-07-01T01:02:03.000Z",
    updatedAt: "2026-07-09T04:05:06.000Z",
    ...rest,
  };
}

function options(notes: StudyNote[]): NotesExportOptions {
  return {
    notes,
    books,
    assets,
    baseUrl: "https://reader.example/app/notes",
    scopeLabel: "主列表-全部笔记",
    exportedAt: new Date("2026-07-10T08:00:00.000Z"),
    exportDate: "2026-07-10",
  };
}

describe("notes export", () => {
  it("按分类和书籍分组，并把未关联笔记放在最后", () => {
    const markdown = buildNotesMarkdown(
      options([
        note({ id: "math-2", title: "数学第二条", bookId: "book-math" }),
        note({ id: "unlinked", title: "整体复盘" }),
        note({ id: "english", title: "英语笔记", bookId: "book-english" }),
        note({ id: "math-1", title: "数学第一条", bookId: "book-math" }),
      ]),
    );

    expect(markdown.indexOf("## 数学")).toBeLessThan(markdown.indexOf("## 英语"));
    expect(markdown.indexOf("#### 数学第二条")).toBeLessThan(
      markdown.indexOf("#### 数学第一条"),
    );
    expect(markdown.indexOf("## 未关联")).toBeGreaterThan(markdown.indexOf("## 英语"));
  });

  it("保留原始 Markdown，并导出状态、日期和绝对附件链接", () => {
    const markdown = buildNotesMarkdown(
      options([
        note({
          id: "detailed",
          title: "阶段复习",
          body: "## 原始标题\n- [ ] 保留这个清单",
          bookId: "book-math",
          assetIds: ["asset-1", "missing-asset"],
          dueDate: "2026-07-20",
          isDone: true,
        }),
      ]),
    );

    expect(markdown).toContain("- 状态：主列表 · 已完成");
    expect(markdown).toContain("- 截止日：2026-07-20");
    expect(markdown).toContain("- 更新于：2026-07-09T04:05:06.000Z");
    expect(markdown).toContain("## 原始标题\n- [ ] 保留这个清单");
    expect(markdown).toContain(
      "![公式\\[草稿\\].png](https://reader.example/api/assets/asset-1/original)",
    );
    expect(markdown).toContain("- 附件缺失：`missing-asset`");
    expect(markdown).toContain("服务关闭或地址变化后，链接可能无法访问");
  });

  it("添加 UTF-8 BOM 并清理 Windows 文件名非法字符", () => {
    const content = buildNotesExportContent(options([]));
    expect(content.charCodeAt(0)).toBe(0xfeff);
    expect(buildNotesExportFilename('归档:数学/英语*?"<>|', "2026-07-10")).toBe(
      "读书笔记-归档-数学-英语--2026-07-10.md",
    );
  });
});
