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
