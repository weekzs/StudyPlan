import type { BookPeriodRange } from "../types";
import type { TimelinePredictionWindow } from "./timeline";

export type ViewId =
  | "home"
  | "today"
  | "day"
  | "trail"
  | "shelf"
  | "timeline"
  | "calendar"
  | "notes"
  | "habits";

export type RouteState = {
  view: ViewId;
  bookId: string | null;
  filterBookId: string | null;
  date: string | null;
  month: string | null;
  category: string | null;
  range: BookPeriodRange | null;
  prediction: TimelinePredictionWindow | null;
  compose: boolean;
  legacyRecordsPath: boolean;
};

export const VIEW_PATHS: Record<ViewId, string> = {
  home: "/",
  today: "/today",
  day: "/day",
  trail: "/trail",
  shelf: "/books",
  timeline: "/timeline",
  calendar: "/calendar",
  notes: "/notes",
  habits: "/habits",
};

export function buildHref(
  view: ViewId,
  query: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return `${VIEW_PATHS[view]}${search ? `?${search}` : ""}`;
}

export function buildBookHref(
  bookId: string,
  query: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return `/books/${encodeURIComponent(bookId)}${search ? `?${search}` : ""}`;
}

export function parseRoute(location: Location = window.location): RouteState {
  const pathname = location.pathname.replace(/\/+$/, "") || "/";
  const searchParams = new URLSearchParams(location.search);
  const route: RouteState = {
    view: "home",
    bookId: null,
    filterBookId: searchParams.get("bookId"),
    date: searchParams.get("date"),
    month: searchParams.get("month"),
    category: searchParams.get("category"),
    range: parsePeriodRange(searchParams.get("range")),
    prediction: parseTimelinePrediction(searchParams.get("prediction")),
    compose: searchParams.get("compose") === "1",
    legacyRecordsPath: false,
  };

  if (pathname === "/") return route;
  if (pathname === "/today") return { ...route, view: "today", date: searchParams.get("date") };
  if (pathname === "/day") return { ...route, view: "day" };
  if (pathname === "/trail") return { ...route, view: "trail" };
  if (pathname === "/records") return { ...route, view: "trail", legacyRecordsPath: true };
  if (pathname === "/timeline") return { ...route, view: "timeline" };
  if (pathname === "/calendar") return { ...route, view: "calendar" };
  if (pathname === "/notes") return { ...route, view: "notes" };
  if (pathname === "/habits") return { ...route, view: "habits" };

  if (pathname === "/books") {
    return { ...route, view: "shelf" };
  }

  const bookMatch = pathname.match(/^\/books\/([^/]+)$/);
  if (bookMatch) {
    return {
      ...route,
      view: "shelf",
      bookId: decodeURIComponent(bookMatch[1]),
    };
  }

  return route;
}

export function withQuery(
  route: RouteState,
  updates: Record<string, string | null | undefined>,
): string {
  const base = route.bookId ? buildBookHref(route.bookId) : VIEW_PATHS[route.view];
  const params = new URLSearchParams();
  if (route.filterBookId) params.set("bookId", route.filterBookId);
  if (route.date) params.set("date", route.date);
  if (route.month) params.set("month", route.month);
  if (route.category) params.set("category", route.category);
  if (route.range) params.set("range", route.range);
  if (route.prediction) params.set("prediction", route.prediction);
  if (route.compose) params.set("compose", "1");
  for (const [key, value] of Object.entries(updates)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const search = params.toString();
  return `${base}${search ? `?${search}` : ""}`;
}

export function parsePeriodRange(value: string | null): BookPeriodRange | null {
  if (value === "week" || value === "7d" || value === "month" || value === "30d") {
    return value;
  }
  return null;
}

export function parseTimelinePrediction(value: string | null): TimelinePredictionWindow | null {
  if (value === "today" || value === "7d" || value === "30d") return value;
  return null;
}
