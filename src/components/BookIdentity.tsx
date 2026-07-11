import { Repeat2 } from "lucide-react";
import { memo } from "react";
import type { Book } from "../types";
import { getBookCategoryLabel, getBookIdentityLabel } from "../lib/timeline";

type Props = {
  book: Book;
  dotColor?: string;
  completedRounds?: number;
  className?: string;
};

export const BookIdentity = memo(function BookIdentity({
  book,
  dotColor,
  completedRounds = 0,
  className = "",
}: Props) {
  const category = getBookCategoryLabel(book);
  const identity = getBookIdentityLabel(book);

  return (
    <div className={`min-w-0 ${className}`} title={identity}>
      <div className="flex min-w-0 items-center gap-2">
        {dotColor ? (
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: dotColor }}
          />
        ) : null}
        <span className="inline-flex max-w-[7rem] shrink-0 items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
          <span className="truncate">{category}</span>
        </span>
        <span className="min-w-0 truncate text-sm font-bold text-slate-950">
          {book.title}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <span className="tabular-nums">{book.totalPages} 页</span>
        <span>·</span>
        <span className="tabular-nums">第 {book.currentRound} 轮</span>
        {book.currentRound > 1 || completedRounds > 0 ? (
          <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-50 px-1 py-0.5 font-semibold text-violet-700">
            <Repeat2 className="h-2.5 w-2.5" />
            完成 {completedRounds}
          </span>
        ) : null}
      </div>
    </div>
  );
});
