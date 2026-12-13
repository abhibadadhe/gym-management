import { MemberMembership } from '../types';

export type MonthPresenceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'COVERED'
  | 'NOT_JOINED'
  | 'UPCOMING';

export interface MonthPresenceItem {
  year: number;
  monthIndex: number; // 0-11
  monthShort: string;
  monthFull: string;
  status: MonthPresenceStatus;
  activeDays: number;
  totalDaysInMonth: number;
  planNames: string[];
  rangeLabel: string | null;
  isCurrentMonth: boolean;
}

export interface YearPresenceSummary {
  year: number;
  months: MonthPresenceItem[];
  presentCount: number;
  absentCount: number;
  coveredCount: number;
}

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.split('T')[0];
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

function toMonthKey(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

function formatDayMonth(day: number, monthShort: string): string {
  return `${String(day).padStart(2, '0')} ${monthShort}`;
}

export function getAvailablePresenceYears(
  memberships: MemberMembership[] = [],
  joiningDate?: string | null,
  referenceDate: Date = new Date()
): number[] {
  const currentYear = referenceDate.getFullYear();
  let minYear = currentYear;
  let maxYear = currentYear;

  const jd = parseLocalDate(joiningDate);
  if (jd) {
    minYear = Math.min(minYear, jd.getFullYear());
  }

  for (const m of memberships) {
    const start = parseLocalDate(m.start_date);
    const end = parseLocalDate(m.end_date);
    if (start) minYear = Math.min(minYear, start.getFullYear());
    if (end) maxYear = Math.max(maxYear, end.getFullYear());
  }

  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y--) {
    years.push(y);
  }
  return years;
}

export function buildMemberYearPresence(
  memberships: MemberMembership[] = [],
  joiningDate?: string | null,
  year: number = new Date().getFullYear(),
  referenceDate: Date = new Date()
): YearPresenceSummary {
  const parsedMemberships = memberships
    .map((m) => ({
      planName: m.plan_name || 'Membership',
      start: parseLocalDate(m.start_date),
      end: parseLocalDate(m.end_date),
    }))
    .filter((m): m is { planName: string; start: Date; end: Date } => !!m.start && !!m.end);

  let earliestDate = parseLocalDate(joiningDate);
  for (const m of parsedMemberships) {
    if (!earliestDate || m.start < earliestDate) {
      earliestDate = m.start;
    }
  }

  const earliestMonthKey = earliestDate ? toMonthKey(earliestDate) : null;
  const currentMonthKey = referenceDate.getFullYear() * 12 + referenceDate.getMonth();

  const months: MonthPresenceItem[] = [];
  let presentCount = 0;
  let absentCount = 0;
  let coveredCount = 0;

  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const monthStart = new Date(year, monthIndex, 1);
    const monthEnd = new Date(year, monthIndex + 1, 0);
    const totalDaysInMonth = monthEnd.getDate();
    const monthKey = year * 12 + monthIndex;
    const monthShort = MONTH_SHORT[monthIndex];
    const monthFull = MONTH_FULL[monthIndex];
    const isCurrentMonth = monthKey === currentMonthKey;

    const overlappingIntervals: { startDay: number; endDay: number; planName: string }[] = [];

    for (const m of parsedMemberships) {
      if (m.start <= monthEnd && m.end >= monthStart) {
        const effectiveStart = m.start > monthStart ? m.start : monthStart;
        const effectiveEnd = m.end < monthEnd ? m.end : monthEnd;
        overlappingIntervals.push({
          startDay: effectiveStart.getDate(),
          endDay: effectiveEnd.getDate(),
          planName: m.planName,
        });
      }
    }

    // Merge intervals to compute exact unique active days in the month
    overlappingIntervals.sort((a, b) => a.startDay - b.startDay);
    const merged: { startDay: number; endDay: number }[] = [];
    for (const iv of overlappingIntervals) {
      const prev = merged[merged.length - 1];
      if (!prev || iv.startDay > prev.endDay + 1) {
        merged.push({ startDay: iv.startDay, endDay: iv.endDay });
      } else {
        prev.endDay = Math.max(prev.endDay, iv.endDay);
      }
    }

    const activeDays = merged.reduce((sum, iv) => sum + (iv.endDay - iv.startDay + 1), 0);
    const planNames = Array.from(new Set(overlappingIntervals.map((iv) => iv.planName)));

    let rangeLabel: string | null = null;
    if (merged.length > 0) {
      const first = merged[0];
      const last = merged[merged.length - 1];
      rangeLabel =
        first.startDay === 1 && last.endDay === totalDaysInMonth && merged.length === 1
          ? 'Full Month'
          : `${formatDayMonth(first.startDay, monthShort)} – ${formatDayMonth(last.endDay, monthShort)}`;
    }

    let status: MonthPresenceStatus;
    if (activeDays > 0) {
      if (monthKey <= currentMonthKey) {
        status = 'PRESENT';
        presentCount++;
      } else {
        status = 'COVERED';
        coveredCount++;
      }
    } else if (earliestMonthKey !== null && monthKey < earliestMonthKey) {
      status = 'NOT_JOINED';
    } else if (monthKey > currentMonthKey) {
      status = 'UPCOMING';
    } else {
      status = 'ABSENT';
      absentCount++;
    }

    months.push({
      year,
      monthIndex,
      monthShort,
      monthFull,
      status,
      activeDays,
      totalDaysInMonth,
      planNames,
      rangeLabel,
      isCurrentMonth,
    });
  }

  return {
    year,
    months,
    presentCount,
    absentCount,
    coveredCount,
  };
}
