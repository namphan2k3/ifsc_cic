# 07. Bảng Kế Hoạch Triển Khai Chi Tiết (Task Board)

Các màn hình được **tách riêng biệt, rõ trách nhiệm** (không nhồi nhét chung 1 chỗ), đồng thời tích hợp đầy đủ **08 tiện ích vận hành "chống lười" & hệ thống văn bản hành chính Nhà nước (`Nghị định 30/2020/NĐ-CP`)** đã đặc tả chi tiết trong `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`. Hệ thống xây dựng hoàn chỉnh để **vận hành độc lập 100% từ Phase 1 $\rightarrow$ Phase 5**, và để riêng phần đồng bộ CRM/ERP ở **Phase 6 (Mở rộng sau này)** trên nền kiến trúc đã chờ sẵn.

---

## Phase 0 – Khởi tạo Kiến trúc Nền tảng, Kỷ luật AI, Design System `CIC ERP` & Đặc tả Nghiệp vụ Sâu
- [x] **T0.1**: Thiết lập `AGENTS.md`, `.agent/rules/01..04`, `.agent/workflows/*` và trọn bộ tài liệu `docs/00..09`.
- [x] **T0.2**: Khởi tạo Base Project Next.js 14 App Router + TypeScript Strict + Tailwind CSS + Design Tokens `CIC ERP` (`Inter`, `Outfit`, `Fira Code`, `.cic-grid-*`).
- [x] **T0.3**: Xây dựng tầng cốt lõi `env.ts`, `repo-factory.ts`, `erp-seam.ts` (kèm bộ lọc `Smart Paste`), `nd30-format.ts` (chuẩn đánh số & ngày tháng Phụ lục I – NĐ 30/2020/NĐ-CP), Dual Auth Session Guards, thực thể mẫu `products` (có Download Hub) và SQL `0001_init_cic_license_schema.sql` (13 nhóm bảng cô lập trong `cic_license`).
- [x] **T0.4**: Kịch bản `secret-scan.mjs` và bộ kiểm thử rào chắn tự động `guardrails.test.ts`.
- [x] **T0.5**: Đặc tả chặt chẽ quy chuẩn **Biên bản bàn giao / Giấy xác nhận bản quyền chuẩn Nghị định 30/2020/NĐ-CP (`PDF` + `.docx` + QR)** và **08 tiện ích vận hành nâng cao** vào `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`.

---

## Phase 1 – Bộ UI Components Dùng Chung Chuẩn `CIC ERP` & Xác Thực 2 Cổng (+ `Email OTP 6 Số`)
- [x] **T1.1**: Bộ UI dùng chung (`src/components/ui/`): `<SlideOverPanel />` (360° Drawer trên Radix Dialog), `<ConfirmDialog />` (Radix AlertDialog), `<ToastProvider />` (`sonner`), `<CicDataGrid />` (`@tanstack/react-table` + `.cic-grid-*`), `<FilledInput />` / `<SearchCombobox />` (`cmdk`), `<SmartPasteZone />`.
- [x] **T1.2**: App Shell Web Quản trị (`/admin` – Sidebar `208px` chia 6 nhóm menu rõ ràng + Header `64px` có tìm nhanh `Ctrl+K` & nút `⚡ Bàn giao Key nhanh`) & App Shell Cổng Khách hàng (`/portal` – 5 menu tách biệt + thẻ định danh đơn vị/MST).
- [x] **T1.3**: Thực thể `admin-users` (5-file, băm `scrypt`) + Màn hình Đăng nhập `/admin/login`, Quản lý Tài khoản Nội bộ `/admin/users` & Phân quyền RBAC 3 vai trò.
- [x] **T1.4**: Thực thể `customers` & `customer-contacts` (5-file) + Luồng Đăng nhập Kép Cổng Khách hàng `/portal/login`: **Tab 1: `Email OTP 6 chữ số` không cần mật khẩu** (băm SHA-256, hạn 5 phút, khóa sau 5 lần sai, hỗ trợ chọn công ty nếu 1 email quản trị nhiều đơn vị) + **Tab 2: Mật khẩu, Quên mật khẩu & Đặt lại mật khẩu 1 lần**.

