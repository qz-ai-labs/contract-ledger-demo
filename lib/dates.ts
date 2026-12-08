import type { NoticePeriod, Renewal } from './types.ts';

export const basisDate = '2026-12-07';
export const holidayYears = [2026, 2027] as const;

// 内閣府「国民の祝日について」。振替休日と祝日に挟まれた休日を含む。
const holidays = new Map([
  ['2026-01-01', '元日'], ['2026-01-12', '成人の日'], ['2026-02-11', '建国記念の日'],
  ['2026-02-23', '天皇誕生日'], ['2026-03-20', '春分の日'], ['2026-04-29', '昭和の日'],
  ['2026-05-03', '憲法記念日'], ['2026-05-04', 'みどりの日'], ['2026-05-05', 'こどもの日'],
  ['2026-05-06', '振替休日'], ['2026-07-20', '海の日'], ['2026-08-11', '山の日'],
  ['2026-09-21', '敬老の日'], ['2026-09-22', '祝日に挟まれた休日'], ['2026-09-23', '秋分の日'],
  ['2026-10-12', 'スポーツの日'], ['2026-11-03', '文化の日'], ['2026-11-23', '勤労感謝の日'],
  ['2027-01-01', '元日'], ['2027-01-11', '成人の日'], ['2027-02-11', '建国記念の日'],
  ['2027-02-23', '天皇誕生日'], ['2027-03-21', '春分の日'], ['2027-03-22', '振替休日'],
  ['2027-04-29', '昭和の日'], ['2027-05-03', '憲法記念日'], ['2027-05-04', 'みどりの日'],
  ['2027-05-05', 'こどもの日'], ['2027-07-19', '海の日'], ['2027-08-11', '山の日'],
  ['2027-09-20', '敬老の日'], ['2027-09-23', '秋分の日'], ['2027-10-11', 'スポーツの日'],
  ['2027-11-03', '文化の日'], ['2027-11-23', '勤労感謝の日'],
]);

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function isCalendarDate(value: string): boolean {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && isoDay(date) === value;
}

function utcDay(value: string): Date {
  if (!isCalendarDate(value)) throw new RangeError('日付が正しくありません。');
  return new Date(value + 'T00:00:00Z');
}

export function moveMonths(value: string, months: number): string {
  const target = utcDay(value);
  const day = target.getUTCDate();
  const month = target.getUTCMonth() + months;
  target.setUTCMonth(month + 1, 0);
  target.setUTCDate(Math.min(day, target.getUTCDate()));
  return isoDay(target);
}

export function noticeDeadline(endDate: string, notice: NoticePeriod | null): string | null {
  if (!notice) return null;
  if (!Number.isSafeInteger(notice.amount) || notice.amount < 0) throw new RangeError('予告期間が正しくありません。');
  if (notice.unit === 'months') return moveMonths(endDate, -notice.amount);
  const date = utcDay(endDate);
  date.setUTCDate(date.getUTCDate() - notice.amount);
  return isoDay(date);
}

export function nextEndDate(endDate: string, renewal: Renewal | null): string | null {
  if (!renewal) return null;
  if (!Number.isSafeInteger(renewal.months) || renewal.months <= 0) throw new RangeError('更新期間が正しくありません。');
  return moveMonths(endDate, renewal.months);
}

export function holidayName(value: string): string | null {
  const weekday = utcDay(value).getUTCDay();
  const holiday = holidays.get(value);
  if (holiday) return holiday.endsWith('休日') ? holiday : `${holiday}（祝日）`;
  if (weekday === 0) return '日曜日';
  if (weekday === 6) return '土曜日';
  return null;
}

export function deadlineReviewReason(value: string): string | null {
  const year = Number(value.slice(0, 4));
  const monthDay = value.slice(5);
  const reasons = [
    holidayName(value),
    monthDay >= '12-29' || monthDay <= '01-03' ? '年末年始で相手先が休みの可能性' : null,
    year < holidayYears[0] || year > holidayYears[1] ? '祝日を確かめていない' : null,
  ].filter(Boolean);
  return reasons.length ? reasons.join('、') : null;
}

export function daysUntil(from: string, to: string): number {
  return (utcDay(to).getTime() - utcDay(from).getTime()) / 86_400_000;
}
