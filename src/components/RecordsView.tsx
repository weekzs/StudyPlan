import {
  Camera,
  Edit3,
  Filter,
  Images,
  Link2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type FormEvent } from "react";
import type { AppData, StudyRecord } from "../types";
import { assetUrl } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import {
  getActiveRecurringPlansForDate,
  getBookColor,
  getPlansForDate,
} from "../lib/progress";
import { buildBookHref } from "../lib/router";
import { RecordComposer } from "./RecordComposer";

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
  ) => Promise<boolean>;
  onUpdateStudyRecord: (
    recordId: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
  ) => Promise<boolean>;
  onDeleteStudyRecord: (recordId: string) => void;
  onNavigate: (href: string) => void;
};

function splitPlanRef(ref: string): { dailyPlanId: string | null; recurringPlanId: string | null } {
  if (ref.startsWith("daily:")) return { dailyPlanId: ref.slice(6), recurringPlanId: null };
  if (ref.startsWith("habit:")) return { dailyPlanId: null, recurringPlanId: ref.slice(6) };
  return { dailyPlanId: null, recurringPlanId: null };
}

function getRecordPlanRef(record: StudyRecord): string {
  if (record.dailyPlanId) return `daily:${record.dailyPlanId}`;
  if (record.recurringPlanId) return `habit:${record.recurringPlanId}`;
  return "";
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
  const [editingTitle, setEditingTitle] = useState("");
  const [editingNote, setEditingNote] = useState("");
  const [editingBookId, setEditingBookId] = useState("");
  const [editingPlanRef, setEditingPlanRef] = useState("");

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

  const editingPlanOptions = useMemo(() => {
    if (!editingId) return [];
    const record = data.studyRecords.find((item) => item.id === editingId);
    const date = record?.date ?? today;
    return [
      ...getPlansForDate(data.dailyPlans, date).map((plan) => ({
        id: `daily:${plan.id}`,
        label: plan.title,
        tag: "当天计划",
      })),
      ...getActiveRecurringPlansForDate(data.recurringPlans, date).map((plan) => ({
        id: `habit:${plan.id}`,
        label: plan.title,
        tag: "每日习惯",
      })),
    ];
  }, [data.dailyPlans, data.recurringPlans, data.studyRecords, editingId, today]);

  function startEditing(record: StudyRecord) {
    setEditingId(record.id);
    setEditingTitle(record.title);
    setEditingNote(record.note);
    setEditingBookId(record.bookId ?? "");
    setEditingPlanRef(getRecordPlanRef(record));
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>, record: StudyRecord) {
    event.preventDefault();
    const { dailyPlanId, recurringPlanId } = splitPlanRef(editingPlanRef);
    const saved = await onUpdateStudyRecord(
      record.id,
      editingTitle,
      editingNote,
      editingBookId || null,
      dailyPlanId,
      recurringPlanId,
    );
    if (saved) setEditingId(null);
  }

  function planLabel(record: StudyRecord): string | null {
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

  const previewAsset = previewAssetId ? assetsById.get(previewAssetId) ?? null : null;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
            <Camera className="h-6 w-6 text-blue-600" />
            学习足迹
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            保存每天的截图、照片和备注，按日期、书籍和计划整理到 Docker 数据卷里。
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
              <Images className="h-5 w-5" />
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
                <Filter className="h-3.5 w-3.5" />
                筛选
              </span>
              <input
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none"
                onChange={(event) => setFilterDate(event.target.value)}
                type="date"
                value={filterDate}
              />
              <select
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-900 focus:border-blue-400 focus:bg-white focus:outline-none"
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
              <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-700">
                <input
                  checked={onlyWithImages}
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
                      const label = planLabel(record);

                      return (
                        <article
                          className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 transition hover:border-slate-300 hover:bg-white hover:shadow-soft"
                          key={record.id}
                        >
                          {isEditing ? (
                            <form className="space-y-3" onSubmit={(event) => submitEdit(event, record)}>
                              <input
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:outline-none"
                                onChange={(event) => setEditingTitle(event.target.value)}
                                value={editingTitle}
                              />
                              <textarea
                                className="min-h-[72px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:outline-none"
                                onChange={(event) => setEditingNote(event.target.value)}
                                value={editingNote}
                              />
                              <div className="grid gap-2 sm:grid-cols-2">
                                <select
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:outline-none"
                                  onChange={(event) => setEditingBookId(event.target.value)}
                                  value={editingBookId}
                                >
                                  <option value="">不关联书籍</option>
                                  {data.books.map((book) => (
                                    <option key={book.id} value={book.id}>
                                      {book.title}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 focus:border-blue-400 focus:outline-none"
                                  onChange={(event) => setEditingPlanRef(event.target.value)}
                                  value={editingPlanRef}
                                >
                                  <option value="">不关联计划</option>
                                  {editingPlanOptions.map((option) => (
                                    <option key={option.id} value={option.id}>
                                      {option.tag} · {option.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                                  type="submit"
                                >
                                  <Save className="h-4 w-4" />
                                  保存
                                </button>
                                <button
                                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                                  onClick={() => setEditingId(null)}
                                  type="button"
                                >
                                  取消
                                </button>
                              </div>
                            </form>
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
                                        className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium transition hover:-translate-y-0.5"
                                        href={buildBookHref(linkedBook.id)}
                                        onClick={(event) => {
                                          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                          event.preventDefault();
                                          onNavigate(buildBookHref(linkedBook.id));
                                        }}
                                        style={{
                                          backgroundColor: color.soft,
                                          borderColor: color.border,
                                          color: color.text,
                                        }}
                                      >
                                        <span
                                          className="h-1.5 w-1.5 rounded-full"
                                          style={{ backgroundColor: color.solid }}
                                        />
                                        {linkedBook.title}
                                      </a>
                                    ) : (
                                      <span>未关联书籍</span>
                                    )}
                                    {label ? (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-slate-500">
                                        <Link2 className="h-3 w-3" />
                                        {label}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                                <div className="flex shrink-0 gap-1">
                                  <button
                                    aria-label="编辑学习足迹"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-slate-950"
                                    onClick={() => startEditing(record)}
                                    type="button"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    aria-label="删除学习足迹"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-rose-600"
                                    onClick={() => onDeleteStudyRecord(record.id)}
                                    type="button"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                              {record.note ? (
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                                  {record.note}
                                </p>
                              ) : null}
                              {record.assetIds.length > 0 ? (
                                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
                                  {record.assetIds.map((assetId) => {
                                    const asset = assetsById.get(assetId);
                                    if (!asset) return null;
                                    return (
                                      <button
                                        aria-label={`预览 ${asset.originalName}`}
                                        className="group aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
                                        key={assetId}
                                        onClick={() => setPreviewAssetId(assetId)}
                                        type="button"
                                      >
                                        <img
                                          alt={asset.originalName}
                                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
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
                <Camera className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm text-slate-500">还没有符合条件的学习足迹。</p>
              </div>
            )}
          </div>
        </section>
      </section>

      {previewAsset ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
        >
          <div className="relative max-h-full max-w-5xl overflow-hidden rounded-xl bg-white p-2 shadow-panel">
            <button
              aria-label="关闭预览"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-950"
              onClick={() => setPreviewAssetId(null)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              alt={previewAsset.originalName}
              className="max-h-[86vh] max-w-[92vw] rounded-lg object-contain"
              src={assetUrl(previewAsset.id, "original")}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
});
