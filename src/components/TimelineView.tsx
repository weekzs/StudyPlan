import { ArrowRight, BookMarked, EyeOff, RotateCcw, TrendingUp } from "lucide-react";
import { memo, useMemo, useState, type MouseEvent } from "react";
import type { BookStats, ExamCountdown, ProgressEntry } from "../types";
import { buildHref } from "../lib/router";
import { getBookColor } from "../lib/progress";
import {
  UNCATEGORIZED_CATEGORY,
  TIMELINE_PREDICTION_OPTIONS,
  filterTimelineStatsByCategory,
  getBookCategoryKey,
  type TimelinePredictionWindow,
} from "../lib/timeline";
import { AddBookPanel } from "./AddBookPanel";
import { ProgressTimeline } from "./ProgressTimeline";
import { BookIdentity } from "./BookIdentity";

type Props = {
  stats: BookStats[];
  entries: ProgressEntry[];
  today: string;
  examCountdown: ExamCountdown;
  categories: string[];
  activeCategory: string | null;
  predictionWindow: TimelinePredictionWindow;
  onSelectBook: (bookId: string) => void;
  onGoShelf: () => void;
  onCategoryChange: (category: string | null) => void;
  onPredictionChange: (window: TimelinePredictionWindow) => void;
  onAddBook: (
    title: string,
    totalPages: number,
    category?: string | null,
    deadline?: string | null,
  ) => Promise<boolean>;
  onSetTimelineHidden: (bookId: string, hidden: boolean) => Promise<boolean>;
};

