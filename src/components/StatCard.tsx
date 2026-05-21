import { memo, type ReactNode } from "react";

type StatCardProps = {
  label: string;
  value: string;
  hint: string;
  icon?: ReactNode;
};

export const StatCard = memo(function StatCard({ label, value, hint, icon }: StatCardProps) {
  return (
    <div className="float-card-sm rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-3">
      <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
        <span>{label}</span>
        {icon ? <span className="text-slate-400">{icon}</span> : null}
      </div>
      <div className="mt-1 truncate text-xl font-semibold text-slate-950">{value}</div>
      <div className="mt-0.5 truncate text-xs text-slate-500">{hint}</div>
    </div>
  );
});