---

## Phase 2 – Danh Mục, Sản Phẩm (`Download Hub`), Khách Hàng (`Auto-lookup MST`) & Hợp Đồng (`/admin`)
- [x] **T2.1**: Thực thể `catalogs` & Màn hình **Danh mục Thuộc tính** (`/admin/catalogs` – quản lý động *Hãng, Loại phần mềm, Kiểu license, Thời hạn, Hình thức chuyển giao*).
- [x] **T2.2**: Màn hình **Sản phẩm Phần mềm** (`/admin/products` – CRUD phần mềm đa hãng, cơ chế tính hạn & cấu hình **`Download & Setup Hub`**: `installerUrl`, `guideUrl`, `deactivationNote`).
- [x] **T2.3**: Màn hình **Danh sách Khách hàng** (`/admin/customers` – tích hợp **Tra cứu tự động tên pháp nhân & địa chỉ theo Mã số thuế (`Auto-lookup MST` timeout 3s, xử lý chi nhánh 13 số)**, phân loại Doanh nghiệp / Cơ quan Nhà nước / Cá nhân, Import/Export Excel, xem 360° khách hàng).
- [x] **T2.4**: Màn hình chuyên biệt **Tài khoản Cổng Khách hàng** (`/admin/portal-accounts` – mở/khóa tài khoản `qlkh.cic.com.vn`, gửi email kích hoạt & đặt lại mật khẩu tập trung).
- [x] **T2.5**: Thực thể `contracts` & Màn hình **Hợp đồng / Đợt cấp Key** (`/admin/contracts` – quản lý đợt bàn giao bản quyền, theo dõi số lượng mua vs. số lượng đã cấp, lưu Email Sale phụ trách).

---

## Phase 3 – Kho Keys, Cấp Key (`Smart Paste` + `⚡ Bàn Giao Nhanh`) & Văn Bản Chuẩn Nhà Nước (`Nghị Định 30`)
- [x] **T3.1**: Thực thể `key-pool` & Màn hình **Kho dữ liệu Keys** (`/admin/key-pool` – chỉ dự trữ bản quyền không trôi hạn theo `BD-19`; nhập/dán `Smart Paste` 2 bước `Dry-Run Preview → Atomic Commit` khử ký tự ẩn `\u200B`, cảnh báo dấu tiếng Việt, phát hiện trùng nội bộ & DB theo Partial Unique `UPPER(key_code)`, mặc định chọn sản phẩm phi thuê bao & cảnh báo mềm khi chọn gói thuê bao `BR-3.1.5`, kiểm tra trạng thái trong kho & xuất cấp `FIFO` khớp `(product_id, version, license_type_label)`).
- [x] **T3.2**: Thực thể `license-keys` & Màn hình **Danh sách Key Khách hàng** (`/admin/customer-keys` – lọc đa chiều, Xuất Excel, tự chọn nguồn cấp thông minh `BD-19` giữa *Nhập thẳng Key hãng (Theo đơn)* cho thuê bao & *Rút FIFO từ Kho dự trữ* cho bản quyền vĩnh viễn có tồn kho, tính hạn cuối tháng `BD-11`, cảnh báo vượt SL `BD-02`, cấp lẻ/Demo kèm lý do `BR-3.2.6`, Ngăn trượt chi tiết 2 Tab kèm khung Phân bổ máy trạm & Thu hồi trả Kho `BD-10` có nhắc văn bản NĐ 30 `BR-3.2.5`).
- [x] **T3.3**: Bộ máy **Kết nhập Excel & `Smart Paste` (`Ctrl+V` từ Clipboard) 2 bước** (`Dry-Run Preview` khử ký tự ẩn `\u200B`, cảnh báo gõ nhầm dấu tiếng Việt, báo lỗi trùng $\rightarrow$ `Atomic Commit` ghi nguyên tử — đã tích hợp đồng bộ trong Kho Keys, Cấp Key & Wizard Bàn giao nhanh).
- [x] **T3.4**: Luồng **`⚡ Bàn giao Key nhanh` (`1-Click Smart Handover Wizard`)** trên 1 ngăn trượt duy nhất (hỗ trợ mở 1-click từ nút **`Nhập & Gán Key`** trên `/admin/contracts?quickHandover=1&contractId=<id>` tự điền sẵn Khách hàng + Hợp đồng + dòng SKU còn thiếu Key + chế độ nhập phù hợp `BD-19`): Tra MST tạo/chọn Khách hàng + Tạo/chọn Hợp đồng (`BR-3.3.4` tự sinh `contract_items`) + Nhập thẳng Key hãng hoặc rút `FIFO` từ Kho + Bật tài khoản Portal (giữ nguyên mật khẩu nếu khách cũ đã có tài khoản `BR-3.3.2`) + Phát hành Biên bản NĐ 30 (`BBBG-CIC`) & Xếp hàng gửi Email hậu kỳ (`BR-3.3.3`) với pre-flight nguyên tử (`BR-3.3.1`).
- [x] **T3.5**: Thực thể `handover-documents`, Màn hình **Biên bản & Giấy xác nhận** (`/admin/handover-docs`) + Engine xuất **Word `.docx` (`docx` + `qrcode`) & In/Lưu PDF A4 chuẩn Phụ lục I – Nghị định 30/2020/NĐ-CP** (*Biên bản bàn giao `BBBG-CIC`* 2 bên ký & *Giấy xác nhận quyền sử dụng `GXN-CIC`* hỗ trợ cả nguồn danh mục HĐ lẫn chọn Key, ép `summary_only`) + Trang tra cứu QR công khai `/verify/[code]` không lộ Mã Key & không lộ `revokedReason` nội bộ, có link bấm thẳng sang bản thay thế.

