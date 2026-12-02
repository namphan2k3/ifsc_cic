# 03. Kiến Trúc Hệ Thống, Xác Thực Kép & Các Tác Vụ Ngầm

## 1. Sơ Đồ Kiến Trúc Tổng Thể

```mermaid
flowchart TB
    subgraph Client["Trình duyệt Người dùng"]
        AdminUI["Web Quản trị CIC (/admin)\nSidebar 208px • .cic-grid-* • SlideOver 360 • Recharts"]
        PortalUI["Cổng IT Khách hàng (/portal - qlkh.cic.com.vn)\nDashboard • Cập nhật Máy/MAC/Phòng ban • Tự quản lý Key ngoài"]
    end

    subgraph NextApp["Next.js 14 App Router (TypeScript Strict)"]
        MW["Middleware Routing & Host Mapping\n(qlkh.cic.com.vn ➔ /portal)"]
        AdminAPI["/api/admin/**\n(requireAdminSession + RBAC)"]
        PortalAPI["/api/portal/**\n(requirePortalSession + Tenant Lock)"]
        CronAPI["/api/internal/jobs/**\n(Cron Secret Header)"]
        Services["Feature Services (src/features/*/service.ts)\nValidation • Field Lock • Expiry Calc • Digest Builder"]
        RepoFactory["Repo Factory (src/lib/repo-factory.ts)\nDATA_SOURCE = mock | db"]
    end

    subgraph Storage["Tầng Lưu trữ & Tích hợp Ngoài"]
        MockJSON["Mock JSON\n(src/mocks/data/*.json)"]
        Postgres["PostgreSQL / Supabase\n(Schema cô lập: cic_license)"]
        VendorAPI["OpenAPI Hãng Bên Thứ 3\n(Tùy chọn — Tắt mặc định)"]
        ErpAPI["CIC ERP API (Tùy chọn Phase 2)\n(01 API Hợp đồng Phần mềm)"]
        SMTP["SMTP Mail Server"]
    end

    AdminUI --> MW --> AdminAPI --> Services
    PortalUI --> MW --> PortalAPI --> Services
    CronAPI --> Services
    Services --> RepoFactory
    RepoFactory -->|mock| MockJSON
    RepoFactory -->|db| Postgres
    Services <--> VendorAPI
    Services <-- ErpAPI
    Services --> SMTP
```

---

## 2. Cơ Chế Đa Tên Miền & Tách Biệt 2 Phiên Đăng Nhập
1. **Ánh xạ Tên miền tự động (`src/middleware.ts`)**:
   - Khi người dùng truy cập qua tên miền `qlkh.cic.com.vn` (hoặc biến môi trường `PORTAL_HOSTNAME`), Middleware tự động rewrite đường dẫn gốc `/` vào `/portal/**` để khách hàng thấy URL sạch (`https://qlkh.cic.com.vn/keys` thay vì `/portal/keys`) mà không lộ đường dẫn `/admin`.
   - Trong môi trường phát triển Local (`localhost:3000`), lập trình viên truy cập trực tiếp cả `/admin` và `/portal` trên cùng một cổng `3000`.
2. **Hai Cookie Session Độc lập**:
   - `cic_lms_admin_session`: Ký HMAC-SHA256 bằng `ADMIN_SESSION_SECRET`, `HttpOnly`, `SameSite=Lax`, `Path=/`. Chứa `{ sub, username, role, exp }`.
   - `cic_lms_portal_session`: Ký HMAC-SHA256 bằng `PORTAL_SESSION_SECRET` riêng biệt, `HttpOnly`, `SameSite=Lax`, `Path=/`. Chứa `{ sub: contactId, customerId, username, exp }`.

---

## 3. Quy Trình Import Excel 2 Bước An Toàn (`Dry-Run Preview → Atomic Commit`)
Để khắc phục hạn chế import mù của hệ thống cũ, chức năng **Kết nhập Excel mã Key** vận hành qua 2 bước rõ ràng:
1. **Bước 1 – Phân tích & Kiểm lỗi (`POST /api/admin/keys/import-preview`)**:
   - Đọc file `.xlsx` / `.csv` hoặc danh sách dán từ Clipboard, chuẩn hóa khoảng trắng đầu/cuối của `key_code` và `tax_code`.
   - Kiểm tra từng dòng: (a) Đủ trường bắt buộc, (b) Mã Key có bị trùng ngay trong file hoặc đã tồn tại trong `cic_license.license_keys` hay chưa, (c) Khách hàng theo MST đã tồn tại hay sẽ tạo mới, (d) Tên sản phẩm khớp với danh mục `products` nào.
   - Trả về bảng tổng kết: `Số dòng hợp lệ` (xanh) và `Danh sách dòng lỗi kèm lý do cụ thể` (đỏ) — **chưa ghi bất kỳ dòng nào vào DB**.
2. **Bước 2 – Xác nhận Ghi Nguyên tử (`POST /api/admin/keys/import-commit`)**:
   - Khi Admin bấm *"Xác nhận nạp X Key hợp lệ"*, Backend mở 1 Database Transaction duy nhất để ghi toàn bộ lô Key và tạo bản ghi `audit_logs`. Nếu có bất kỳ lỗi bất ngờ nào giữa chừng, toàn bộ lô được `ROLLBACK` sạch sẽ.

---

## 4. Ba Tác Vụ Chạy Ngầm (`Background Workers`)
1. **Worker 1 – Kiểm tra Trạng thái & Hạn Bản quyền (`key-expiry-checker`)**:
   - **Pha B (luôn chạy mặc định)**: Quét toàn bộ Key CIC có `expired_at` theo gói hợp đồng, tự động chuyển trạng thái `activated` → `expiring_soon` → `expired` phục vụ nhắc hạn. **Pha A (chỉ chạy khi bật `vendor_api_config.enabled = true`)**: Quét theo lô đối chiếu OpenAPI hãng bên thứ 3 nếu đối tác cung cấp API.
   - Với các key có `expiry_mode = 'fixed_months'` (SketchUp, Plaxis, HTRI...): Tự động cập nhật `vendor_status` sang `expiring_soon` (khi còn `<= 30` ngày) hoặc `expired` (khi `now() > expired_at`).
2. **Worker 2 – Gom nhóm & Gửi Email Nhắc hạn (`email-digest-dispatcher`)**:
   - Chạy hàng tối theo lịch cấu hình. Quét các key chạm mốc ngày nhắc hạn (`-60, -30, 0, +30` ngày so với `expired_at`, hoặc `+365, +730` ngày sau `activated_at`) mà chưa gửi thông báo ở mốc đó.
   - **Gom nhóm theo Khách hàng (Digest Grouping)**: Nếu Công ty A có 25 key cùng chạm mốc `-30 ngày`, hệ thống gộp cả 25 key thành **01 bảng HTML duy nhất trong 01 Email** gửi cho các liên hệ của Công ty A, đồng thời gửi thông báo tổng hợp cho `sale_owner_email` phụ trách.
3. **Worker 3 – Đồng bộ Hợp đồng Phần mềm từ `CIC ERP` (`erp-contract-sync`)**:
   - Tùy chọn bật khi kết nối `CIC ERP`: Gọi 01 API đọc các Hợp đồng phần mềm mới/cập nhật $\rightarrow$ Upsert bảng `customers` theo `tax_code`, Upsert `customer_contacts` và `contracts` theo `erp_contract_id`.
