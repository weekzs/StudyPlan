import {
  Camera,
  Edit3,
  Filter,
  Images,
  ChevronLeft,
  ChevronRight,
  Link2,
  Trash2,
  X,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type MouseEvent } from "react";
import type { AppData, StudyRecord, StudyRecordProgress } from "../types";
import { assetUrl } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import {
  getActiveRecurringPlansForDate,
  getBookColor,
  getPlansForDate,
} from "../lib/progress";
import { buildBookHref } from "../lib/router";
import { MarkdownText } from "./MarkdownText";
import { RecordComposer } from "./RecordComposer";
import { StudyRecordEditForm } from "./StudyRecordEditForm";
import { AccessibleDialog } from "./AccessibleDialog";

type Props = {
  data: AppData;
  today: string;
  initialDate?: string | null;
  initialBookId?: string | null;
  onAddStudyRecord: (
    date: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assets: AppData["studyAssets"],
    progress?: StudyRecordProgress | null,
  ) => Promise<boolean>;
  onUpdateStudyRecord: (
    recordId: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assetIds?: string[],
    assets?: AppData["studyAssets"],
    progress?: StudyRecordProgress | null,
  ) => Promise<boolean>;
  onDeleteStudyRecord: (recordId: string) => void;
  onNavigate: (href: string) => void;
};

function getPlanLabel(data: AppData, record: StudyRecord): string | null {
  if (record.dailyPlanId) {
    const plan = data.dailyPlans.find((item) => item.id === record.dailyPlanId);
    return plan ? `计划：${plan.title}` : "计划：已删除";
  }
  if (record.recurringPlanId) {
    const plan = data.recurringPlans.find((item) => item.id === record.recurringPlanId);
    return plan ? `习惯：${plan.title}` : "习惯：已删除";
  }
  return null;
}

