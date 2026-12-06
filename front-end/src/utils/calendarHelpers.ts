export const CALENDAR_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

export const CALENDAR_DAY_LABELS: Record<string, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};

export const CALENDAR_HOURS = Array.from({ length: 12 }, (_, idx) => idx + 8); // 08:00 to 19:00

const DAY_INDEX_JS: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

const IRAS_SINGLE_DAY_MAP: Record<string, string> = {
  S: 'SUN',
  M: 'MON',
  T: 'TUE',
  W: 'WED',
  R: 'THU',
  F: 'FRI',
  A: 'SAT',
};

const STD_DAYS = new Set<string>(CALENDAR_DAYS);

export function parseTimeMinutes(timeStr: string): number {
  const [h, m] = timeStr.trim().split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function slotsOverlap(slotHour: number, startTime: string, endTime: string): boolean {
  const slotStart = slotHour * 60;
  const slotEnd = (slotHour + 1) * 60;
  const start = parseTimeMinutes(startTime);
  const end = parseTimeMinutes(endTime);
  return start >= 0 && end >= 0 && slotStart < end && slotEnd > start;
}

export function getCourseDays(daysStr: string): string[] {
  const tokens = daysStr.toUpperCase().split(/[\s,/&;]+/).filter(Boolean);
  const matched = new Set<string>();
  for (const token of tokens) {
    if (STD_DAYS.has(token)) {
      matched.add(token);
    } else {
      for (const ch of token.split('')) {
        if (IRAS_SINGLE_DAY_MAP[ch]) matched.add(IRAS_SINGLE_DAY_MAP[ch]);
      }
    }
  }
  return Array.from(matched);
}

export function getWeekdayCodeFromDate(dateStr: string): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const map = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[dt.getDay()] || '';
}

export function getNextDateForDay(dayCode: string): string {
  const target = DAY_INDEX_JS[dayCode] ?? 1;
  const now = new Date();
  const diff = (target - now.getDay() + 7) % 7 || 7;
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
