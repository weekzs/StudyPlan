import { memo, type ReactNode } from "react";

type StatCardProps = {
  label: string;
  value: string;
  hint: string;
  icon?: ReactNode;
};

export const StatCard = memo(function StatCard({ label, value, hint, icon }: StatCardProps) {
  return (
    <div className="float-card-sm group relative overflow-hidden rounded-xl border border-slate-200/70 bg-gradient-to-br from-white to-slate-50/60 px-3.5 py-3 transition hover:border-slate-300">
      <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-gradient-to-br from-blue-100/40 to-purple-100/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative flex items-center justify-between gap-3 text-xs text-slate-500">
        <span className="font-medium">{label}</span>
        {icon ? <span className="text-slate-400">{icon}</span> : null}
      </div>
      <div className="relative mt-1 truncate text-xl font-bold tracking-tight text-slate-950">
        {value}
      </div>
      <div className="relative mt-0.5 truncate text-xs text-slate-500">{hint}</div>
    </div>
  );
});
