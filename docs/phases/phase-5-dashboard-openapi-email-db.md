# Đặc Tả Nghiệp Vụ Phase 5 — Dashboard, OpenAPI Hãng, Email Tự Động & PostgreSQL

> [!NOTE]
> - **Trạng thái:** 🟡 **KHUNG NGHIỆP VỤ (DRAFT)** — Sẽ rà soát chốt sâu từng rule `BR-5.*` và dựng HTML Prototype ngay sau khi hoàn thành Phase 4.
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-01` → `BD-14`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md) và [`docs/06-tich-hop-erp-va-hang.md`](../06-tich-hop-erp-va-hang.md).

---

## 1. Mốc 5.1 — Tổng quan Quản trị (`/admin`)
- 5 thẻ KPI có glow + dải thẻ trạng thái Vòng đời Key nền pastel.
- Biểu đồ `Recharts` chuẩn `CIC ERP` (cột cam `#f97316`, đường xu hướng gradient cyan `#22d3ee` / hồng `#f472b6`, lưới ngang nét đứt `#e2e8f0`) & bảng top Key sắp hết hạn cần ưu tiên xử lý.

---

## 2. Mốc 5.2 — Tích hợp OpenAPI Hãng (GstarCAD / enjiCAD)
- Check trực tiếp từng Key & Worker quét định kỳ, lưu full payload vào `cic_license.key_check_logs`.
- **Quy tắc bảo vệ ngày hết hạn dự kiến**: **Chỉ cập nhật `expired_at` từ API hãng khi hãng trả về ngày hạn hợp lệ (khác `null`)** — tuyệt đối không lấy `null` đè mất ngày hạn hợp đồng dự kiến đối với Key chưa kích hoạt trên máy trạm.

---

## 3. Mốc 5.3 — Hệ thống Email Tự Động (3 Màn Tách Biệt)
- **Mẫu Email** (`/admin/email-templates`)
- **Cấu hình Lịch nhắc hạn** (`/admin/alert-rules`)
- **Lịch sử Email** (`/admin/email-logs`)
- Worker gửi **Digest Email** gom theo từng khách hàng + tự gửi thông báo cho `sale_owner_email`, cho phép bấm **`Resend`** khi gặp lỗi SMTP.

---

## 4. Mốc 5.4 — Kết nối, Nhật ký Audit, PostgreSQL (`cic_license`) & Migrate `:8080`
- Màn hình **Kết nối & Nhật ký Audit** (`/admin/integrations`, `/admin/audit-logs`).
- Hoàn thiện 100% `db.repo.ts` cô lập tuyệt đối trong schema `cic_license.*` trên PostgreSQL / Supabase.
- Công cụ chuyển đổi dữ liệu từ hệ thống CUBA `:8080` cũ đảm bảo toàn vẹn, không mất mát dữ liệu.