---

## Phase 4 – Cổng IT Khách Hàng (`qlkh.cic.com.vn` – `Inline Edit` & `Self-Checkin`)
- [x] **T4.1**: Middleware ánh xạ `qlkh.cic.com.vn` $\rightarrow$ `/portal/**` (Allowlist API chặt + `x-forwarded-host` nhiều lớp + `portalHref`), **Live Revocation Check** (`GET /api/portal/auth/logout?reason=locked`), **Tenant Switcher đa công ty** chống ghi chéo tab (`x-portal-customer-id` `409` + `BroadcastChannel`), Trang **Tổng quan Bản quyền** (`/portal` — 4 KPI đồng nhất `computeEffectiveVendorStatus`, Download Hub Mini, tải `.docx` NĐ 30 khóa tenant) & **Hồ sơ Tài khoản** (`/portal/profile` — đổi mật khẩu đồng bộ đa công ty).
- [x] **T4.2**: Màn hình riêng **Bản quyền CIC cung cấp** (`/portal/cic-keys` – ẩn mặc định & che `••••` Key đã thu hồi `BR-4.2.1`, khóa cứng trường gốc `BD-06`, chuẩn hóa MAC 12 hex & tự suy diễn `in_use` `BR-4.2.2`, nút tải **Bộ cài & Hướng dẫn** theo sản phẩm, chế độ **Sửa nhanh tại chỗ như Excel (`Inline Grid Editing`)**, và **Xuất/Nhập Excel 2 bước `<= 2.000 dòng`** chống CSV Formula Injection `BR-4.2.3`).
- [x] **T4.3**: Luồng **`🔗 Link Kỹ sư Tự khai báo máy` (`/checkin/[token]`)**: IT tạo link đơn / hàng loạt (cảnh báo ghi đè link cũ + xuất CSV 1 chạm `BR-4.3.1`), thu hồi link qua `<ConfirmDialog />`, trang công khai Rate Limit `25 req/phút` không lộ dữ liệu người cũ (`BR-4.3.2`) kèm copy lệnh `hostname & getmac`, ghi đè sạch toàn bộ 8 trường kể cả `customerNote = NULL` và **tự hủy hiệu lực nguyên tử (`One-Time Burn` `410 Gone`)** ngay sau 1 lần gửi (`BR-4.3.3`).
- [x] **T4.4**: Màn hình riêng **Phần mềm Tự quản lý** (`/portal/internal-keys` – khách toàn quyền CRUD, Inline Edit, Xuất/Nhập Excel 2 bước, hỗ trợ Volume Key/MAK cảnh báo trùng mềm `(keyCode, pcName)` `BR-4.4.1`, hạn mức `3.000` bản ghi/đơn vị & khóa cứng không chạm Key CIC `BR-4.4.2`) + Màn hình **Yêu cầu Hỗ trợ Kỹ thuật 2 chiều** (`/portal/support` ↔ `/admin/support-requests` – tự điền `oldPcInfo` + nhắc `deactivationNote`, chống trùng `409 Conflict` + Partial Unique Index `0003` `BR-4.4.3`, phân quyền động theo Capability & Data Scope `BR-4.4.4`, đồng bộ 1 chạm trạng thái máy của Key `BR-4.4.5`, nối trực tiếp `openSupportCount` vào KPI `/portal`).

