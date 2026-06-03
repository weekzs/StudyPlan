import { ImagePlus, Paperclip, Save, Trash2, UploadCloud } from "lucide-react";
import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import type { AppData, StudyAsset } from "../types";
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_ASSET_SIZE,
  MAX_STUDY_RECORD_FILES,
  uploadStudyAsset,
} from "../lib/assets";
import {
  getActiveRecurringPlansForDate,
  getPlansForDate,
} from "../lib/progress";

type DraftImage = {
  id: string;
  file: File;
  previewUrl: string;
};

type Props = {
  data: AppData;
  date: string;
  initialBookId?: string | null;
  initialPlanRef?: string;
  initialTitle?: string;
  titleSuggestions?: string[];
  compact?: boolean;
  submitLabel?: string;
  onAddStudyRecord: (
    date: string,
    title: string,
    note: string,
    bookId: string | null,
    dailyPlanId: string | null,
    recurringPlanId: string | null,
    assets: StudyAsset[],
  ) => Promise<boolean>;
  onSaved?: (date: string, bookId: string | null) => void;
};

function createDraftId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function splitPlanRef(ref: string): { dailyPlanId: string | null; recurringPlanId: string | null } {
  if (ref.startsWith("daily:")) return { dailyPlanId: ref.slice(6), recurringPlanId: null };
  if (ref.startsWith("habit:")) return { dailyPlanId: null, recurringPlanId: ref.slice(6) };
  return { dailyPlanId: null, recurringPlanId: null };
}

function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    return "只支持 jpg、png、webp 图片。";
  }
  if (file.size > MAX_ASSET_SIZE) {
    return "单张图片不能超过 10 MB。";
  }
  return null;
}

