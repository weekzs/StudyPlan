import {
  Camera,
  Edit3,
  Filter,
  ImagePlus,
  Link2,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, type FormEvent } from "react";
import type { AppData, StudyAsset, StudyRecord } from "../types";
import { assetUrl, MAX_STUDY_RECORD_FILES, uploadStudyAsset } from "../lib/assets";
import { formatShortDate } from "../lib/date";
import {
  getActiveRecurringPlansForDate,
  getBookColor,
  getPlansForDate,
} from "../lib/progress";
import { buildBookHref } from "../lib/router";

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
    assets: StudyAsset[],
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
  const [recordDate, setRecordDate] = useState(initialDate ?? today);
  const [filterDate, setFilterDate] = useState(initialDate ?? "");
  const [filterBookId, setFilterBookId] = useState(initialBookId ?? "");
  const [onlyWithImages, setOnlyWithImages] = useState(false);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [bookId, setBookId] = useState("");
  const [planRef, setPlanRef] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [previewAssetId, setPreviewAssetId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingNote, setEditingNote] = useState("");
  const [editingBookId, setEditingBookId] = useState("");
  const [editingPlanRef, setEditingPlanRef] = useState("");

  useEffect(() => {
    if (initialDate) {
      setRecordDate(initialDate);
      setFilterDate(initialDate);
    }
  }, [initialDate]);

  useEffect(() => {
    setFilterBookId(initialBookId ?? "");
    if (initialBookId) setBookId(initialBookId);
  }, [initialBookId]);

  const booksById = useMemo(() => new Map(data.books.map((book) => [book.id, book])), [data.books]);
  const assetsById = useMemo(
    () => new Map(data.studyAssets.map((asset) => [asset.id, asset])),
    [data.studyAssets],
  );

  const planOptions = useMemo(() => {
    const dailyPlans = getPlansForDate(data.dailyPlans, recordDate).map((plan) => ({
      id: `daily:${plan.id}`,
      label: plan.title,
      tag: "当天计划",
    }));
    const recurringPlans = getActiveRecurringPlansForDate(data.recurringPlans, recordDate).map(
      (plan) => ({
        id: `habit:${plan.id}`,
        label: plan.title,
        tag: "每日习惯",
      }),
    );
    return [...dailyPlans, ...recurringPlans];
  }, [data.dailyPlans, data.recurringPlans, recordDate]);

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

  function updateFiles(nextFiles: FileList | null) {
    const selected = Array.from(nextFiles ?? []);
    if (selected.length > MAX_STUDY_RECORD_FILES) {
      setError(`一条学习记录最多上传 ${MAX_STUDY_RECORD_FILES} 张图片。`);
      setFiles(selected.slice(0, MAX_STUDY_RECORD_FILES));
      return;
    }
    setError("");
    setFiles(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (files.length > MAX_STUDY_RECORD_FILES) {
      setError(`一条学习记录最多上传 ${MAX_STUDY_RECORD_FILES} 张图片。`);
      return;
    }

    setIsUploading(true);
    try {
      const uploadedAssets = await Promise.all(files.map((file) => uploadStudyAsset(file)));
      const { dailyPlanId, recurringPlanId } = splitPlanRef(planRef);
      const saved = await onAddStudyRecord(
        recordDate,
        title,
        note,
        bookId || null,
        dailyPlanId,
        recurringPlanId,
        uploadedAssets,
      );
      if (saved) {
        setTitle("");
        setNote("");
        setBookId("");
        setPlanRef("");
        setFiles([]);
        setFilterDate(recordDate);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "图片上传失败，请重试。");
    } finally {
      setIsUploading(false);
    }
  }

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
            学习记录
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            上传每天的学习证据，按日期、书籍和计划整理到 Docker 数据卷里。
          </p>
        </div>
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          图片和 JSON 均保存到 Docker volume
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,430px)_1fr]">
        <form
          className="float-card rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
          onSubmit={submit}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ImagePlus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-slate-950">新增学习证据</h2>
              <p className="text-xs text-slate-500">单条最多 6 张图片，单张不超过 10 MB。</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            <label className="block text-sm font-medium text-slate-700">
              日期
              <input
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none"
                onChange={(event) => {
                  setRecordDate(event.target.value);
                  setPlanRef("");
                }}
                type="date"
                value={recordDate}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              标题
              <input
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none"
                onChange={(event) => setTitle(event.target.value)}
                placeholder="例如：英语单词打卡"
                value={title}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              备注
              <textarea
                className="mt-2 min-h-[96px] w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none"
                onChange={(event) => setNote(event.target.value)}
                placeholder="写几句今天做了什么、状态如何、下一步怎么调整"
                value={note}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                关联书籍
                <select
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none"
                  onChange={(event) => setBookId(event.target.value)}
                  value={bookId}
                >
                  <option value="">不关联</option>
                  {data.books.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                关联计划
                <select
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white focus:outline-none"
                  onChange={(event) => setPlanRef(event.target.value)}
                  value={planRef}
                >
                  <option value="">不关联</option>
                  {planOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.tag} · {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-sm text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/40">
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                <ImagePlus className="h-4 w-4 text-blue-600" />
                选择图片
              </span>
              <input
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                multiple
                onChange={(event) => updateFiles(event.target.files)}
                type="file"
              />
              <span className="mt-2 block text-xs leading-5 text-slate-500">
                {files.length > 0
                  ? files.map((file) => file.name).join("、")
                  : "支持 jpg / png / webp。图片会保存到 Docker 的 /data/uploads。"}
              </span>
            </label>
            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}
            <button
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              disabled={isUploading}
              type="submit"
            >
              <Save className="h-4 w-4" />
              {isUploading ? "正在上传..." : "保存学习记录"}
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">记录流</h2>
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
                                    aria-label="编辑学习记录"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-slate-950"
                                    onClick={() => startEditing(record)}
                                    type="button"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    aria-label="删除学习记录"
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
                                        className="group aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
                                        key={assetId}
                                        onClick={() => setPreviewAssetId(assetId)}
                                        type="button"
                                      >
                                        <img
                                          alt={asset.originalName}
                                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                          src={assetUrl(assetId, "thumb")}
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
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
                <Camera className="mx-auto h-9 w-9 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">还没有符合条件的学习记录</p>
                <p className="mt-1 text-xs text-slate-500">
                  上传图片或写一条备注，你每天的努力会在这里慢慢累积。
                </p>
              </div>
            )}
          </div>
        </section>
      </section>

      {previewAsset ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewAssetId(null)}
        >
          <div className="relative max-h-[90vh] max-w-5xl" onClick={(event) => event.stopPropagation()}>
            <button
              aria-label="关闭图片预览"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-soft transition hover:bg-white"
              onClick={() => setPreviewAssetId(null)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              alt={previewAsset.originalName}
              className="max-h-[90vh] rounded-2xl object-contain shadow-panel"
              src={assetUrl(previewAsset.id, "original")}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
});
