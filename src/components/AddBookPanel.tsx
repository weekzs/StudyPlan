import { Plus } from "lucide-react";
import { memo, useState, type FormEvent } from "react";

type Props = {
  onAddBook: (title: string, totalPages: number) => Promise<boolean>;
};

export const AddBookPanel = memo(function AddBookPanel({ onAddBook }: Props) {
  const [title, setTitle] = useState("");
  const [totalPages, setTotalPages] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddBook(title, Number(totalPages));
    if (saved) {
      setTitle("");
      setTotalPages("");
    }
  }

  return (
    <form
      className="float-card rounded-lg border border-slate-200 bg-white/90 p-3 shadow-soft"
      onSubmit={submit}
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_auto] md:items-end">
        <label className="block text-xs font-medium text-slate-600">
          书名/科目名
          <input
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：高数、英语阅读"
            value={title}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          总页数
          <input
            className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 transition focus:border-emerald-400 focus:bg-white"
            min={1}
            onChange={(e) => setTotalPages(e.target.value)}
            placeholder="300"
            type="number"
            value={totalPages}
          />
        </label>
        <button
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800"
          type="submit"
        >
          <Plus className="h-4 w-4" />
          添加
        </button>
      </div>
    </form>
  );
});
