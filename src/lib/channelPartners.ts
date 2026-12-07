import type { SupabaseClient } from "@supabase/supabase-js";
import { yearMonthVN } from "@/lib/workdays";

// Trả về map partnerEmployeeId -> danh sách channel_name mà 2 người cùng phụ
// trách (1 người SALE, 1 người CSKH). Dùng để tìm "người kia trong cùng Kênh
// Sale" khi cần báo backup (vd: đồng nghiệp xin nghỉ).
export async function getChannelPartnerIds(
  admin: SupabaseClient,
  employeeId: string,
): Promise<Map<string, string[]>> {
  const month = yearMonthVN();

  const { data: myRows } = await admin
    .from("profit_channels")
    .select("channel_name")
    .or(`sale_employee_id.eq.${employeeId},cskh_employee_id.eq.${employeeId}`);
  if (!myRows?.length) return new Map();

  const channelNames = [...new Set(myRows.map((c) => c.channel_name as string))];
  const { data: channels } = await admin
    .from("profit_channels")
    .select("channel_name, sale_employee_id, cskh_employee_id, effective_from")
    .in("channel_name", channelNames);
  if (!channels?.length) return new Map();

  // Mỗi channel_name có thể có nhiều row theo effective_from (reassignment) —
  // chỉ lấy row hiệu lực hiện tại (effective_from mới nhất <= tháng này).
  type Row = { channel_name: string; sale_employee_id: string | null; cskh_employee_id: string | null; effective_from: string | null };
  const latest = new Map<string, Row>();
  for (const c of channels as Row[]) {
    const from = c.effective_from ?? "";
    if (from > month) continue;
    const existing = latest.get(c.channel_name);
    if (!existing || (existing.effective_from ?? "") < from) latest.set(c.channel_name, c);
  }

  const partners = new Map<string, string[]>();
  for (const c of latest.values()) {
    const isSale = c.sale_employee_id === employeeId;
    const isCskh = c.cskh_employee_id === employeeId;
    if (!isSale && !isCskh) continue;
    const partnerId = isSale ? c.cskh_employee_id : c.sale_employee_id;
    if (!partnerId || partnerId === employeeId) continue;
    const list = partners.get(partnerId) ?? [];
    list.push(c.channel_name);
    partners.set(partnerId, list);
  }
  return partners;
}
