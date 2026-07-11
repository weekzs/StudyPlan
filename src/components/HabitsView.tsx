import { Repeat2 } from "lucide-react";
import { memo } from "react";
import type { AppData } from "../types";
import { RecurringPlanPanel } from "./RecurringPlanPanel";

type Props = {
  data: AppData;
  onAddRecurringPlan: (title: string, bookId: string | null) => Promise<boolean>;
  onUpdateRecurringPlan: (planId: string, title: string, bookId: string | null) => Promise<boolean>;
  onToggleRecurringPlanActive: (planId: string) => void;
  onToggleRecurringPlanImportant: (planId: string) => void;
  onDeleteRecurringPlan: (planId: string) => void;
};

export const HabitsView = memo(function HabitsView({
  data,
  onAddRecurringPlan,
  onUpdateRecurringPlan,
  onToggleRecurringPlanActive,
  onToggleRecurringPlanImportant,
  onDeleteRecurringPlan,
}: Props) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-950">
          <span className="inline-flex h-7 w-1 rounded-full bg-gradient-to-b from-amber-500 to-orange-600" />
          <Repeat2 className="h-6 w-6 text-amber-600" />
          习惯管理
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          管理每天重复的小动作，比如背单词、复盘错题。每天的勾选在今日工作台完成。
        </p>
      </header>

      <RecurringPlanPanel
        books={data.books}
        plans={data.recurringPlans}
        logs={data.recurringPlanLogs}
        onAddPlan={onAddRecurringPlan}
        onToggleActive={onToggleRecurringPlanActive}
        onToggleImportant={onToggleRecurringPlanImportant}
        onUpdatePlan={onUpdateRecurringPlan}
        onDeletePlan={onDeleteRecurringPlan}
      />
    </div>
  );
});
