import { Trash2, UploadCloud } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_ASSET_SIZE,
} from "../lib/assets";

export type DraftImage = {
  id: string;
  file: File;
  previewUrl: string;
};

function createDraftId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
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

export function useDraftImages() {
  const [draftImages, setDraftImages] = useState<DraftImage[]>([]);
  const [draftImageError, setDraftImageError] = useState("");
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      for (const previewUrl of previewUrlsRef.current) {
        URL.revokeObjectURL(previewUrl);
      }
      previewUrlsRef.current.clear();
    };
  }, []);

  function appendFiles(files: readonly File[]) {
    if (files.length === 0) return;

    const accepted: DraftImage[] = [];
    const errors: string[] = [];
    for (const file of files) {
      const validationError = validateImageFile(file);
      if (validationError) {
        errors.push(`${file.name || "剪贴板图片"}：${validationError}`);
        continue;
      }

      try {
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        accepted.push({ id: createDraftId(), file, previewUrl });
      } catch {
        errors.push(`${file.name || "剪贴板图片"}：图片无法读取，请换一张再试。`);
      }
    }

    if (accepted.length > 0) {
      setDraftImages((current) => [...current, ...accepted]);
    }
    setDraftImageError(errors.join(" "));
  }

  function appendClipboard(clipboardData: DataTransfer) {
    const fileItems = Array.from(clipboardData.items ?? []).filter(
      (item) => item.kind === "file",
    );
    const itemFiles = fileItems
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    const files = itemFiles.length > 0 ? itemFiles : Array.from(clipboardData.files ?? []);

    if (files.length > 0) {
      appendFiles(files);
      if (itemFiles.length > 0 && itemFiles.length < fileItems.length) {
        setDraftImageError("部分剪贴板图片无法读取，其余可用图片已加入草稿。");
      }
      return;
    }

    if (fileItems.length > 0) {
      setDraftImageError("无法读取剪贴板里的图片，请尝试保存后再选择上传。");
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLElement>) {
    appendClipboard(event.clipboardData);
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
    for (const previewUrl of previewUrlsRef.current) {
      URL.revokeObjectURL(previewUrl);
    }
    previewUrlsRef.current.clear();
    setDraftImages([]);
    setDraftImageError("");
  }

  return {
    draftImages,
    draftImageError,
    setDraftImageError,
    appendFiles,
    appendClipboard,
    handlePaste,
    removeDraftImage,
    clearDraftImages,
  };
}

type Props = {
  draftImages: DraftImage[];
  error?: string;
  label?: string;
  name: string;
  onAddFiles: (files: readonly File[]) => void;
  onRemove: (id: string) => void;
};

export function ImageDraftInput({
  draftImages,
  error,
  label = "选择、拖拽或粘贴图片",
  name,
  onAddFiles,
  onRemove,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    onAddFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div className="space-y-3">
      <label
        className={`block rounded-xl border border-dashed px-4 py-4 text-sm transition-[background-color,border-color,color] ${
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
          <UploadCloud className="h-4 w-4 text-blue-600" aria-hidden="true" />
          {label}
        </span>
        <input
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          multiple
          name={name}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            onAddFiles(files);
          }}
          type="file"
        />
        <span className="mt-2 block text-xs leading-5 text-slate-500">
          支持 jpg / png / webp，单张不超过 10 MB，图片数量不限。也可以在表单任意位置直接粘贴截图。
        </span>
      </label>

      {draftImages.length > 0 ? (
        <div>
          <div aria-live="polite" className="mb-2 text-xs font-medium text-slate-500">
            已选择 {draftImages.length} 张图片
          </div>
          <div className="max-h-72 overflow-y-auto pr-1">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {draftImages.map((image) => (
                <div
                  className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white"
                  key={image.id}
                >
                  <img
                    alt={image.file.name}
                    className="h-full w-full object-cover"
                    decoding="async"
                    height={144}
                    loading="lazy"
                    src={image.previewUrl}
                    width={144}
                  />
                  <button
                    aria-label={`移除 ${image.file.name}`}
                    className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                    onClick={() => onRemove(image.id)}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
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
    </div>
  );
}
