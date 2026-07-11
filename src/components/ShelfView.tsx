import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Folder,
  StickyNote,
  TrendingUp,
} from "lucide-react";
import { memo, useMemo, useState } from "react";
import type { AppData, BookStats } from "../types";
import { AddBookPanel } from "./AddBookPanel";
import { BookCard } from "./BookCard";

const UNCATEGORIZED = "__uncategorized__";

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center shadow-soft backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-100 via-indigo-100 to-purple-100 text-blue-700 shadow-soft">
        <BookOpen className="h-8 w-8" />
      </div>
      <h2 className="mt-5 text-xl font-bold text-slate-950">先添加一本书或一个科目</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
        添加后，每天输入读到第几页，<span className="font-medium text-slate-700">时间轴</span>、
        <span className="font-medium text-slate-700">书架</span>和
        <span className="font-medium text-slate-700">日历</span>会自动同步预计完成日。
      </p>
    </div>
  );
}

/** 排序：有预测的按 completionDate 升序，无预测的按 updatedAt 倒序，已完成置后但同样按完成日。 */
function sortStats(list: BookStats[]): BookStats[] {
  return list.slice().sort((a, b) => {
    const aHas = a.completionDate !== null;
    const bHas = b.completionDate !== null;

    // 有预测的优先
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;

    if (aHas && bHas) {
      // 完成的放最后（按 completionDate 降序）；未完成按完成日升序
      if (a.isComplete !== b.isComplete) return a.isComplete ? 1 : -1;
      return (a.completionDate ?? "").localeCompare(b.completionDate ?? "");
    }

    // 都无预测：按 updatedAt 倒序（最近修改在前）
    return b.book.updatedAt.localeCompare(a.book.updatedAt);
  });
}

type Props = {
  data: AppData;
  stats: BookStats[];
  onAddBook: (
    title: string,
    totalPages: number,
    category?: string | null,
    deadline?: string | null,
  ) => Promise<boolean>;
  onSelectBook: (bookId: string) => void;
  onEditBook: (bookId: string) => void;
  onGoTimeline: () => void;
  onGoCalendar: () => void;
  onGoNotes: (category?: string | null) => void;
};

export const ShelfView = memo(function ShelfView({
  data,
  stats,
  onAddBook,
  onSelectBook,
  onEditBook,
  onGoTimeline,
  onGoCalendar,
  onGoNotes,
}: Props) {
  // 已有分类（用于自动补全）
  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const s of stats) {
      if (s.book.category && s.book.category.trim()) {
        set.add(s.book.category.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "zh"));
  }, [stats]);

  // 按分类分组
  const groups = useMemo(() => {
    const map = new Map<string, BookStats[]>();
    for (const s of stats) {
      const key = s.book.category && s.book.category.trim() ? s.book.category.trim() : UNCATEGORIZED;
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    // 每组内排序
    for (const [k, v] of map) {
      map.set(k, sortStats(v));
    }
    // 分类顺序：有名分类按拼音/字母，未分类放最后
    const entries = Array.from(map.entries()).sort(([a], [b]) => {
      if (a === UNCATEGORIZED) return 1;
      if (b === UNCATEGORIZED) return -1;
      return a.localeCompare(b, "zh");
    });
    return entries;
  }, [stats]);

  const notesByCategory = useMemo(() => {
    const booksById = new Map(data.books.map((book) => [book.id, book]));
    const map = new Map<string, typeof data.notes>();
    for (const note of data.notes) {
      if (note.isArchived || !note.bookId) continue;
      const book = booksById.get(note.bookId);
      const key = book?.category && book.category.trim() ? book.category.trim() : UNCATEGORIZED;
      const list = map.get(key) ?? [];
      list.push(note);
      map.set(key, list);
    }
    for (const [key, value] of map) {
      map.set(
        key,
        value.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
      );
    }
    return map;
  }, [data.books, data.notes]);

  // 折叠状态：默认全部展开
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  function toggle(group: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700" />
            <BookMarked className="h-6 w-6 text-emerald-600" />
            书架
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            管理书籍和科目，每天录入页码自动预测完成日。同分类的书会自动分组。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/60 hover:text-violet-700"
            onClick={onGoTimeline}
            type="button"
          >
            <TrendingUp className="h-4 w-4" />
            看时间轴
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </button>
          <button
            className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
            onClick={onGoCalendar}
            type="button"
          >
            <CalendarDays className="h-4 w-4" />
            看日历
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </button>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <h2 className="text-lg font-bold tracking-tight text-slate-950">书架总览</h2>
          <div className="rounded-md bg-white/80 px-3 py-1.5 text-sm text-slate-600 shadow-sm">
            {stats.length > 0 ? (
              <>
                <span className="font-bold text-slate-900">{stats.length}</span>
                <span className="ml-1 text-slate-500">
                  个学习项目 · {existingCategories.length} 个分类
                </span>
              </>
            ) : (
              "先添加第一个学习项目"
            )}
          </div>
        </div>

        <AddBookPanel
          defaultOpen={stats.length === 0}
          existingCategories={existingCategories}
          onAddBook={onAddBook}
        />

        {stats.length > 0 ? (
          <div className="space-y-4">
            {groups.map(([groupKey, items]) => {
              const isUncat = groupKey === UNCATEGORIZED;
              const label = isUncat ? "未分类" : groupKey;
              const isCollapsed = collapsed.has(groupKey);
              const groupNotes = notesByCategory.get(groupKey) ?? [];
              const totalPercent = Math.round(
                items.reduce((acc, s) => acc + s.progressPercent, 0) / items.length,
              );
              return (
                <div
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white/80 shadow-soft backdrop-blur-sm"
                  key={groupKey}
                >
                  <button
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
                    onClick={() => toggle(groupKey)}
                    type="button"
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        isUncat
                          ? "bg-slate-100 text-slate-500"
                          : "bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700"
                      }`}
                    >
                      <Folder className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`truncate text-sm font-bold ${
                            isUncat ? "text-slate-600" : "text-slate-950"
                          }`}
                        >
                          {label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                          {items.length}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        平均进度 {totalPercent}%
                        {groupNotes.length > 0 ? (
                          <span className="ml-2 inline-flex items-center gap-1 text-indigo-600">
                            <StickyNote className="h-3 w-3" aria-hidden="true" />
                            {groupNotes.length} 条笔记
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isCollapsed ? "" : "rotate-180"
                      }`}
                    />
                  </button>

                  {!isCollapsed ? (
                    <div className="space-y-2 border-t border-slate-100 bg-slate-50/30 p-3">
                      {groupNotes.length > 0 ? (
                        <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                              分类笔记
                            </div>
                            <button
                              className="text-xs font-semibold text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                              onClick={() => onGoNotes(isUncat ? "未分类" : groupKey)}
                              type="button"
                            >
                              查看更多
                            </button>
                          </div>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {groupNotes.slice(0, 2).map((note) => (
                              <button
                                className="min-w-0 rounded-md bg-white/80 px-2 py-1.5 text-left text-xs transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                                key={note.id}
                                onClick={() => onGoNotes(isUncat ? "未分类" : groupKey)}
                                type="button"
                              >
                                <div className="truncate font-semibold text-slate-900">
                                  {note.title}
                                </div>
                                {note.body ? (
                                  <div className="mt-0.5 truncate text-slate-500">
                                    {note.body}
                                  </div>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      {items.map((item) => (
                        <BookCard
                          key={item.book.id}
                          stats={item}
                          onEdit={onEditBook}
                          onOpen={onSelectBook}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState />
        )}
      </section>
    </div>
  );
});
