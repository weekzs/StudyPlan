export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayString(): string {
  return formatDate(new Date());
}

export function parseDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date: string, days: number): string {
  const next = parseDate(date);
  next.setDate(next.getDate() + days);
  return formatDate(next);
}

export function monthString(date: string): string {
  return date.slice(0, 7);
}

export function startOfWeek(date: string): string {
  const parsed = parseDate(date);
  const mondayOffset = (parsed.getDay() + 6) % 7;
  parsed.setDate(parsed.getDate() - mondayOffset);
  return formatDate(parsed);
}

export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function daysBetween(startDate: string, endDate: string): number {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  const dayMs = 24 * 60 * 60 * 1000;

  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  return Math.max(0, Math.floor((end.getTime() - start.getTime()) / dayMs));
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year, monthIndex - 1 + delta, 1);
  return formatDate(date).slice(0, 7);
}

export function formatShortDate(date: string): string {
  const parsed = parseDate(date);
  return `${parsed.getMonth() + 1}月${parsed.getDate()}日`;
}

export function daysUntil(fromDate: string, targetDate: string): number {
  const start = parseDate(fromDate);
  const target = parseDate(targetDate);
  const dayMs = 24 * 60 * 60 * 1000;

  start.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  return Math.ceil((target.getTime() - start.getTime()) / dayMs);
}

export function formatMonthTitle(month: string): string {
  const [year, monthIndex] = month.split("-").map(Number);
  return `${year}年${monthIndex}月`;
}

export function getMonthGrid(month: string): Array<{
  date: string;
  inMonth: boolean;
  dayNumber: number;
}> {
  const [year, monthIndex] = month.split("-").map(Number);
  const firstDay = new Date(year, monthIndex - 1, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const cell = new Date(gridStart);
    cell.setDate(gridStart.getDate() + index);
    const date = formatDate(cell);

    return {
      date,
      inMonth: date.startsWith(month),
      dayNumber: cell.getDate(),
    };
  });
}