export const TimelineView = memo(function TimelineView({
  stats,
  entries,
  today,
  examCountdown,
  categories,
  activeCategory,
  predictionWindow,
  onSelectBook,
  onGoShelf,
  onCategoryChange,
  onPredictionChange,
  onAddBook,
  onSetTimelineHidden,
}: Props) {
  const [showHidden, setShowHidden] = useState(false);
  const mainStats = useMemo(
    () => stats.filter((item) => !item.book.timelineHidden),
    [stats],
  );
  const hiddenStats = useMemo(
    () => stats.filter((item) => item.book.timelineHidden),
    [stats],
  );
  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of mainStats) {
      const key = getBookCategoryKey(item.book);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const hasUncategorized = stats.some(
      (item) => getBookCategoryKey(item.book) === UNCATEGORIZED_CATEGORY,
    );
    return [
      { key: null, label: "全部", count: mainStats.length },
      ...categories.map((category) => ({
        key: category,
        label: category,
        count: counts.get(category) ?? 0,
      })),
      ...(hasUncategorized
        ? [
            {
              key: UNCATEGORIZED_CATEGORY,
              label: "未分类",
              count: counts.get(UNCATEGORIZED_CATEGORY) ?? 0,
            },
          ]
        : []),
    ];
  }, [categories, mainStats, stats]);
  const visibleStats = useMemo(
    () => filterTimelineStatsByCategory(mainStats, activeCategory),
    [activeCategory, mainStats],
  );
  const activeCategoryLabel =
    activeCategory === UNCATEGORIZED_CATEGORY ? "未分类" : activeCategory;
  const isCategoryLocked = activeCategory !== null;

  function handleFilterClick(
    event: MouseEvent<HTMLAnchorElement>,
    category: string | null,
  ) {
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
    onCategoryChange(category);
  }

  function handlePredictionClick(
    event: MouseEvent<HTMLAnchorElement>,
    window: TimelinePredictionWindow,
  ) {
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
    onPredictionChange(window);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-violet-500 to-purple-600" />
            <TrendingUp className="h-6 w-6 text-violet-600" />
            进度时间轴
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            选择预测周期后，按自然日均速度统一计算完成日期并排序。
          </p>
        </div>
        <button
          className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-700"
          onClick={onGoShelf}
          type="button"
        >
          <BookMarked className="h-4 w-4" />
          去书架
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </button>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {categoryOptions.map((option) => {
                const isActive = (activeCategory ?? null) === option.key;
                return (
                  <a
                    aria-current={isActive ? "page" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-[background-color,border-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                      isActive
                        ? "border-blue-200 bg-blue-50 text-blue-700 shadow-sm"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                    href={buildHref("timeline", {
                      category: option.key,
                      prediction: predictionWindow,
                    })}
                    key={option.key ?? "all"}
                    onClick={(event) => handleFilterClick(event, option.key)}
                  >
                    <span className="truncate">{option.label}</span>
                    <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-500">
                      {option.count}
                    </span>
                  </a>
                );
              })}
            </div>
            {hiddenStats.length > 0 ? (
              <button
                aria-expanded={showHidden}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-600 transition-[background-color,border-color,color,box-shadow] hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2"
                onClick={() => setShowHidden((value) => !value)}
                type="button"
              >
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                隐藏项目
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] tabular-nums text-slate-500">
                  {hiddenStats.length}
                </span>
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="mr-1 text-xs font-semibold text-slate-600">预测周期</span>
            <div
              aria-label="选择时间轴预测周期"
              className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1"
              role="group"
            >
              {TIMELINE_PREDICTION_OPTIONS.map((option) => {
                const isActive = predictionWindow === option.value;
                return (
                  <a
                    aria-current={isActive ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${
                      isActive
                        ? "bg-white text-violet-700 shadow-sm"
                        : "text-slate-600 hover:bg-white/70 hover:text-slate-950"
                    }`}
                    href={buildHref("timeline", {
                      category: activeCategory,
                      prediction: option.value,
                    })}
                    key={option.value}
                    onClick={(event) => handlePredictionClick(event, option.value)}
                    title={option.description}
                  >
                    {option.label}
                  </a>
                );
              })}
            </div>
            <span className="text-[11px] text-slate-500">
              {
                TIMELINE_PREDICTION_OPTIONS.find(
                  (option) => option.value === predictionWindow,
                )?.description
              }
            </span>
          </div>

          {showHidden && hiddenStats.length > 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-500">
                这些项目不进入时间轴主列表，可随时恢复。
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {hiddenStats.map((item) => {
                  const color = getBookColor(item.book);
                  return (
                    <div
                      className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
                      key={item.book.id}
                    >
                      <div className="min-w-0">
                        <BookIdentity
                          book={item.book}
                          completedRounds={item.completedRounds}
                          dotColor={color.solid}
                        />
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          当前 {item.currentPage} / {item.book.totalPages} 页
                        </p>
                      </div>
                      <button
                        aria-label={`恢复 ${item.book.title} 到时间轴`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                        onClick={() => onSetTimelineHidden(item.book.id, false)}
                        type="button"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        恢复
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-3 border-t border-slate-100 pt-3">
            <AddBookPanel
              categoryLocked={isCategoryLocked}
              collapsedDescription={
                isCategoryLocked
                  ? `新项目将直接加入“${activeCategoryLabel}”，保存后继续停留在时间轴。`
                  : "可选择任意分类，保存后继续停留在时间轴。"
              }
              collapsedTitle={
                isCategoryLocked
                  ? `添加到“${activeCategoryLabel}”`
                  : "添加时间轴项目"
              }
              existingCategories={categories}
              initialCategory={
                activeCategory && activeCategory !== UNCATEGORIZED_CATEGORY
                  ? activeCategory
                  : null
              }
              onAddBook={onAddBook}
            />
          </div>
        </section>

      {visibleStats.length > 0 ? (
        <ProgressTimeline
          stats={visibleStats}
          entries={entries}
          examCountdown={examCountdown}
          predictionWindow={predictionWindow}
          today={today}
          onSelectBook={onSelectBook}
        />
      ) : mainStats.length > 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center shadow-soft backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 shadow-soft">
            <TrendingUp className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-950">这个分类暂无时间轴项目</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            切换到“全部”或去书架调整书籍分类。
          </p>
        </div>
      ) : stats.length > 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center shadow-soft backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 shadow-soft">
            <EyeOff className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-950">主时间轴项目已全部隐藏</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            展开上方“隐藏项目”可以恢复某本书；隐藏不会影响书架、笔记和学习足迹。
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center shadow-soft backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 text-violet-700 shadow-soft">
            <TrendingUp className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-950">还没有任何书可以排</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            使用上方“添加时间轴项目”，或到书架添加第一本书或科目。
          </p>
          <button
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
            onClick={onGoShelf}
            type="button"
          >
            去书架添加
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
});
