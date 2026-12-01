/**
 * Calendar-accurate month addition with end-of-month clamping (`BD-11` / `BR-3.2.1`).
 * Examples:
 * - `2026-01-31` + 1 month -> `2026-02-28`
 * - `2028-01-31` + 1 month -> `2028-02-29` (leap year)
 * - `2026-03-31` + 1 month -> `2026-04-30`
 */
export function addMonthsClampedDateOnly(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Ngày không đúng định dạng YYYY-MM-DD: "${isoDate}"`);
  }

  const startYear = Number(match[1]);
  const startMonthIndex = Number(match[2]) - 1; // 0..11
  const startDay = Number(match[3]);

  const totalMonths = startYear * 12 + startMonthIndex + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;

  // Day 0 of next month gives exact number of days in targetMonthIndex
  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0),
  ).getUTCDate();

  const clampedDay = Math.min(startDay, daysInTargetMonth);
  const mm = String(targetMonthIndex + 1).padStart(2, "0");
  const dd = String(clampedDay).padStart(2, "0");

  return `${targetYear}-${mm}-${dd}`;
}

export function addMonthsClampedIso(isoDate: string, months: number): string {
  return `${addMonthsClampedDateOnly(isoDate, months)}T00:00:00.000Z`;
}
