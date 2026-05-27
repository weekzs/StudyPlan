import {
  BellRing,
  BookMarked,
  CalendarDays,
  History,
  Images,
  Repeat2,
  TrendingUp,
} from "lucide-react";
import { memo } from "react";
import { VIEW_PATHS, type ViewId } from "../lib/router";

const TABS: {
  id: ViewId;
  label: string;
  icon: typeof History;
  description: string;
  hue: "slate" | "emerald" | "violet" | "blue" | "rose" | "amber";
}[] = [
  {
    id: "home",
    label: "概览",
    icon: History,
    description: "今日概览、热力图、提醒",
    hue: "slate",
  },
  {
    id: "records",
    label: "学习记录",
    icon: Images,
    description: "图片证据、记录流",
    hue: "blue",
  },
  {
    id: "shelf",
    label: "书架",
    icon: BookMarked,
    description: "书籍列表、添加书",
    hue: "emerald",
  },
  {
    id: "timeline",
    label: "时间轴",
    icon: TrendingUp,
    description: "进度时间轴",
    hue: "violet",
  },
  {
    id: "calendar",
    label: "日历",
    icon: CalendarDays,
    description: "月度日历、预计完成",
    hue: "blue",
  },
  {
    id: "notes",
    label: "便签",
    icon: BellRing,
    description: "截止日提醒、调整笔记",
    hue: "rose",
  },
  {
    id: "habits",
    label: "习惯",
    icon: Repeat2,
    description: "每日重复任务",
    hue: "amber",
  },
];

const ACTIVE_HUES: Record<(typeof TABS)[number]["hue"], string> = {
  slate: "bg-slate-900 text-white shadow-sm",
  emerald: "bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow-glow",
  violet: "bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-sm",
  blue: "bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm",
  rose: "bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-sm",
  amber: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm",
};

const HOVER_HUES: Record<(typeof TABS)[number]["hue"], string> = {
  slate: "hover:bg-slate-100 hover:text-slate-950",
  emerald: "hover:bg-emerald-50 hover:text-emerald-700",
  violet: "hover:bg-violet-50 hover:text-violet-700",
  blue: "hover:bg-blue-50 hover:text-blue-700",
  rose: "hover:bg-rose-50 hover:text-rose-700",
  amber: "hover:bg-amber-50 hover:text-amber-700",
};

type Props = {
  active: ViewId;
  onNavigate: (href: string) => void;
  reminderCount?: number;
  bookCount?: number;
  habitCount?: number;
};

export const SectionNav = memo(function SectionNav({
  active,
  onNavigate,
  reminderCount = 0,
  bookCount = 0,
  habitCount = 0,
}: Props) {
  return (
    <nav aria-label="主导航" className="flex items-center gap-1 overflow-x-auto py-2">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.id;
        const badge =
          tab.id === "notes" && reminderCount > 0
            ? { count: reminderCount, urgent: true }
            : tab.id === "shelf" && bookCount > 0
              ? { count: bookCount, urgent: false }
              : tab.id === "habits" && habitCount > 0
                ? { count: habitCount, urgent: false }
                : null;
        const href = VIEW_PATHS[tab.id];

        return (
          <a
            key={tab.id}
            href={href}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(href);
            }}
            aria-current={isActive ? "page" : undefined}
            className={`group inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              isActive ? ACTIVE_HUES[tab.hue] : `text-slate-600 ${HOVER_HUES[tab.hue]}`
            }`}
            title={tab.description}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
            {badge ? (
              <span
                className={`ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                  badge.urgent && !isActive
                    ? "bg-rose-500 text-white shadow-sm"
                    : isActive
                      ? "bg-white/25 text-white"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {badge.count}
              </span>
            ) : null}
          </a>
        );
      })}
    </nav>
  );
});

export type { ViewId };
