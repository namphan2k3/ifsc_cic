# 08. Nhật Ký & Quy Tắc An Toàn Update Production (`cic_license`)

> [!CAUTION]
> **NGUYÊN TẮC BẤT BIẾN DÀNH CHO AI & NGƯỜI VẬN HÀNH:**
> 1. **Cô lập tuyệt đối trong schema `cic_license`**: Mọi lệnh SQL tạo bảng, thêm cột, tạo index/function trên Production chỉ được phép chạy trong `cic_license.*`. Tuyệt đối không chạm vào `public.*`, `auth.*`, hay schema của **CIC ERP** / **`cic_robotics`**.
> 2. **CẤM chạy `--seed` hoặc `--reset` trên Production**: Mọi thao tác nạp dữ liệu mẫu chỉ phục vụ môi trường Local/Test.
> 3. **Giữ cố định khóa mã hóa & phiên**: Không thay đổi tùy tiện `SETTINGS_ENCRYPTION_KEY`, `ADMIN_SESSION_SECRET`, `PORTAL_SESSION_SECRET` trên server đang chạy.
> 4. **Bắt buộc ghi nhật ký**: Mọi đợt cập nhật có thay đổi DB/Migration, Biến môi trường `.env`, Auth hoặc Cron Worker phải ghi bổ sung một mục mới theo ngày `## [YYYY-MM-DD]` ngay đầu **Phần 3** bên dưới trước khi deploy.

---

## 1. Quy Trình Cập Nhật Production Chuẩn (4 Bước)
1. **Sao lưu riêng schema `cic_license`** trước khi chạy bất kỳ thay đổi DB nào (`pg_dump --schema=cic_license`).
2. **Đối chiếu Phần 3 bên dưới** để kiểm tra các biến môi trường mới trong `.env.production` và thực thi các file SQL migration mới trong `supabase/migrations/`.
3. **Chạy kiểm định & Build phát hành**: `npm run ci:gate && npm run build`, sau đó khởi động lại riêng service của ứng dụng Quản lý Key (không restart container PostgreSQL dùng chung).
4. **Kiểm tra sức khỏe sau Deploy**: Gọi `GET /api/health` xác nhận trạng thái `200 OK`.

---

## 2. Mẫu Ghi Nhật Ký Cho Các Đợt Cập Nhật Tiếp Theo
```markdown
## [YYYY-MM-DD] – <Tóm tắt ngắn gọn đợt cập nhật>
- **Phạm vi thay đổi:** ...
- **Biến môi trường (`.env.production`):** Không đổi / Thêm `<TEN_BIEN>=...`
- **Database (`cic_license`):** Không đổi / Chạy file migration `000X_...sql`
- **Kiểm tra sau deploy:** ...
```

---

## 3. Nhật Ký Cập Nhật Theo Ngày (Mới Nhất Ở Trên)

## [2026-12-04] – Siết chặt bảo mật Đăng nhập (Brute-Force Rate Limit, Live Revocation Admin, Gửi Email OTP/Reset thật) & Mở rộng chỉnh sửa biểu mẫu NĐ 30 trước khi phát hành
- **Phạm vi thay đổi:**
  - **Chống Brute-Force đăng nhập & OTP (`src/lib/auth/login-rate-limit.ts`)**: Khóa tạm thời `15 phút` (`429 Too Many Requests` kèm header `Retry-After`) sau `5` lần nhập sai mật khẩu trên cùng `(IP, tài khoản)` hoặc `15` lần trên 1 IP tại `/api/admin/auth/login` và `/api/portal/auth/login`; giới hạn `5 lượt / 15 phút / IP` tại `/api/portal/auth/otp-request` và `/api/portal/auth/forgot-password`; đồng thời ghi vết `auth.login_failed` vào `audit_logs`.
  - **Live Revocation cho Quản trị CIC (`src/lib/auth/admin-session.ts`, `src/lib/auth/server-session.ts`, `src/app/admin/(protected)/layout.tsx`)**: Mọi API Route và Layout Admin đều đối chiếu trực tiếp `cic_license.admin_users` (`isActive`, `role`), tự động thu hồi cookie ngay lập tức qua `GET /api/admin/auth/logout?reason=locked` nếu tài khoản bị khóa hoặc hạ quyền giữa phiên.
  - **Nối SMTP Email thật cho Portal Auth (`src/features/customer-contacts/portal-auth-mailer.ts`)**: `requestLoginOtp`, `requestPasswordReset`, và `sendActivationLink` sử dụng mẫu `PORTAL_OTP` / `PORTAL_RESET_PASSWORD` kết hợp `emailLogsService.dispatchAndSendEmail(..., triggerType: "portal_auth")` để gửi email thật qua SMTP và lưu vết khóa gửi lại (`BR-5.3.4`).
  - **Mở rộng chỉnh sửa Văn bản Pháp lý NĐ 30 trước khi phát hành**: Bổ sung ô sửa **Giấy ủy quyền Bên Giao (`senderAuthNote`)**, **Địa chỉ & Điện thoại Bên Nhận** (`receiverAddressOverride`, `receiverPhoneOverride`), và **Danh sách Căn cứ pháp lý (`legalBases`)** ngay trong Ngăn trượt lập văn bản (`create-handover-doc-parties-fields.tsx`); làm sạch chuỗi tên đại diện mẫu trong `scripts/erp-demo-samples.mjs`.
