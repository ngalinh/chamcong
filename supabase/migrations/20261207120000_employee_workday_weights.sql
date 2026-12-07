-- ============================================================
-- Hệ số ngày công riêng theo thứ cho từng NV:
--   workday_weights: jsonb array 7 số, index 0=CN, 1=T2 … 6=T7.
--     null = mặc định [0, 1, 1, 1, 1, 1, 0.5] (T2–T6 = 1, T7 = 0.5, CN = 0).
--     Ngày có hệ số > 0 là ngày bắt buộc check-in; vắng trừ hệ số × lương/ngày.
--     Tổng hệ số trong tháng = số ngày công → lương/ngày = lương cứng / ngày công.
--   workday_weights_from_month (YYYY-MM): áp dụng từ tháng này, tháng trước dùng mặc định.
--
-- Tường Vân làm thêm 1 ngày/tuần: T7 = 1, CN = 0.5, áp dụng từ tháng 11/2026.
-- ============================================================

alter table public.employees
  add column if not exists workday_weights jsonb
    check (workday_weights is null or (jsonb_typeof(workday_weights) = 'array' and jsonb_array_length(workday_weights) = 7)),
  add column if not exists workday_weights_from_month text
    check (workday_weights_from_month is null or workday_weights_from_month ~ '^\d{4}-\d{2}$');

update public.employees
set workday_weights = '[0.5, 1, 1, 1, 1, 1, 1]'::jsonb,
    workday_weights_from_month = '2026-11'
where name ilike '%Tường Vân%';

-- Xoá snapshot tháng 11 trở đi (nếu có) để tính lại theo ngày công mới
delete from public.payroll_snapshots
where year_month >= '2026-11'
  and employee_id in (select id from public.employees where name ilike '%Tường Vân%');

-- Kiểm tra: phải ra đúng 1 dòng của Tường Vân
select id, name, employment_type, workday_weights, workday_weights_from_month
from public.employees
where name ilike '%Tường Vân%';