export const RecordsView = memo(function RecordsView({
  data,
  today,
  initialDate = null,
  initialBookId = null,
  onAddStudyRecord,
  onUpdateStudyRecord,
  onDeleteStudyRecord,
  onNavigate,
}: Props) {
  const [filterDate, setFilterDate] = useState(initialDate ?? "");
  const [filterBookId, setFilterBookId] = useState(initialBookId ?? "");
  const [onlyWithImages, setOnlyWithImages] = useState(false);
  const [previewAssetId, setPreviewAssetId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialDate) setFilterDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    setFilterBookId(initialBookId ?? "");
  }, [initialBookId]);

  const booksById = useMemo(() => new Map(data.books.map((book) => [book.id, book])), [data.books]);
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );

  const filteredRecords = useMemo(() => {
    return data.studyRecords
      .filter((record) => (filterDate ? record.date === filterDate : true))
      .filter((record) => (filterBookId ? record.bookId === filterBookId : true))
      .filter((record) => (onlyWithImages ? record.assetIds.length > 0 : true))
      .slice()
      .sort((left, right) => {
        if (left.date !== right.date) return right.date.localeCompare(left.date);
        return right.createdAt.localeCompare(left.createdAt);
      });
  }, [data.studyRecords, filterBookId, filterDate, onlyWithImages]);

  const groupedRecords = useMemo(() => {
    const groups = new Map<string, StudyRecord[]>();
    for (const record of filteredRecords) {
      const list = groups.get(record.date) ?? [];
      list.push(record);
      groups.set(record.date, list);
    }
    return Array.from(groups.entries());
  }, [filteredRecords]);

  const titleSuggestions = useMemo(() => {
    const suggestionDate = filterDate || initialDate || today;
    const values = [
      ...data.studyRecords
        .slice()
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map((record) => record.title),
      ...getPlansForDate(data.dailyPlans, suggestionDate).map((plan) => plan.title),
      ...getActiveRecurringPlansForDate(data.recurringPlans, suggestionDate).map(
        (plan) => plan.title,
      ),
    ];
    return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).slice(0, 30);
  }, [data.dailyPlans, data.recurringPlans, data.studyRecords, filterDate, initialDate, today]);

  const previewAssetIds = useMemo(
    () =>
      filteredRecords
        .flatMap((record) => record.assetIds)
        .filter((assetId) => assetsById.has(assetId)),
    [assetsById, filteredRecords],
  );
  const previewIndex = previewAssetId ? previewAssetIds.indexOf(previewAssetId) : -1;
  const previewAsset = previewAssetId ? assetsById.get(previewAssetId) ?? null : null;

  function showPreviewAt(index: number) {
    if (previewAssetIds.length === 0) return;
    const normalizedIndex = (index + previewAssetIds.length) % previewAssetIds.length;
    setPreviewAssetId(previewAssetIds[normalizedIndex]);
  }

  useEffect(() => {
    if (!previewAsset) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showPreviewAt(previewIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        showPreviewAt(previewIndex + 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [previewAsset, previewIndex, previewAssetIds]);

  function handleBookLink(event: MouseEvent<HTMLAnchorElement>, href: string) {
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
    onNavigate(href);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
            <Camera className="h-6 w-6 text-blue-600" aria-hidden="true" />
            学习足迹
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            保存每天的截图、照片和备注；可按日期、书籍和计划整理到 Docker 数据卷里。
          </p>
        </div>
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          图片和 JSON 均保存到 Docker volume
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,430px)_1fr]">
        <section className="float-card rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Images className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-semibold text-slate-950">添加学习足迹</h2>
              <p className="text-xs text-slate-500">支持选择、拖拽和 Ctrl+V 粘贴图片。</p>
            </div>
          </div>
          <div className="mt-5">
            <RecordComposer
              data={data}
              date={initialDate ?? today}
              initialBookId={initialBookId}
              onAddStudyRecord={onAddStudyRecord}
              onSaved={(date, bookId) => {
                setFilterDate(date);
                if (bookId) setFilterBookId(bookId);
              }}
              titleSuggestions={titleSuggestions}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">足迹流</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                共 {filteredRecords.length} 条，按日期倒序展示。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                筛选
              </span>
              <label>
                <span className="sr-only">筛选日期</span>
                <input
                  autoComplete="off"
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
                  name="study-trail-filter-date"
                  onChange={(event) => setFilterDate(event.target.value)}
                  type="date"
                  value={filterDate}
                />
              </label>
              <label>
                <span className="sr-only">筛选书籍</span>
                <select
                  autoComplete="off"
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-100"
                  name="study-trail-filter-book"
                  onChange={(event) => setFilterBookId(event.target.value)}
                  value={filterBookId}
                >
                  <option value="">全部书籍</option>
                  {data.books.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-700">
                <input
                  checked={onlyWithImages}
                  name="study-trail-filter-images"
                  onChange={(event) => setOnlyWithImages(event.target.checked)}
                  type="checkbox"
                />
                有图片
              </label>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {groupedRecords.length > 0 ? (
              groupedRecords.map(([date, records]) => (
                <div key={date}>
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-950">
                    {formatShortDate(date)}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                      {records.length} 条
                    </span>
                  </div>
                  <div className="space-y-3">
                    {records.map((record) => {
                      const linkedBook = record.bookId ? booksById.get(record.bookId) ?? null : null;
                      const color = linkedBook ? getBookColor(linkedBook) : null;
                      const isEditing = editingId === record.id;
                      const label = getPlanLabel(data, record);

                      return (
                        <article
                          className="deferred-list-item rounded-xl border border-slate-200 bg-slate-50/50 p-3 transition-colors hover:border-slate-300 hover:bg-white"
                          key={record.id}
                        >
                          {isEditing ? (
                            <StudyRecordEditForm
                              assetsById={assetsById}
                              data={data}
                              onCancel={() => setEditingId(null)}
                              onPreviewAsset={setPreviewAssetId}
                              onSave={async (...args) => {
                                const saved = await onUpdateStudyRecord(...args);
                                if (saved) setEditingId(null);
                                return saved;
                              }}
                              record={record}
                              titleSuggestions={titleSuggestions}
                            />
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm font-bold text-slate-950">
                                    {record.title}
                                  </h3>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                    {linkedBook && color ? (
                                      <a
                                        className="inline-flex min-w-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
                                        href={buildBookHref(linkedBook.id)}
                                        onClick={(event) =>
                                          handleBookLink(event, buildBookHref(linkedBook.id))
                                        }
                                        style={{
                                          backgroundColor: color.soft,
                                          borderColor: color.border,
                                          color: color.text,
                                        }}
                                      >
                                        <span
                                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                                          style={{ backgroundColor: color.solid }}
                                        />
                                        <span className="truncate">{linkedBook.title}</span>
                                      </a>
                                    ) : (
                                      <span>未关联书籍</span>
                                    )}
                                    {label ? (
                                      <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-slate-500">
                                        <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{label}</span>
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                                <div className="flex shrink-0 gap-1">
                                  <button
                                    aria-label="编辑学习足迹"
                                    className="touch-target flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-200"
                                    onClick={() => setEditingId(record.id)}
                                    type="button"
                                  >
                                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                  <button
                                    aria-label="删除学习足迹"
                                    className="touch-target flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-200"
                                    onClick={() => onDeleteStudyRecord(record.id)}
                                    type="button"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                              {record.note ? (
                                <MarkdownText
                                  className="mt-2 text-sm leading-6 text-slate-600"
                                  onNavigate={onNavigate}
                                  text={record.note}
                                />
                              ) : null}
                              {record.assetIds.length > 0 ? (
                                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
                                  {record.assetIds.map((assetId) => {
                                    const asset = assetsById.get(assetId);
                                    if (!asset) return null;
                                    return (
                                      <button
                                        aria-label={`预览 ${asset.originalName}`}
                                        className="group aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                                        key={assetId}
                                        onClick={() => setPreviewAssetId(assetId)}
                                        type="button"
                                      >
                                        <img
                                          alt={asset.originalName}
                                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                          height={160}
                                          loading="lazy"
                                          src={assetUrl(asset.id, "thumb")}
                                          width={160}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                <Camera className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="mt-2 text-sm text-slate-500">还没有符合条件的学习足迹。</p>
              </div>
            )}
          </div>
        </section>
      </section>

      {previewAsset ? (
        <AccessibleDialog
          ariaLabel={`图片预览：${previewAsset.originalName}`}
          onClose={() => setPreviewAssetId(null)}
          overlayClassName="bg-slate-950/75"
          panelClassName="w-full max-w-5xl rounded-xl bg-white p-2 shadow-panel"
        >
          <figure className="relative m-0 flex min-h-0 flex-col items-center">
            <button
              aria-label="关闭预览"
              className="touch-target absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow-sm transition-colors hover:bg-white hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
              onClick={() => setPreviewAssetId(null)}
              type="button"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {previewAssetIds.length > 1 ? (
              <>
                <button
                  aria-label="上一张图片"
                  className="touch-target absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-sm transition hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
                  onClick={() => showPreviewAt(previewIndex - 1)}
                  type="button"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  aria-label="下一张图片"
                  className="touch-target absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-sm transition hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
                  onClick={() => showPreviewAt(previewIndex + 1)}
                  type="button"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <div
                  aria-live="polite"
                  className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-semibold tabular-nums text-white"
                >
                  {previewIndex + 1} / {previewAssetIds.length}
                </div>
              </>
            ) : null}
            <img
              alt={previewAsset.originalName}
              className="max-h-[calc(100dvh-3rem)] max-w-full rounded-lg object-contain"
              src={assetUrl(previewAsset.id, "original")}
            />
            <figcaption className="sr-only">{previewAsset.originalName}</figcaption>
          </figure>
        </AccessibleDialog>
      ) : null}
    </div>
  );
});
