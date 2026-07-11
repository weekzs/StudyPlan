import {
  BellRing,
  BookMarked,
  CalendarDays,
  CheckSquare2,
  History,
  Images,
  Repeat2,
  TrendingUp,
} from "lucide-react";
import { memo, useEffect, useRef } from "react";
import { buildHref, VIEW_PATHS, type ViewId } from "../lib/router";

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
    id: "today",
    label: "今日",
    icon: CheckSquare2,
    description: "今天的习惯、计划和进度",
    hue: "emerald",
  },
  {
    id: "trail",
    label: "学习足迹",
    icon: Images,
    description: "图片、备注和足迹流",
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
    label: "习惯管理",
    icon: Repeat2,
    description: "每日习惯模板",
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
  today: string;
  activeDate?: string | null;
};

export const SectionNav = memo(function SectionNav({
  active,
  onNavigate,
  reminderCount = 0,
  bookCount = 0,
  habitCount = 0,
  today,
  activeDate = null,
}: Props) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    const activeTab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !activeTab || nav.scrollWidth <= nav.clientWidth) return;

    const navBounds = nav.getBoundingClientRect();
    const activeBounds = activeTab.getBoundingClientRect();
    const isOutsideViewport =
      activeBounds.left < navBounds.left || activeBounds.right > navBounds.right;
    if (!isOutsideViewport) return;

    activeTab.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [active, activeDate, today]);

  return (
    <nav
      aria-label="主导航"
      className="flex items-center gap-1 overflow-x-auto overscroll-x-contain py-2"
      ref={navRef}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          active === tab.id ||
          (active === "day" && tab.id === "today" && (activeDate ?? today) === today);
        const badge =
          tab.id === "notes" && reminderCount > 0
            ? { count: reminderCount, urgent: true }
            : tab.id === "shelf" && bookCount > 0
              ? { count: bookCount, urgent: false }
              : tab.id === "habits" && habitCount > 0
                ? { count: habitCount, urgent: false }
                : null;
        const href = tab.id === "today" ? buildHref("day", { date: today }) : VIEW_PATHS[tab.id];

        return (
          <a
            key={tab.id}
            href={href}
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onNavigate(href);
            }}
            aria-current={isActive ? "page" : undefined}
            className={`group inline-flex min-h-11 shrink-0 scroll-mx-3 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              isActive ? ACTIVE_HUES[tab.hue] : `text-slate-600 ${HOVER_HUES[tab.hue]}`
            }`}
            title={tab.description}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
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