- **Biến môi trường (`.env.production`):** Không đổi.
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Thử nhập sai mật khẩu Admin/Portal 5 lần xác nhận lần thứ 6 trả `429`; khóa 1 tài khoản Admin ở tab khác xác nhận bị đăng xuất ngay sang `?reason=locked`; bấm Quên mật khẩu / Nhận mã OTP trên Portal xác nhận ghi nhận log `portal_auth` và gửi email thật qua SMTP; mở `/admin/handover-docs` → **Lập văn bản NĐ 30** xác nhận sửa được đầy đủ Căn cứ pháp lý, Giấy ủy quyền và Địa chỉ/SĐT Bên Nhận trước khi phát hành.

## [2026-12-04] – Khắc phục triệt để lỗi `(EMAXCONNSESSION)` trên Vercel Serverless (`Transaction Pooler :6543`, `max=2`, Retry & Tắt prefetch Sidebar)
- **Phạm vi thay đổi:**
  - Nâng cấp `src/lib/db/pool.ts`:
    - Bổ sung `resolvePoolConnectionString()`: tự động chuyển URL Supabase Supavisor `*.pooler.supabase.com:5432` (Session Mode giới hạn 15 kết nối toàn dự án) sang **Transaction Mode `:6543`** (chịu tải hàng trăm kết nối Serverless song song; giữ nguyên `pg_advisory_xact_lock` an toàn ở phạm vi transaction).
    - Tinh chỉnh pool theo môi trường: trên Vercel/Serverless hạ xuống `max: 2`, `idleTimeoutMillis: 5_000` (tránh giữ kết nối rỗi suốt 30s), gắn `pool.on("error")` và cơ chế tự thử lại 2 lần (`120ms / 280ms + jitter`) khi gặp lỗi nghẽn kết nối nhất thời (`EMAXCONNSESSION` / `53300`).
  - Gắn `prefetch={false}` cho các link điều hướng trong Sidebar Admin ([admin-app-shell.tsx](file:///d:/Workspace/IFSC-CIC/src/components/admin/admin-app-shell.tsx)) và Portal ([portal-app-shell.tsx](file:///d:/Workspace/IFSC-CIC/src/components/portal/portal-app-shell.tsx)) để tránh Next.js bắn đồng loạt 12+ request `force-dynamic` SSR DB mỗi khi vừa vào trang.
- **Biến môi trường (`.env.production` / `.env.local` / Vercel):** Bổ sung biến tùy chọn `DATABASE_POOL_MODE` (`auto` | `transaction` | `session`, mặc định `auto` tự dùng cổng `:6543` cho `*.pooler.supabase.com`). Khuyến nghị đặt sẵn cổng `:6543` trong `DATABASE_URL` trên Vercel Production (chừa cổng `:5432` cho máy local chạy `npm run db:migrate`).
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Điều hướng nhanh liên tục giữa `/admin/customer-keys`, `/admin/contracts`, `/admin/customers`, `/admin/handover-docs` và mở nhiều tab cùng lúc, xác nhận không còn lỗi `EMAXCONNSESSION` trong Vercel Logs.

## [2026-12-04] – Gia cố Production (Transaction nguyên tử đa bảng, Siết Data Scope `BD-04`, Bổ sung Audit Log toàn diện & Cấu hình Vercel Cron)
- **Phạm vi thay đổi:**
  - **Transaction nguyên tử đa bảng (`withOptionalDbTransaction`)**: Bổ sung `withOptionalDbTransaction()` trong `src/lib/db/pool.ts` và bọc nguyên tử toàn bộ giao dịch ghi nhiều bảng trong `quickHandoverService.execute()` (`customer → contract → keys → key_pool FIFO → handover_documents → customer_contacts`), `licenseKeysService.issueCustomerKeys()`, và `licenseKeysService.revokeCustomerKey()` khi chạy `DATA_SOURCE=db` (tự động `ROLLBACK` toàn phần nếu bất kỳ bước con nào lỗi, không để lại dữ liệu nửa vời).
  - **Siết phân quyền dữ liệu `BD-04` (`all` / `unit` / `own`)**: Bổ sung helper `src/lib/auth/admin-data-scope.ts` (`resolveAdminVisibleCustomerIds`, `isCustomerIdVisibleForAdmin`, `filterByCustomerScope`) và áp dụng đồng nhất tại cả API (`/api/admin/customers{,/[id]}`, `/api/admin/customer-keys`, `/api/admin/contracts`, `/api/admin/handover-docs{,/[id]/docx}`, `/api/admin/portal-accounts`) lẫn 5 Server Pages Admin tương ứng — đảm bảo `sales_viewer` (`dataScope: "own"`) không thể xem hoặc tải tài liệu của khách hàng ngoài phạm vi phụ trách.
  - **Nhật ký Audit bất biến toàn diện**: Bổ sung `auditLogsService.recordAuditSafe()` kèm `extractRequestIp()` trên toàn bộ API ghi trọng yếu còn lại (`quick-handover`, `customer-keys` cấp/sửa, `customers` tạo/sửa, `contracts` tạo/sửa, `handover-docs` phát hành, `portal-accounts` tạo/sửa/gửi kích hoạt, `users` tạo/sửa).
  - **Tối ưu hiệu năng `listCustomerKeys`**: Gộp lọc tìm kiếm thành 1 lượt tải duy nhất thay vì đọc & enrich 2 lần toàn bảng khi có tham số `search`.
  - **Cấu hình lịch Cron Production (`vercel.json`)**: Mở hỗ trợ `GET` (dùng chung chốt chặn `verifyCronBearerToken` `timingSafeEqual` và vẫn bị chặn `404` trên `PORTAL_HOSTNAME`) tại `/api/internal/jobs/sync-vendor-keys` & `/api/internal/jobs/send-alert-emails`, đồng thời bổ sung `vercel.json` hẹn giờ tự động chạy hàng ngày (`0 19 * * *` UTC = `02:00 VN` và `30 0 * * *` UTC = `07:30 VN`).
- **Biến môi trường (`.env.production` / Vercel):** Không thêm biến mới — đảm bảo đã cấu hình `CRON_SECRET` (`>= 32` ký tự) trên Vercel Production để Vercel Cron tự đính kèm `Authorization: Bearer <CRON_SECRET>` khi gọi 2 endpoint trên.
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Đăng nhập bằng `sales_viewer` (`tuan.lm@cic.com.vn`) xác nhận chỉ thấy khách hàng phụ trách trên mọi màn hình Admin và nhận `403` khi gọi trực tiếp `/api/admin/customers/<id_khach_khac>`; kiểm tra `/admin/audit-logs` ghi đủ bản ghi khi tạo khách hàng / cấp Key / bàn giao nhanh; kiểm tra tab **Cron Jobs** trên Vercel Dashboard hiển thị đủ 2 lịch chạy.

## [2026-12-04] – Nâng cấp tầng Tra cứu MST tự động sang kiến trúc Pluggable Adapter (`Casso Open Platform IDKit` + fallback `VietQR v2`)
- **Phạm vi thay đổi:**
  - Xây dựng module kiến trúc Adapter có thể thay thế nhà cung cấp dễ dàng tại `src/lib/integrations/tax-lookup/` (`types.ts`, `casso-idkit.adapter.ts`, `vietqr-legacy.adapter.ts`, `index.ts`):
    - `CassoIdkitTaxLookupAdapter`: gọi OAuth2 2 bước (`POST /oauth/token` + `GET /idkit/v1/business/{taxCode}` & `/household/{taxCode}` cho MST 12 số) hoàn toàn ở backend, cache JWT in-memory (~14 phút, chống chạm hạn mức `30 req/phút/IP`, gộp request đồng thời), tự lấy lại token 1 lần nếu gặp `401`, nhận diện trạng thái hoạt động MST (`isTaxActive`) từ dữ liệu Tổng cục Thuế (`gdt.gov.vn`).
    - `VietQrLegacyTaxLookupAdapter`: dự phòng tự động khi Casso chưa cấu hình hoặc tạm gián đoạn (`429`/`502`), giới hạn cứng timeout `3.000ms` (`BR-2.3.3`).
  - Nối `customersService.lookupTaxCode()` qua `lookupTaxCodeExternal()`, mở rộng hỗ trợ MST 12 số (hộ kinh doanh) và gắn cảnh báo trạng thái nếu MST đã ngừng hoạt động.
- **Biến môi trường (`.env.production` / `.env.local` / Vercel):** Bổ sung 4 biến tùy chọn trong `src/lib/env.ts` và `.env.example`: `TAX_LOOKUP_PROVIDER` (`auto` | `casso` | `vietqr` | `none`, mặc định `auto`), `CASSO_IDKIT_APP_ID`, `CASSO_IDKIT_APP_SECRET` (khuyến nghị dùng Private App Key từ `open.casso.vn` khi Go-Live), và tùy chọn `CASSO_IDKIT_BASE_URL`.
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Mở `/admin/customers` $\rightarrow$ **Thêm khách hàng**, nhập MST `0316794479` hoặc `0100106169` bấm **Tra cứu MST tự động**, xác nhận điền đúng tên pháp nhân + địa chỉ + tỉnh/TP từ `casso_idkit` trong < 1 giây.

## [2026-12-04] – Tự động kích hoạt SMTP thật theo biến `.env` (tương thích chuẩn `cic-web`) & chặn rò gửi thật khi chạy `vitest`
- **Phạm vi thay đổi:**
  - Nâng cấp `systemSettingsService.getPublicSmtpConfig()` và `getRuntimeSmtpConfig()` trong `src/features/system-settings/service.ts`: khi bảng `cic_license.system_settings` (`smtp_config`) chưa lưu tài khoản SMTP riêng nhưng môi trường đã cấu hình đủ `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (giống chuẩn `cic-web`), hệ thống tự kích hoạt `mode: "smtp"` cùng đúng `SMTP_PORT` (`587`/`465`), `SMTP_SECURE`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `ADMIN_NOTIFICATION_EMAIL` và `EMAIL_TEST_REDIRECT`.
  - Khóa cứng `env.NODE_ENV !== "test"` để các bộ test tự động (`vitest`) luôn chạy `SimulatedMailer`, không bao giờ gửi email thật ra ngoài ngay cả khi `.env.local` có cấu hình SMTP thật.
- **Biến môi trường (`.env.production` / `.env.local`):** Khi muốn bật gửi mail thật ngay qua env (không cần nhập tay trên `/admin/integrations`), khai báo `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `ADMIN_NOTIFICATION_EMAIL` (kèm `EMAIL_TEST_REDIRECT` trong giai đoạn Demo/UAT để chống gửi nhầm khách thật; xóa trống trước khi Go-Live Production).
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Đăng nhập `super_admin`, gọi `POST /api/admin/integrations/smtp/test` xác nhận `verify.ok = true, simulated = false` và hộp thư nhận được email thương hiệu CIC kèm banner đính kèm CID.

## [2026-12-04] – Hỗ trợ biến môi trường Supabase Integration trên Vercel (`POSTGRES_URL`) & bổ sung Favicon nhận diện thương hiệu CIC
- **Phạm vi thay đổi:**
  - Nâng cấp `loadServerEnv()` trong `src/lib/env.ts` để tự động nhận fallback `DATABASE_URL || POSTGRES_URL || POSTGRES_PRISMA_URL || POSTGRES_URL_NON_POOLING` (tương thích trực tiếp với Vercel Supabase Integration), vẫn giữ nghiêm luật bắt buộc đặt tường minh `DATA_SOURCE=db` và tắt `ALLOW_PREVIEW_MOCK` trên môi trường Production/Cloud DB.
  - Bổ sung bộ favicon chính thức của CIC (`src/app/icon.png` 256×256 và `src/app/apple-icon.png` 180×180 cắt gọn từ logo CIC nền trắng bo góc).
- **Biến môi trường (`.env.production` / Vercel):** Để bật DB thật trên Vercel (`https://ifsccic.vercel.app/`), bắt buộc đặt `DATA_SOURCE=db`, `ALLOW_PREVIEW_MOCK=false`, `DATABASE_SSL=true`, `DB_SCHEMA=cic_license`, có `DATABASE_URL` (hoặc `POSTGRES_URL` từ Supabase Integration) và 4 khóa bí mật >= 32 ký tự (`ADMIN_SESSION_SECRET`, `PORTAL_SESSION_SECRET` khác nhau, `SETTINGS_ENCRYPTION_KEY`, `CRON_SECRET`), sau đó **Redeploy**.
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Gọi `GET /api/health` xác nhận trả về `"dataSource": "db"`, `"connected": true`, `"tableCount": 20` và tab trình duyệt hiển thị icon CIC.

## [2026-12-04] – Triển khai Mốc 5.4B Đợt 1 (Tầng PostgreSQL Pool `src/lib/db/pool.ts`, Migration `0005`, Health DB Check & Script Migrate/Seed Demo Supabase Cloud)
- **Phạm vi thay đổi:**
  - Xây dựng tầng kết nối PostgreSQL cô lập `src/lib/db/pool.ts` (singleton `pg.Pool`, tự bật TLS cho Supabase Cloud qua `DATABASE_SSL`, hỗ trợ transaction lồng nhau tự động qua `AsyncLocalStorage` với `withDbTransaction`, `dbQuery`, `dbQueryOne`, `dbExec` và hàm kiểm tra sẵn sàng `pingDatabase()`).
  - Nâng cấp `GET /api/health` kiểm tra trực tiếp `SELECT 1` và số lượng bảng trong `cic_license` khi `DATA_SOURCE=db` (trả `200 healthy` hoặc `503 degraded`, không lộ `DATABASE_URL`).
  - Đối soát 100% 17 `DbRow` với `0001 → 0004` và bổ sung Migration `supabase/migrations/0005_align_db_schema_for_phase5.sql` (cô lập 100% trong `cic_license.*`, idempotent): bảng theo dõi `cic_license._schema_migrations`, cột `issued_count` trên `contract_items`, các cột bất biến `customer_snapshot`, `contract_code_snapshot`, `contract_signed_date_snapshot` trên `handover_documents` (`BD-09`), và `is_system_template` trên `email_templates`.
  - Tạo 2 CLI vận hành `scripts/db-migrate.mjs` (`npm run db:migrate`, có chốt chặn cấm chạm `public.*`/`auth.*`) và `scripts/seed-supabase-demo.mjs` (`npm run db:seed:demo`, chỉ chạy cho Demo/Staging khi đặt tường minh `ALLOW_DEMO_SEED=true` và chặn tuyệt đối khi `NODE_ENV=production`, nạp idempotent dữ liệu mẫu liên kết kèm 3 đơn vị & hợp đồng đối chiếu từ `CIC ERP` qua `scripts/erp-demo-samples.mjs`).
- **Biến môi trường (`.env.production`):** Bổ sung biến tùy chọn `DATABASE_SSL=true` (tự bật sẵn nếu `DATABASE_URL` trỏ tới Supabase Cloud `*.supabase.com` / `*.supabase.co`).
- **Database (`cic_license`):** Chạy tuần tự `0001` $\rightarrow$ `0002` $\rightarrow$ `0003` $\rightarrow$ `0004` $\rightarrow$ `0005_align_db_schema_for_phase5.sql` (hoặc chạy `npm run db:migrate`). Đã kiểm chứng trực tiếp trên Supabase Cloud Demo: `20` bảng tạo mới trong `cic_license`, `0` bảng tạo trong `public`.
- **Kiểm tra sau deploy:** Chạy `npm run db:migrate` (xác nhận idempotent 5/5 skipped khi chạy lại), kiểm tra `GET /api/health` với `DATA_SOURCE=db` trả về `200 OK` (`connected: true, schemaReady: true, tableCount: 20`).

## [2026-12-02] – Triển khai Mốc 5.4A (Màn hình Kết nối & Tích hợp `/admin/integrations`, Nhật ký Audit bất biến `/admin/audit-logs` & Migration `0004`)
- **Phạm vi thay đổi:**
  - Mở rộng `system-settings` bổ sung cấu hình `cic_erp_config` (chế độ Độc lập / Cầu nối Read-only chờ sẵn Phase 6) cùng mã hóa AES-256-GCM & chống ghi đè chuỗi che `••••` (`BR-5.2.3`).
  - Xây dựng thực thể 5 file chuẩn `src/features/audit-logs/` (chỉ đọc & ghi mới bất biến `BR-5.4.2`), tiện ích lọc bí mật đệ quy `redactSensitiveAuditFields` (`BR-5.4.1`), xuất CSV đối soát UTF-8 BOM chống Formula Injection, và gắn ghi Audit tự động fail-safe vào các API trọng yếu (đăng nhập Admin, cập nhật SMTP/OpenAPI/CIC ERP, chạy đồng bộ, sửa mẫu Email, thu hồi Key & văn bản NĐ 30).
  - Xây dựng 2 màn hình quản trị dành riêng cho `super_admin`: `/admin/integrations` (4 khối cấu hình SMTP + cảnh báo Go-Live `Test Redirect Email`, OpenAPI hãng tùy chọn tắt mặc định `BD-18`, CIC ERP Phase 6, bảng lịch sử đồng bộ tự động poll) và `/admin/audit-logs` (lọc đa chiều, xem JSON diff đã che bí mật, xuất CSV).
  - Bổ sung file migration `supabase/migrations/0004_phase5_automation_and_audit.sql` (cô lập 100% trong `cic_license.*`, idempotent): bảng `cic_license.email_alert_dispatches` kèm khóa ngoại `email_log_id` và `UNIQUE (license_key_id, alert_rule_id, target_date)` (`BR-5.3.2`), Partial Unique Index `uq_running_sync_job` chống chạy chồng chéo Worker (`BR-5.2.4`), `uq_cic_alert_rules_type_offset`, và các index tối ưu cho `key_check_logs`, `email_logs`, `audit_logs`, `integration_sync_logs`.
- **Biến môi trường (`.env.production`):** Không thêm biến mới (sử dụng lại `SETTINGS_ENCRYPTION_KEY`, `CRON_SECRET`, và nhóm biến SMTP đã bổ sung từ Mốc 5.2–5.3).
- **Database (`cic_license`):** Chạy tuần tự `0001` $\rightarrow$ `0002` $\rightarrow$ `0003` $\rightarrow$ `0004_phase5_automation_and_audit.sql` (100% idempotent, tuyệt đối không chạm `public.*` / `auth.*`).
- **Kiểm tra sau deploy:** Đăng nhập `super_admin` vào `/admin/integrations` kiểm tra lưu cấu hình SMTP/OpenAPI/CIC ERP giữ nguyên secret khi để trống, kiểm tra `Test Redirect Email` hiển thị băng rôn cảnh báo, chạy đồng bộ hạn trả `202 Accepted`, sang `/admin/audit-logs` xác nhận ghi đủ log với secret đã che `[REDACTED]` và tải thành công CSV đối soát.

## [2026-12-02] – Triển khai Mốc 5.3 (Hệ thống Email Tự Động: 3 Màn hình tách biệt, Digest Engine `Asia/Ho_Chi_Minh`, Nodemailer SMTP chuẩn `cic-web` & Cron `send-alert-emails`)
- **Phạm vi thay đổi:**
  - Cài đặt `nodemailer` và xây dựng bộ động cơ Email tại `src/lib/email/` (`cic-email-wrapper.ts` đồng bộ nhận diện thương hiệu CIC, `template-renderer.ts` HTML-escape 100% chống XSS `BR-5.3.5`, `mailer.ts` hỗ trợ `SimulatedMailerAdapter` mặc định & `NodemailerSmtpAdapter` chuẩn `SMTP_HOST/PORT/SECURE/USER/PASS`, hỗ trợ `testRedirectEmail` chặn gửi nhầm khách thật lúc UAT).
  - Xây dựng 3 thực thể 5 file chuẩn `email-templates` (8 mẫu hệ thống), `alert-rules` (6 mốc `-30, 0, +30, +60` & `+365, +730`, ràng buộc Unique `(ruleType, offsetDays)`), `email-logs` + bảng chống trùng `email_alert_dispatches` (`UNIQUE (licenseKeyId, alertRuleId, targetDate)`, cửa sổ quét bù 3 ngày giờ `Asia/Ho_Chi_Minh` `BR-5.3.2`).
  - Xây dựng 3 màn hình tách biệt `/admin/email-templates`, `/admin/alert-rules` (có `Dry-Run` & `Gửi ngay`), `/admin/email-logs` (có băng rôn cảnh báo Go-Live khi bật `testRedirectEmail`, xem nội dung trong `<iframe sandbox="" />`, khóa `Resend` cho `portal_auth` `BR-5.3.4`), và Cron Worker `POST /api/internal/jobs/send-alert-emails` (xác thực `CRON_SECRET`, bị chặn `404` trên `PORTAL_HOSTNAME`).
- **Biến môi trường (`.env.production`):** Bổ sung nhóm biến SMTP tương thích `cic-web` trong `.env.example` & `src/lib/env.ts` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `ADMIN_NOTIFICATION_EMAIL`, `EMAIL_TEST_REDIRECT`) — lưu ý đảm bảo `EMAIL_TEST_REDIRECT` để trống khi Go-Live Production!
- **Database (`cic_license`):** Sử dụng các bảng `email_templates`, `alert_rules`, `email_logs` đã có trong `0001_init_cic_license_schema.sql` *(bảng `cic_license.email_alert_dispatches` & ràng buộc Unique sẽ bổ sung vào Migration `0004_phase5_automation_and_audit.sql` ở Mốc 5.4A)*.
- **Kiểm tra sau deploy:** Gọi `POST /api/internal/jobs/send-alert-emails` thiếu token trả `401`, đúng `CRON_SECRET` trả `200`, kiểm tra gửi thử tại `/admin/email-templates`, chạy `Dry-Run` tại `/admin/alert-rules`, và kiểm tra `Resend` / khóa `portal_auth` tại `/admin/email-logs`.

## [2026-12-02] – Triển khai Mốc 5.2 (Cổng OpenAPI Hãng Tùy Chọn Tắt Mặc Định `BD-18`, Mã hóa AES-256-GCM, `key-check-logs` & Cron Worker Quét Hạn)
- **Phạm vi thay đổi:**
  - Xây dựng tiện ích mã hóa bí mật `src/lib/crypto-settings.ts` (AES-256-GCM ngẫu nhiên IV 12B + AuthTag 16B, chống ghi đè chuỗi che `••••` `BR-5.2.3`) và xác thực Cron Bearer token theo thời gian hằng `crypto.timingSafeEqual` (`Chốt chặn 10`).
  - Xây dựng tầng Adapter trung lập `src/lib/integrations/vendor-api/` gồm `VendorOpenApiHttpAdapter` (cache khóa RSA 15 phút, timeout cứng 8s, retry tối đa 1 lần với 429/502/503/504) và `VendorOpenApiMockAdapter` (mô phỏng 4 kịch bản) — **mặc định TẮT (`vendor_api_config.enabled = false`)** để hệ thống chạy độc lập hoàn toàn theo ngày hạn chốt lúc bàn giao (`BD-18`).
  - Xây dựng 3 thực thể 5 file chuẩn `system-settings`, `key-check-logs`, `integration-sync-logs` và các API: `GET/POST /api/admin/customer-keys/[id]/{check-logs,check-vendor}`, `POST /api/admin/key-pool/[id]/check-vendor`, `POST /api/admin/integrations/run-vendor-sync` (`202 Accepted`), `GET /api/admin/integrations/sync-logs/[id]`, và Worker định kỳ `POST /api/internal/jobs/sync-vendor-keys` (chặn cứng `404 JSON` trên `PORTAL_HOSTNAME` bởi `src/middleware.ts`).
  - Áp dụng đồng bộ toàn bộ chốt chặn nghiệp vụ: `BR-5.2.1` (`No-Null-Overwrite`), `BR-5.2.2` (chặn Key thu hồi / tự quản lý / không phải `vendor_api`), `BR-5.2.4` (khóa chống chạy chồng chéo `409 Conflict` + tự dọn lock treo > 15 phút), và `BR-5.2.5` (`Smart Diff Logging` không ghi dòng lặp khi Cron không có biến động).
- **Biến môi trường (`.env.production`):** Bắt buộc thiết lập cố định `SETTINGS_ENCRYPTION_KEY` (`>= 32` ký tự, không tự ý đổi sau khi đã lưu secret) và `CRON_SECRET` (`>= 32` ký tự) để lịch Cron hệ thống gọi nội bộ `POST /api/internal/jobs/sync-vendor-keys`.
- **Database (`cic_license`):** Sử dụng các bảng `cic_license.system_settings`, `cic_license.key_check_logs`, `cic_license.integration_sync_logs` đã có trong `0001_init_cic_license_schema.sql` *(Partial Unique Index `uq_running_sync_job` sẽ được bổ sung trong Migration `0004_phase5_automation_and_audit.sql` ở Mốc 5.4A)*.
- **Kiểm tra sau deploy:** Gọi `POST /api/internal/jobs/sync-vendor-keys` với sai token xác nhận `401`, gọi đúng `Authorization: Bearer <CRON_SECRET>` xác nhận `200`, gọi qua host `qlkh.cic.com.vn` xác nhận `404 JSON`, và mở Tab **Lịch sử kiểm tra hãng** trong Chi tiết Key (`/admin/customer-keys`) bấm **Kiểm tra hãng ngay**.

## [2026-12-02] – Triển khai Mốc 4.4 (Phần mềm Tự quản lý `/portal/internal-keys`, Yêu cầu Hỗ trợ 2 Chiều `/portal/support` ↔ `/admin/support-requests`, Capability RBAC & Migration `0003`)
- **Phạm vi thay đổi:**
  - Bổ sung file migration `supabase/migrations/0003_phase4_portal_guardrails.sql` (cô lập 100% trong `cic_license.*`): tạo Partial Unique Index `uq_active_key_ticket` chống race-condition trùng ticket đang mở trên cùng `(license_key_id, request_type)` (`BR-4.4.3`), và các index tối ưu truy vấn `support_requests` & phần mềm tự quản lý (`is_cic_provided = FALSE`).
  - Triển khai thực thể 5 file chuẩn `src/features/support-requests/` (`schema.ts`, `repository.ts`, `mock.repo.ts`, `db.repo.ts`, `service.ts`) + module phân quyền động theo Capability & Data Scope `src/lib/auth/rbac-capabilities.ts` (`support.view`, `support.handle_technical`, `support.handle_renewal` — không hardcode tên vai trò cố định ngoài `super_admin`, `BD-04` / `BR-4.4.4`).
  - Triển khai đầy đủ API & UI cho `/portal/internal-keys` (toàn quyền CRUD, Inline Edit, Xuất/Nhập Excel 2 bước, hỗ trợ Volume Key/MAK với cảnh báo trùng mềm `(keyCode, pcName)`, hạn mức bảo vệ `3.000` bản ghi/đơn vị, khóa cứng không cho chạm `isCicProvided = true`), `/portal/support` (tự điền `oldPcInfo` + nhắc `deactivationNote`, chặn trùng `409 Conflict`, đóng yêu cầu) và `/admin/support-requests` (phản hồi, đồng bộ 1 chạm trạng thái máy của Key `BR-4.4.5`, nối số `openSupportCount` trực tiếp vào KPI `/portal`).
- **Biến môi trường (`.env.production`):** Không đổi.
- **Database (`cic_license`):** Chạy tuần tự `0001_init_cic_license_schema.sql` $\rightarrow$ `0002_phase3_key_pool_and_nd30_guardrails.sql` $\rightarrow$ `0003_phase4_portal_guardrails.sql` (100% idempotent, cô lập trong `cic_license`).
- **Kiểm tra sau deploy:** Chạy `npm run ci:gate`, kiểm tra tạo/sửa/xóa/import phần mềm tự quản lý tại `/portal/internal-keys`, kiểm tra gửi ticket `Đổi máy` từ `/portal/support` → xử lý & dọn máy cũ trên `/admin/support-requests` → xác nhận KPI `Yêu cầu đang mở` trên `/portal` cập nhật đúng theo thời gian thực.

## [2026-12-02] – Triển khai Mốc 4.1 (Middleware Tách Domain `qlkh.cic.com.vn`, Live Revocation, Tenant Switcher Đa Tab, Tổng Quan `/portal` & Hồ Sơ `/portal/profile`)
- **Phạm vi thay đổi:**
  - Bổ sung `src/middleware.ts` ánh xạ domain `PORTAL_HOSTNAME` (`qlkh.cic.com.vn`), xử lý `x-forwarded-host` nhiều lớp (`.split(",")[0]` + bỏ `:port`), Allowlist API chặt (`/api/portal/**`, `/api/public/**`, `/api/health`; chặn `404 JSON` mọi `/api/**` khác), chặn `/admin/**` và `308 Redirect` sạch `/portal/**` về đường dẫn ngắn + helper `portalHref()`.
  - Siết bảo mật phiên Portal (`src/lib/auth/portal-session.ts`, `src/lib/auth/server-session.ts`): bổ sung `email` vào `PortalSessionPayload`, kiểm tra live trạng thái `customer_contacts` & `customers` (`BR-4.1.1`), hỗ trợ `GET /api/portal/auth/logout?reason=locked` xóa cookie an toàn khi Layout phát hiện tài khoản bị khóa, và rào chắn chống ghi chéo công ty đa tab (`x-portal-customer-id` `409 Conflict` + `BroadcastChannel`).
  - Triển khai `POST /api/portal/auth/switch-company`, `PATCH /api/portal/profile`, `POST /api/portal/profile/change-password` (đồng bộ mật khẩu toàn bộ công ty cùng `lower(email)`), `GET /api/portal/handover-docs/[id]/docx` (khóa tenant + chỉ tải `issued`), và giao diện `/portal` (4 KPI đồng nhất `computeEffectiveVendorStatus`, 2 bảng xử lý ngay, Download Hub, Hồ sơ NĐ 30) cùng `/portal/profile`.
- **Biến môi trường (`.env.production`):** Đảm bảo cấu hình `PORTAL_HOSTNAME=qlkh.cic.com.vn` (đã có trong `.env.example` & `src/lib/env.ts`; nếu chạy sau Cloudflare/Nginx cần truyền chuẩn header `X-Forwarded-Host`).
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Đăng nhập Portal bằng tài khoản đa công ty (`it.group@evnspc.vn`), kiểm tra chuyển đơn vị, thử tải `.docx` NĐ 30, đổi mật khẩu đồng bộ, khóa tài khoản từ Admin xác nhận bị đăng xuất ngay, và xác nhận gọi `/api/admin/**` qua host `qlkh.cic.com.vn` trả về `404 JSON`.

## [2026-12-01] – Triển khai Mốc 3.1 (Kho dữ liệu Keys & Smart Paste) và Migration Phòng Thủ Phase 3 (`0002`)
- **Phạm vi thay đổi:**
  - Triển khai thực thể `key-pool` 5 file chuẩn, API `/api/admin/key-pool{,/preview,/commit,/[id]}` và màn hình `/admin/key-pool` (Smart Paste 2 bước `Dry-Run Preview → Atomic Commit`, lọc đa chiều, Xuất Excel, Hủy khỏi kho `retired`, che mã Key cho `sales_viewer`).
  - Bổ sung file migration tăng cường `supabase/migrations/0002_phase3_key_pool_and_nd30_guardrails.sql` (cô lập 100% trong `cic_license.*`): Partial Unique Index `UPPER(key_code)` cho `key_pool` & `license_keys`, index tra cứu FIFO `(product_id, version, license_type_label, created_at ASC)`, cột `contract_item_id` trên `license_keys`, và `revoked_at`/`replaces_doc_id` trên `handover_documents`.
- **Biến môi trường (`.env.production`):** Không đổi.
- **Database (`cic_license`):** Chạy tuần tự `0001_init_cic_license_schema.sql` $\rightarrow$ `0002_phase3_key_pool_and_nd30_guardrails.sql` (100% idempotent, không chạm schema khác).
- **Kiểm tra sau deploy:** Xác nhận `npm run ci:gate` xanh 100%, mở `/admin/key-pool` kiểm tra Smart Paste Preview/Commit, lọc sản phẩm/trạng thái và Hủy khỏi kho.

## [2026-12-01] – Thiết lập GitHub Actions CI/CD, Hardening `next.config.mjs` & Dọn gọn tài liệu
- **Phạm vi thay đổi:**
  - Thiết lập bộ GitHub Actions chuẩn (`.github/workflows/ci.yml`, `.github/workflows/nightly-audit.yml`, `.github/pull_request_template.md`, `.github/CODEOWNERS`).
  - Bổ sung `scripts/dependency-audit.mjs` (`CI-06`) và `scripts/smoke-test.mjs` (`CI-05 / CI-10`), tích hợp trực tiếp vào `npm run ci:gate`.
  - Siết cấu hình bảo mật `next.config.mjs` (`poweredByHeader: false`, `images.dangerouslyAllowSVG: false`, `serverActions.bodySizeLimit: "2mb"`).
  - Gom các tài liệu tham khảo ở thư mục gốc vào `docs/reference/` và chuyển hướng `/` thẳng về `/portal`.
- **Biến môi trường (`.env.production`):** Không đổi trên Production thật (`DATA_SOURCE=db` bắt buộc). Riêng môi trường Preview/Staging trên Vercel trước Phase 5 có thể đặt tường minh `ALLOW_PREVIEW_MOCK=true` để xem thử UI bằng mock data (mặc định `false`, cấm bật trên Production).
- **Database (`cic_license`):** Không đổi.
- **Kiểm tra sau deploy:** Xác nhận GitHub Actions `ci.yml` xanh 100%, `/` chuyển hướng sang `/portal`, và `SMOKE_BASE_URL=<url> npm run test:smoke` đạt 100%.

## [2026-12-01] – Hoàn thành Phase 1: Xác Thực Kép 2 Cổng (`scrypt` + `Email OTP 6 Số`), App Shell & RBAC Nhân Sự
- **Phạm vi thay đổi:**
  - Triển khai tầng băm mật khẩu một chiều `scrypt` (`src/lib/auth/password.ts`) và đọc phiên Server Component (`src/lib/auth/server-session.ts`).
  - Xây dựng đầy đủ các endpoint xác thực tách biệt `/api/admin/auth/{login,logout}` (cookie `cic_lms_admin_session`) và `/api/portal/auth/{login,otp-request,otp-verify,forgot-password,reset-password,logout}` (cookie `cic_lms_portal_session` gắn chặt `customerId` + `taxCode`).
  - Triển khai màn hình `/admin/users` quản lý nhân sự nội bộ 3 vai trò RBAC (có bảo vệ chống tự khóa tài khoản `super_admin` đang đăng nhập).
- **Biến môi trường (`.env.production`):** Không thêm biến mới (sử dụng `ADMIN_SESSION_SECRET` và `PORTAL_SESSION_SECRET` đã khai báo trong `.env.example`, bắt buộc độ dài `>= 32` ký tự và khác nhau trên Production).
- **Database (`cic_license`):** Không thay đổi thêm ngoài `supabase/migrations/0001_init_cic_license_schema.sql`.
- **Kiểm tra sau deploy:** Kiểm tra đăng nhập `/admin/login`, đăng nhập OTP & mật khẩu tại `/portal/login`, và xác nhận `GET /api/admin/users` chặn `401/403` khi không phải `super_admin`.

## [2026-11-30] – Bổ sung Bảng Văn Bản Pháp Lý `handover_documents` (Nghị định 30) & Các Cột Tiện Ích Vận Hành
- **Phạm vi thay đổi:**
  - Đặc tả đầy đủ quy chuẩn *Biên bản bàn giao bản quyền (`BBBG-CIC`)*, *Giấy xác nhận quyền sử dụng (`GXN-CIC`)* theo Phụ lục I – Nghị định 30/2020/NĐ-CP và 08 tiện ích vận hành tại `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`.
  - Mở rộng schema nền tảng trước khi deploy lần đầu: thêm bảng `cic_license.handover_documents`; bổ sung cột Download Hub (`installer_url`, `guide_url`, `deactivation_note`) vào `cic_license.products`; cột `entity_type` vào `cic_license.customers`; cụm cột `otp_*` vào `cic_license.customer_contacts`; và cụm cột `checkin_*` dùng 1 lần vào `cic_license.license_keys`.
- **Biến môi trường (`.env.production`):** Không đổi.
- **Database (`cic_license`):** Đã tích hợp đồng bộ vào `supabase/migrations/0001_init_cic_license_schema.sql` (do dự án đang ở Phase 0 chưa deploy Production lần đầu; 100% đối tượng nằm cô lập trong schema `cic_license`).
- **Kiểm tra sau deploy:** Chạy `npm run ci:gate` xác nhận 100% PASS và kiểm tra `GET /api/health`.

## [2026-11-30] – Khởi tạo Kiến trúc Base Project & Schema Cô lập `cic_license`
- **Phạm vi thay đổi:**
  - Thiết lập khung dự án chuẩn Next.js 14 App Router, hệ thống quy tắc kỷ luật `AGENTS.md`, `.agent/**`, `docs/00..08`, Design Tokens đồng bộ `CIC ERP` và bộ kiểm thử rào chắn `tests/unit/guardrails.test.ts`.
  - Khởi tạo file migration nền tảng `supabase/migrations/0001_init_cic_license_schema.sql` định nghĩa toàn bộ cấu trúc bảng trong schema riêng `cic_license`.
- **Biến môi trường (`.env.production`):** Tham khảo danh sách khởi tạo chuẩn trong `.env.example`.
- **Database (`cic_license`):** Khi triển khai lần đầu lên PostgreSQL, thực thi `supabase/migrations/0001_init_cic_license_schema.sql` (chỉ tạo schema `cic_license` và các bảng bên trong, không tác động schema khác).
- **Kiểm tra sau deploy:** Kiểm tra `GET /api/health` trả về `status: "healthy"`.
