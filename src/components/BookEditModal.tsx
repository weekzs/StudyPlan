import { Save, X } from "lucide-react";
import { memo, useEffect, useId, useState, type FormEvent } from "react";
import type { Book, ProgressEntry } from "../types";
import { getBookStats } from "../lib/progress";

type Props = {
  book: Book;
  isClosing?: boolean;
  entries: ProgressEntry[];
  roundDeadline?: string | null;
  /** 已有分类列表，用作 datalist 自动补全。 */
  existingCategories?: string[];
  onClose: () => void;
  onSave: (
    bookId: string,
    title: string,
    totalPages: number,
    category?: string | null,
    deadline?: string | null,
  ) => Promise<boolean>;
};

export const BookEditModal = memo(function BookEditModal({
  book,
  isClosing = false,
  entries,
  roundDeadline = null,
  existingCategories = [],
  onClose,
  onSave,
}: Props) {
  const [titleDraft, setTitleDraft] = useState(book.title);
  const [totalPagesDraft, setTotalPagesDraft] = useState(String(book.totalPages));
  const [categoryDraft, setCategoryDraft] = useState(book.category ?? "");
  const [deadlineDraft, setDeadlineDraft] = useState(roundDeadline ?? "");
  const [error, setError] = useState("");
  const currentPage = getBookStats(book, entries).currentPage;
  const datalistId = useId();

  useEffect(() => {
    setTitleDraft(book.title);
    setTotalPagesDraft(String(book.totalPages));
    setCategoryDraft(book.category ?? "");
    setDeadlineDraft(roundDeadline ?? "");
    setError("");
  }, [book.id, book.title, book.totalPages, book.category, roundDeadline]);

  // ESC 关闭
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const totalPages = Number(totalPagesDraft);

    if (!titleDraft.trim()) {
      setError("请输入书名或科目名。");
      return;
    }
    if (!Number.isFinite(totalPages) || totalPages <= 0) {
      setError("总页数必须大于 0。");
      return;
    }
    if (totalPages < currentPage) {
      setError(`总页数不能小于当前已读页 ${currentPage}。`);
      return;
    }

    const saved = await onSave(
      book.id,
      titleDraft,
      totalPages,
      categoryDraft || null,
      deadlineDraft || null,
    );
    if (!saved) setError("保存失败，请检查输入。");
  }

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 px-4 py-6 backdrop-blur-sm ${
        isClosing ? "animate-overlay-out" : "animate-overlay"
      }`}
      onClick={onClose}
    >
      <form
        className={`w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-panel ${
          isClosing ? "animate-modal-out" : "animate-modal"
        }`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">编辑书籍/科目</h2>
            <p className="mt-1 text-sm text-slate-500">
              修改后会同步更新书架、详情页和日历标签。
            </p>
          </div>
          <button
            aria-label="关闭编辑弹窗"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            书名/科目名
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              onChange={(e) => setTitleDraft(e.target.value)}
              value={titleDraft}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            分类（可选）
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              list={datalistId}
              onChange={(e) => setCategoryDraft(e.target.value)}
              placeholder="如：数学、英语；留空 = 未分类"
              value={categoryDraft}
            />
            {existingCategories.length > 0 ? (
              <datalist id={datalistId}>
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            ) : null}
            <span className="mt-1 block text-xs text-slate-500">
              同分类的书会在书架页分组显示。
            </span>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            总页数
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              min={1}
              onChange={(e) => setTotalPagesDraft(e.target.value)}
              type="number"
              value={totalPagesDraft}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            当前轮截止日期（可选）
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              onChange={(e) => setDeadlineDraft(e.target.value)}
              type="date"
              value={deadlineDraft}
            />
            <span className="mt-1 block text-xs text-slate-500">
              设置后会按剩余页数和剩余天数显示每天应学多少页。
            </span>
          </label>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
            当前已读 {currentPage} 页，总页数不能低于这个数。
          </div>
          {error ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            type="submit"
          >
            <Save className="h-4 w-4" />
            保存修改
          </button>
          <button
            className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
});
