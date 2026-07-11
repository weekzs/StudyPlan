import { Save, X } from "lucide-react";
import { memo, useId, useState, type FormEvent } from "react";
import type { ExamCountdown } from "../types";
import { AccessibleDialog } from "./AccessibleDialog";

type Props = {
  countdown: ExamCountdown;
  isClosing?: boolean;
  onClose: () => void;
  onSave: (title: string, targetDate: string) => Promise<boolean>;
};

export const ExamSettingsModal = memo(function ExamSettingsModal({
  countdown,
  isClosing = false,
  onClose,
  onSave,
}: Props) {
  const [titleDraft, setTitleDraft] = useState(countdown.title);
  const [targetDateDraft, setTargetDateDraft] = useState(countdown.targetDate);
  const [error, setError] = useState("");
  const titleId = useId();
  const descriptionId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!titleDraft.trim()) {
      setError("请输入考试名称。");
      return;
    }
    if (!targetDateDraft) {
      setError("请选择考试日期。");
      return;
    }
    const saved = await onSave(titleDraft, targetDateDraft);
    if (!saved) setError("保存失败，请检查输入。");
  }

  return (
    <AccessibleDialog
      ariaDescribedby={descriptionId}
      ariaLabelledby={titleId}
      isClosing={isClosing}
      onClose={onClose}
      panelClassName="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-panel"
    >
      <form
        className="p-5 sm:p-6"
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950" id={titleId}>设置考研倒计时</h2>
            <p className="mt-1 text-sm text-slate-500" id={descriptionId}>默认日期可改成你的实际考试日期。</p>
          </div>
          <button
            aria-label="关闭考研倒计时设置"
            className="touch-target flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            考试名称
            <input
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
              name="exam-title"
              onChange={(e) => setTitleDraft(e.target.value)}
              value={titleDraft}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            目标日期
            <input
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-950 transition focus:border-emerald-400 focus:bg-white"
              name="exam-target-date"
              onChange={(e) => setTargetDateDraft(e.target.value)}
              type="date"
              value={targetDateDraft}
            />
          </label>
          <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            当前默认日期是 2026-12-19。官方日期变动时，可以在这里手动更新。
          </div>
          {error ? (
            <div aria-live="polite" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            className="touch-target inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            type="submit"
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            保存倒计时
          </button>
          <button
            className="touch-target inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
        </div>
      </form>
    </AccessibleDialog>
  );
});