export const RecordComposer = memo(function RecordComposer({
  data,
  date,
  initialBookId = null,
  initialPlanRef = "",
  initialTitle = "",
  titleSuggestions = [],
  compact = false,
  submitLabel = "保存学习足迹",
  onAddStudyRecord,
  onSaved,
}: Props) {
  const [recordDate, setRecordDate] = useState(date);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [bookId, setBookId] = useState(initialBookId ?? "");
  const [planRef, setPlanRef] = useState("");
  const [draftImages, setDraftImages] = useState<DraftImage[]>([]);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const titleListId = useId();
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setRecordDate(date);
    setPlanRef(initialPlanRef);
  }, [date, initialPlanRef]);

  useEffect(() => {
    setPlanRef(initialPlanRef);
  }, [initialPlanRef]);

  useEffect(() => {
    setTitle(initialTitle);
  }, [initialTitle]);

  useEffect(() => {
    setBookId(initialBookId ?? "");
  }, [initialBookId]);

  useEffect(() => {
    return () => {
      for (const previewUrl of previewUrlsRef.current) {
        URL.revokeObjectURL(previewUrl);
      }
      previewUrlsRef.current.clear();
    };
  }, []);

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

  const titleOptions = useMemo(() => {
    const options = new Set<string>();
    for (const suggestion of titleSuggestions) {
      const trimmed = suggestion.trim();
      if (trimmed) options.add(trimmed);
    }
    for (const option of planOptions) {
      const trimmed = option.label.trim();
      if (trimmed) options.add(trimmed);
    }
    return Array.from(options).slice(0, 30);
  }, [planOptions, titleSuggestions]);

  function handlePlanChange(nextPlanRef: string) {
    setPlanRef(nextPlanRef);
    const option = planOptions.find((item) => item.id === nextPlanRef);
    if (option && !title.trim()) {
      setTitle(option.label);
    }
  }

  function appendFiles(files: File[]) {
    if (files.length === 0) return;

    const imageFiles = files.filter((file) => file.type.startsWith("image/"));
    if (imageFiles.length !== files.length) {
      setError("剪贴板或拖拽内容里有非图片文件，只会保存 jpg、png、webp。");
    }

    const validationError = imageFiles.map(validateImageFile).find(Boolean);
    if (validationError) {
      setError(validationError);
      return;
    }

    const remainingSlots = MAX_STUDY_RECORD_FILES - draftImages.length;
    if (remainingSlots <= 0) {
      setError(`一条学习足迹最多 ${MAX_STUDY_RECORD_FILES} 张图片。`);
      return;
    }

    const accepted = imageFiles.slice(0, remainingSlots).map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return {
        id: createDraftId(),
        file,
        previewUrl,
      };
    });

    if (imageFiles.length > remainingSlots) {
      setError(`已加入前 ${remainingSlots} 张图片；一条学习足迹最多 ${MAX_STUDY_RECORD_FILES} 张。`);
    } else if (imageFiles.length === files.length) {
      setError("");
    }

    setDraftImages((current) => [...current, ...accepted]);
  }

  function removeDraftImage(id: string) {
    setDraftImages((current) => {
      const removed = current.find((image) => image.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
        previewUrlsRef.current.delete(removed.previewUrl);
      }
      return current.filter((image) => image.id !== id);
    });
  }

  function clearDraftImages() {
    for (const image of draftImages) {
      URL.revokeObjectURL(image.previewUrl);
      previewUrlsRef.current.delete(image.previewUrl);
    }
    setDraftImages([]);
  }

  function handlePaste(event: ClipboardEvent<HTMLFormElement>) {
    const files = Array.from(event.clipboardData.files);
    if (files.length > 0) appendFiles(files);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    appendFiles(Array.from(event.dataTransfer.files));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!title.trim() && !note.trim() && draftImages.length === 0) {
      setError("写一句标题、备注，或先粘贴/选择一张图片。");
      return;
    }

    setIsUploading(true);
    try {
      const uploadedAssets = await Promise.all(
        draftImages.map((image) => uploadStudyAsset(image.file)),
      );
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
        setPlanRef("");
        clearDraftImages();
        onSaved?.(recordDate, bookId || null);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "图片上传失败，请重试。");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <form
      className={compact ? "space-y-3" : "space-y-4"}
      onPaste={handlePaste}
      onSubmit={submit}
    >
      <div className={compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
        <label className="block text-sm font-medium text-slate-700">
          日期
          <input
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-date"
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
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            list={titleOptions.length > 0 ? titleListId : undefined}
            name="study-trail-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：英语单词打卡…"
            value={title}
          />
          {titleOptions.length > 0 ? (
            <datalist id={titleListId}>
              {titleOptions.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          ) : null}
        </label>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        备注
        <textarea
          autoComplete="off"
          className={`mt-2 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-950 transition focus:border-blue-400 focus:bg-white ${
            compact ? "min-h-[78px]" : "min-h-[104px]"
          }`}
          name="study-trail-note"
          onChange={(event) => setNote(event.target.value)}
          placeholder="写几句今天做了什么、状态如何、下一步怎么调整…"
          value={note}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          关联书籍
          <select
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-book"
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
            autoComplete="off"
            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-blue-400 focus:bg-white"
            name="study-trail-plan"
            onChange={(event) => handlePlanChange(event.target.value)}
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

      <label
        className={`block rounded-xl border border-dashed px-4 py-4 text-sm transition ${
          isDragging
            ? "border-blue-400 bg-blue-50 text-blue-700"
            : "border-slate-300 bg-slate-50/70 text-slate-600 hover:border-blue-300 hover:bg-blue-50/40"
        }`}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <span className="flex items-center gap-2 font-semibold text-slate-800">
          <UploadCloud className="h-4 w-4 text-blue-600" />
          选择、拖拽或粘贴图片
        </span>
        <input
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          multiple
          name="study-trail-images"
          onChange={(event) => appendFiles(Array.from(event.target.files ?? []))}
          type="file"
        />
        <span className="mt-2 block text-xs leading-5 text-slate-500">
          支持 jpg / png / webp，单张不超过 10 MB，最多 {MAX_STUDY_RECORD_FILES} 张。图片会保存到 Docker 的 /data/uploads。
        </span>
      </label>

      {draftImages.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {draftImages.map((image) => (
            <div
              className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
              key={image.id}
            >
              <img
                alt={image.file.name}
                className="h-full w-full object-cover"
                height={160}
                src={image.previewUrl}
                width={160}
              />
              <button
                aria-label={`移除 ${image.file.name}`}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
                onClick={() => removeDraftImage(image.id)}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <div
          aria-live="polite"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <button
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        disabled={isUploading}
        type="submit"
      >
        {isUploading ? (
          <Paperclip className="h-4 w-4 animate-pulse" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {isUploading ? "正在保存…" : submitLabel}
      </button>

      <p className="text-xs leading-5 text-slate-500">
        小提示：截图后直接按 Ctrl+V，也会进入当前草稿，不需要先存成文件。
      </p>
    </form>
  );
});
