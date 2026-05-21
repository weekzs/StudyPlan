import { Save, X } from "lucide-react";
import { memo, useEffect, useState, type FormEvent } from "react";
import type { Book, ProgressEntry } from "../types";
import { getBookStats } from "../lib/progress";

type Props = {
  book: Book;
  entries: ProgressEntry[];
  onClose: () => void;
  onSave: (bookId: string, title: string, totalPages: number) => Promise<boolean>;
};

export const BookEditModal = memo(function BookEditModal({ book, entries, onClose, onSave }: Props) {
  const [titleDraft, setTitleDraft] = useState(book.title);
  const [totalPagesDraft, setTotalPagesDraft] = useState(String(book.totalPages));
  const [error, setError] = useState("");
  const currentPage = getBookStats(book, entries).currentPage;

  useEffect(() => {
    setTitleDraft(book.title);
    setTotalPagesDraft(String(book.totalPages));
    setError("");
  }, [book.id, book.title, book.totalPages]);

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

    const saved = await onSave(book.id, titleDraft, totalPages);
    if (!saved) setError("保存失败，请检查输入。");
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 px-4 py-6 backdrop-blur-sm">
      <form
        className="animate-modal w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-panel"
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
            总页数
            <input
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-blue-400 focus:bg-white"
              min={1}
              onChange={(e) => setTotalPagesDraft(e.target.value)}
              type="number"
              value={totalPagesDraft}
            />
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
