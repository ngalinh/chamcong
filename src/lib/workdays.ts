/**
 * Hệ số ngày công theo thứ, index 0=CN … 6=T7. Mặc định: T2–T6 = 1, T7 = 0.5, CN = 0.
 * NV có thể có hệ số riêng (employees.workday_weights) — vd NV làm thêm cuối tuần.
 */
export type WeekdayWeights = number[];
export const DEFAULT_WEEKDAY_WEIGHTS: WeekdayWeights = [0, 1, 1, 1, 1, 1, 0.5];

/** Hệ số ngày công riêng của NV cho tháng monthStr; null = dùng mặc định. */
export function workdayWeightsForMonth(
  emp: { workday_weights?: number[] | null; workday_weights_from_month?: string | null },
  monthStr: string,
): WeekdayWeights | null {
  const w = emp.workday_weights;
  if (!Array.isArray(w) || w.length !== 7) return null;
  const from = emp.workday_weights_from_month;
  if (from && monthStr < from) return null;
  return w.map((x) => Number(x) || 0);
}

/**
 * Đếm ngày làm việc trong tháng để tính lương theo ngày (dayRate = salary / workdays):
 *  - Thứ 2 → Thứ 6: 1 ngày
 *  - Thứ 7: 0.5 ngày (NV làm online sáng T7, không chấm công nhưng vẫn tính lương)
 *  - Chủ nhật: 0
 *
 * Vd tháng 4/2026: 22 ngày T2-T6 + 4 thứ 7 × 0.5 = 24.
 */
export function countWorkdaysInMonth(year: number, month: number, weights?: WeekdayWeights | null): number {
  // month 1-12
  const w = weights ?? DEFAULT_WEEKDAY_WEIGHTS;
  const daysInMonth = new Date(year, month, 0).getDate();
  let workdays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    workdays += w[dow] ?? 0;
  }
  return workdays;
}

/**
 * Liệt kê các ngày YÊU CẦU NV có mặt ở văn phòng để check-in (dùng tính vắng
 * không phép). Mặc định chỉ T2-T6. T7 làm online ở nhà → không cần check-in →
 * không tính là vắng. CN nghỉ. NV có hệ số riêng → mọi ngày có hệ số > 0.
 *
 * value = 1 (mặc định) hoặc hệ số riêng của NV (weights). Snapshot trước
 * tháng 5/2026 có thể có dayValue 0.5 cho T7.
 */
export function listWorkingDaysInMonth(
  year: number,
  month: number,
  todayVN?: Date,
  weights?: WeekdayWeights | null,
): { date: string; value: number }[] {
  const result: { date: string; value: number }[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = todayVN ?? new Date();
  const todayYM = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const targetYM = `${year}-${String(month).padStart(2, "0")}`;
  // Tháng tương lai: chưa tới ngày nào → không có ngày làm việc nào "đã qua".
  if (targetYM > todayYM) return [];
  const isCurrentMonth = todayYM === targetYM;
  const lastDay = isCurrentMonth ? Math.min(daysInMonth, today.getDate() - 1) : daysInMonth;
  // Chỉ tính ngày đã qua (hôm nay chưa kết thúc, không tính)
  for (let d = 1; d <= lastDay; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    // Mặc định: CN nghỉ + T7 làm online (không yêu cầu check-in).
    // NV có hệ số riêng: ngày nào hệ số > 0 là ngày bắt buộc check-in, vắng trừ đúng hệ số.
    const value = weights ? (weights[dow] ?? 0) : dow === 0 || dow === 6 ? 0 : 1;
    if (value <= 0) continue;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    result.push({ date: dateStr, value });
  }
  return result;
}

/** Convert "YYYY-MM" → { year, month } */
export function parseYearMonth(s: string): { year: number; month: number } | null {
  const m = s.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) };
}

/** Format Date → "YYYY-MM" theo giờ VN */
export function yearMonthVN(d: Date = new Date()): string {
  // Asia/Ho_Chi_Minh: UTC+7
  const vn = new Date(d.getTime() + 7 * 3600_000);
  return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** [start, endExclusive) ISO của tháng VN */
export function monthRangeVN(year: number, month: number): { startIso: string; endIso: string } {
  const startIso = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00+07:00`).toISOString();
  const nextMonth = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  const endIso = new Date(`${nextMonth.y}-${String(nextMonth.m).padStart(2, "0")}-01T00:00:00+07:00`).toISOString();
  return { startIso, endIso };
}
