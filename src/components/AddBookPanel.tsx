import { Plus, Sparkles } from "lucide-react";
import { memo, useEffect, useId, useState, type FormEvent } from "react";

type Props = {
  /** 已有的分类列表（用作 datalist 自动补全），如 ["数学", "英语"] */
  existingCategories?: string[];
  defaultOpen?: boolean;
  initialCategory?: string | null;
  categoryLocked?: boolean;
  collapsedTitle?: string;
  collapsedDescription?: string;
  onAddBook: (
    title: string,
    totalPages: number,
    category?: string | null,
    deadline?: string | null,
  ) => Promise<boolean>;
};

export const AddBookPanel = memo(function AddBookPanel({
  existingCategories = [],
  defaultOpen = false,
  initialCategory = null,
  categoryLocked = false,
  collapsedTitle = "添加学习项目",
  collapsedDescription = "添加书籍、课程或科目，并可设置当前轮次截止日期。",
  onAddBook,
}: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("");
  const [category, setCategory] = useState(() => initialCategory?.trim() ?? "");
  const [deadline, setDeadline] = useState("");
  const datalistId = useId();

  useEffect(() => {
    setCategory(initialCategory?.trim() ?? "");
  }, [categoryLocked, initialCategory]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddBook(title, Number(totalPages), category || null, deadline || null);
    if (saved) {
      setTitle("");
      setTotalPages("");
      setDeadline("");
      setIsOpen(false);
      // 保留 category 让用户连续添加同分类多本
    }
  }

  if (!isOpen) {
    return (
      <button
        className="float-card-sm flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-200/70 bg-white/90 px-4 py-3 text-left shadow-soft transition hover:border-emerald-300 hover:bg-emerald-50/40"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Plus className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-sm font-bold text-slate-950">{collapsedTitle}</span>
            <span className="mt-0.5 block text-xs text-slate-500">
              {collapsedDescription}
            </span>
          </span>
        </span>
        <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
          新增
        </span>
      </button>
    );
  }

  return (
    <form
      className="float-card group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white/95 p-3.5 shadow-soft transition hover:border-emerald-200"
      onSubmit={submit}
    >
      <Sparkles
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -top-2 h-12 w-12 text-emerald-100 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="relative grid gap-3 md:grid-cols-[minmax(0,1fr)_128px_128px_150px_auto_auto] md:items-end">
        <label className="block text-xs font-semibold text-slate-600">
          书名/科目名
          <input
            autoComplete="off"
            className="mt-1.5 min-h-11 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
            name="book-title"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：高数、英语阅读"
            required
            value={title}
          />
        </label>
        {categoryLocked ? (
          <div className="block text-xs font-semibold text-slate-600">
            分类（已锁定）
            <span className="mt-1.5 flex min-h-11 w-full items-center rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">
              {category || "未分类"}
            </span>
          </div>
        ) : (
          <label className="block text-xs font-semibold text-slate-600">
            分类（可选）
            <input
              autoComplete="off"
              className="mt-1.5 min-h-11 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
              list={datalistId}
              name="book-category"
              onChange={(e) => setCategory(e.target.value)}
              placeholder="如：数学"
              value={category}
            />
            {existingCategories.length > 0 ? (
              <datalist id={datalistId}>
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            ) : null}
          </label>
        )}
        <label className="block text-xs font-semibold text-slate-600">
          总页数
          <input
            className="mt-1.5 min-h-11 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
            min={1}
            name="book-total-pages"
            onChange={(e) => setTotalPages(e.target.value)}
            placeholder="300"
            required
            type="number"
            value={totalPages}
          />
        </label>
        <label className="block text-xs font-semibold text-slate-600">
          截止日期（可选）
          <input
            className="mt-1.5 min-h-11 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
            name="book-deadline"
            onChange={(e) => setDeadline(e.target.value)}
            type="date"
            value={deadline}
          />
        </label>
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-emerald-600 to-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:from-emerald-700 hover:to-emerald-800 hover:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          type="submit"
        >
          <Plus className="h-4 w-4" />
          添加
        </button>
        <button
          className="inline-flex h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          onClick={() => setIsOpen(false)}
          type="button"
        >
          收起
        </button>
      </div>
    </form>
  );
});