---

## Phase 5 – Dashboard `Recharts`, Check OpenAPI Hãng, Email Tự Động & PostgreSQL
- [x] **T5.1**: Màn hình **Tổng quan Quản trị** (`/admin` – 5 thẻ KPI có glow & progress bar, dải 6 thẻ trạng thái Vòng đời Key nền pastel đồng bộ `BD-16`, biểu đồ `Recharts` 12+3 tháng cột cam + miền gradient cyan/hồng & Donut 7 màu, Top 10 Key sắp hết hạn + Yêu cầu hỗ trợ chờ xử lý, lọc Data Scope chuẩn `BD-04` và deep-link `?status=`/`?search=` sang các màn hình con).
- [x] **T5.2**: Xây dựng tầng **OpenAPI Hãng tùy chọn (tắt mặc định `BD-18`)** (`VendorOpenApiHttpAdapter` cache RSA 15p/timeout 8s/retry 1 + `VendorOpenApiMockAdapter` 4 kịch bản), mã hóa bí mật AES-256-GCM chống ghi đè chuỗi che (`BR-5.2.3`), thực thể `key-check-logs` & `integration-sync-logs`, công tắc Bật/Tắt tập trung (`/api/admin/integrations/vendor-api`), và Worker quét hạn định kỳ 2 pha có khóa chống chạy chồng chéo `409` (`BR-5.2.4`) + Smart Diff Logging (`BR-5.2.5`) + bảo vệ `No-Null-Overwrite` (`BR-5.2.1`).
- [x] **T5.3**: Bộ 3 màn hình Email tách biệt: **Mẫu Email** (`/admin/email-templates` — 8 mẫu chuẩn hệ thống, whitelist chèn biến, Live Preview `<iframe sandbox="" />`, Gửi thử, Khôi phục mặc định), **Cấu hình Lịch nhắc hạn** (`/admin/alert-rules` — 6 mốc chuẩn `-30, 0, +30, +60` & `+365, +730`, Unique `(ruleType, offsetDays)`, Dry-Run & Gửi ngay), **Lịch sử Email** (`/admin/email-logs` — lọc đa chiều, băng rôn cảnh báo `testRedirectEmail`, `<iframe sandbox="" />`, khóa Resend với `portal_auth` `BR-5.3.4`, Gửi lại tất cả lỗi) + Digest Engine chống trùng `Asia/Ho_Chi_Minh` có cửa sổ quét bù 3 ngày (`BR-5.3.1` → `BR-5.3.6`) + Nodemailer SMTP / SimulatedMailer chuẩn `cic-web` + Cron `POST /api/internal/jobs/send-alert-emails`.
- [x] **T5.4A**: Màn hình **Kết nối & Tích hợp** (`/admin/integrations` – AES-256-GCM cho bí mật SMTP/OpenAPI/CIC ERP, băng rôn cảnh báo `Test Redirect Email`, kiểm tra kết nối, chạy đồng bộ hạn bất đồng bộ `202` + bảng `integration_sync_logs`) & **Nhật ký Audit** (`/admin/audit-logs` – bất biến, tự động ẩn secret/password/token/OTP `BR-5.4.1`, Xuất CSV chống Formula Injection `BR-5.4.2`) + Migration `0004_phase5_automation_and_audit.sql` (hoàn thiện 100% Mock Demo cho khách duyệt).
- [ ] **T5.4B**: *(Đang triển khai theo 5 Đợt trên Supabase Cloud Demo)*:
  - [x] **Đợt 1**: Tầng PostgreSQL Pool `src/lib/db/pool.ts` (`AsyncLocalStorage` transaction + Supabase TLS), Migration `0005_align_db_schema_for_phase5.sql` (cô lập `cic_license`, 20 bảng, 0 chạm `public`), nâng cấp `GET /api/health`, `npm run db:migrate` & `npm run db:seed:demo` (kèm dữ liệu mẫu đối chiếu `CIC ERP`, đã verify live trên Supabase Cloud).
  - [x] **Đợt 2**: Hoàn thiện 6 `db.repo.ts` nền tảng (`admin-users`, `catalogs`, `products`, `customers`, `customer-contacts` kèm đồng bộ mật khẩu đa công ty `BD-07` & khóa OTP 5 lần nguyên tử, `system-settings` mã hóa AES-256-GCM) — đã test live 100% trên Supabase Cloud.
  - [x] **Đợt 3**: Hoàn thiện 5 `db.repo.ts` nghiệp vụ lõi (`contracts` + `contract_items`, `key-pool` với `FOR UPDATE SKIP LOCKED` & trả kho `BD-10`, `license-keys` + `db-mappers.ts` kèm `One-Time Burn` & `BR-5.2.1`, `handover-documents` đánh số NĐ 30 nguyên tử qua `pg_advisory_xact_lock`, `support-requests` chống trùng `409` `BR-4.4.3`) + fix `pgTypes.setTypeParser(1082)` chống lệch ngày múi giờ `+07:00` — đã test live trên Supabase Cloud & kiểm thử tương tác qua Chrome DevTools MCP (`DATA_SOURCE=db`).
  - [ ] **Đợt 4 → 5**: Hoàn thiện 6 `db.repo.ts` Automation/Email/Audit (`key-check-logs`, `integration-sync-logs`, `email-templates`, `alert-rules`, `email-logs` + `email_alert_dispatches`, `audit-logs`), bật `DATA_SOURCE=db` toàn hệ thống, cấu hình Vercel + Supabase Cloud Demo & test E2E trọn luồng.

---

## Phase 6 – Mở Rộng Về Sau (`Chỉ Bật Khi Có Nhu Cầu Thực Tế`)
- [ ] **T6.1**: Cài đặt `CicErpHttpAdapter` kết nối API Hợp đồng Phần mềm từ `CIC ERP` (tự động khớp `tax_code` & đổ dữ liệu vào `/admin/contracts` + `/admin/customers` theo quy tắc `Non-Destructive Merge`, lưu log tại `integration_sync_logs`).
- [x] ~~**T6.2**~~ — **[ĐÃ BỎ — `DROP-01` / `BD-14`]**: *Báo cáo Kiểm kê Tài sản Phần mềm PDF (`IT Asset Audit Report`) & Phân hệ Báo cáo riêng* — Chủ động cắt bỏ vì web CUBA cũ không có và người dùng thực tế chỉ dùng **Xuất Excel 1 chạm** trực tiếp trên từng bảng danh sách *(0 ảnh hưởng code/DB)*.
