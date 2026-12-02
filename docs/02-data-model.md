# 02. Từ Điển Dữ Liệu & Kiến Trúc Cơ Sở Dữ Liệu (`schema: cic_license`)

Toàn bộ các bảng dữ liệu đặt cô lập 100% trong PostgreSQL schema **`cic_license`**, được thiết kế để **vận hành độc lập 100% ngay từ giai đoạn đầu**, hỗ trợ trọn bộ **08 tiện ích vận hành nâng cao & hệ thống biểu mẫu hành chính Nhà nước (`Nghị định 30/2020/NĐ-CP`)**, đồng thời **tích hợp sẵn các trường "khớp nối chờ" (`ERP-Ready Seams`)** để khi kết nối CRM/ERP về sau không phải sửa cấu trúc bảng hay dữ liệu cũ.

---

## 1. Sơ Đồ Quan Hệ Thực Thể (ERD)

```mermaid
erDiagram
    CUSTOMERS ||--o{ CUSTOMER_CONTACTS : "customer_id (CASCADE)"
    CUSTOMERS ||--o{ CONTRACTS : "customer_id (RESTRICT)"
    CUSTOMERS ||--o{ LICENSE_KEYS : "customer_id (RESTRICT)"
    CUSTOMERS ||--o{ HANDOVER_DOCUMENTS : "customer_id (RESTRICT)"
    CUSTOMERS ||--o{ SUPPORT_REQUESTS : "customer_id (CASCADE)"
    CONTRACTS ||--o{ CONTRACT_ITEMS : "contract_id (CASCADE)"
    CONTRACTS ||--o{ LICENSE_KEYS : "contract_id (SET NULL)"
    CONTRACTS ||--o{ HANDOVER_DOCUMENTS : "contract_id (SET NULL)"
    PRODUCTS ||--o{ KEY_POOL : "product_id (RESTRICT)"
    PRODUCTS ||--o{ CONTRACT_ITEMS : "product_id (SET NULL)"
    PRODUCTS ||--o{ LICENSE_KEYS : "product_id (SET NULL)"
    LICENSE_KEYS ||--o| KEY_POOL : "allocated_license_key_id"
    LICENSE_KEYS ||--o{ KEY_CHECK_LOGS : "license_key_id (CASCADE)"
    LICENSE_KEYS ||--o{ SUPPORT_REQUESTS : "license_key_id (SET NULL)"
    EMAIL_TEMPLATES ||--o{ ALERT_RULES : "template_id (RESTRICT)"
    EMAIL_TEMPLATES ||--o{ EMAIL_LOGS : "template_id (SET NULL)"
```

---

## 2. Cơ Chế "ERP-Ready Seam" Trong Thiết Kế Bảng (Luôn Sẵn Sàng Kết Nối Sau Này)

Để hệ thống chạy độc lập hoàn toàn ở hiện tại nhưng sẵn sàng nối với `CIC ERP` bất cứ lúc nào trong tương lai mà không bị trùng dữ liệu hay mất thông tin nội bộ:
1. **Khóa nghiệp vụ tự nhiên chuẩn hóa**: `customers.tax_code` (Mã số thuế / Mã ĐVQHNS cắt khoảng trắng, viết hoa) và `contracts.contract_code` đóng vai trò khóa đối chiếu tự nhiên. Kể cả hôm nay nhân viên tạo tay khách hàng theo MST, sau này bật đồng bộ ERP hệ thống sẽ tự khớp vào đúng bản ghi đó.
2. **Bộ 3 cột nguồn gốc trên `customers`, `customer_contacts`, `contracts`, `products`**:
   - `data_origin`: `'manual'` \| `'excel_import'` \| `'erp_sync'`.
   - `erp_*_id` (`UNIQUE NULL`): Khóa định danh bên ERP (để trống `NULL` khi chạy độc lập).
   - `erp_synced_at` (`TIMESTAMPTZ NULL`): Mốc đồng bộ gần nhất.
3. **Bảng `integration_sync_logs` chờ sẵn**: Lưu vết lịch sử các đợt chạy đồng bộ sau này mà không cần tạo thêm bảng mới.

---

## 3. Đặc Tả Chi Tiết Các Bảng Trong `cic_license`

### 3.1. Nhóm Danh Mục & Sản Phẩm
1. **`cic_license.license_catalogs` (Danh mục thuộc tính động – Màn hình `/admin/catalogs`)**:
   - Kế thừa từ hệ thống cũ nhưng chuẩn hóa vào 1 bảng danh mục có phân loại `catalog_type`:
     - `'vendor'` (*Danh mục Hãng phần mềm / Nhà sản xuất quản lý động*)
     - `'software_category'` (*Loại phần mềm: CAD/CAM, Kết cấu/Địa kỹ thuật, BIM/3D...*)
     - `'license_type'` (*Kiểu license: BQ Đơn / Standalone, BQ Mạng / Network, Theo Email, USB Dongle...*)
     - `'duration_preset'` (*Thời hạn license: Vĩnh viễn, 12 tháng, 24 tháng, 36 tháng, Dùng thử 90 ngày...*)
     - `'delivery_method'` (*Hình thức chuyển giao: Điện tử / Email, Khóa cứng vật lý, Cấp qua tài khoản hãng...*)
   - Các cột: `id`, `catalog_type`, `code`, `name`, `meta_json` (VD lưu `months: 12` cho gói 12 tháng), `sort_order`, `is_active`, `created_at`, `updated_at`.
2. **`cic_license.products` (Danh mục Sản phẩm Phần mềm & Download Hub – Màn hình `/admin/products`)**:
   - Thông tin gốc: `id`, `code` (`UNIQUE`), `name`, `vendor_name`, `category_name`, `version`, `license_model` (`standalone` \| `network` \| `named_user` \| `dongle` \| `file_license`), `delivery_method`, `expiry_mode` (`vendor_api` \| `fixed_months` \| `perpetual`), `default_duration_months`, `unit_label`, `status` (`active` \| `inactive`).
   - Cụm **Download & Setup Hub** *(hiển thị trên `/portal/cic-keys` và `/checkin/[token]`, bắt buộc giao thức `https://`)*: `installer_url`, `guide_url`, `deactivation_note` (*lưu ý nhả key trước khi cài lại Windows/đổi máy*).
   - Nguồn gốc: `data_origin`, `erp_product_id` (`UNIQUE NULL`), `note`, `created_at`, `updated_at`.

---

### 3.2. Nhóm Khách Hàng, Tài Khoản Portal, Hợp Đồng & Văn Bản Pháp Lý Bàn Giao
3. **`cic_license.customers` (Hồ sơ Công ty / Cơ quan / Cá nhân – Màn hình `/admin/customers`)**:
   - `id`, `tax_code` (`UNIQUE` – Mã số DN 10/13 số, Mã ĐVQHNS hoặc mã định danh cá nhân), `entity_type` (`enterprise` \| `state_agency` \| `individual` – phục vụ Auto-lookup MST & xưng hô pháp lý trên Biên bản NĐ30), `company_name`, `short_name`, `company_role` (`customer` \| `reseller` \| `both`), `province`, `address`, `representative_name`, `representative_title`, `phone`, `email`, `website`, `lead_unit`, `sale_owner_name`, `sale_owner_email`, `data_origin`, `erp_company_id` (`UNIQUE NULL`), `erp_synced_at`, `note`, `created_at`, `updated_at`.
4. **`cic_license.customer_contacts` (Người liên hệ & Tài khoản Portal – Màn hình `/admin/portal-accounts`)**:
   - Thông tin liên hệ & mật khẩu: `id`, `customer_id` (`FK`), `full_name`, `position`, `email`, `phone`, `can_login` (`BOOLEAN DEFAULT FALSE`), `is_active` (`BOOLEAN DEFAULT TRUE`), `username` (`UNIQUE NULL`), `password_hash`, `reset_token_hash`, `reset_token_expires_at`.
   - Cụm xác thực **Passwordless Email OTP 6 số**: `otp_code_hash` (SHA-256), `otp_expires_at` (5 phút), `otp_attempts` (`INT DEFAULT 0`, khóa hủy mã khi `>= 5`), `otp_cooldown_until` (chờ 60s giữa 2 lần gửi).
   - Nguồn gốc: `data_origin`, `erp_contact_id`, `last_login_at`, `note`, `created_at`, `updated_at`.
5. **`cic_license.contracts` & `cic_license.contract_items` (Hợp đồng / Đợt cấp Key – Màn hình `/admin/contracts`)**:
   - `contracts`: `id`, `contract_code` (`UNIQUE`), `customer_id` (`FK` đơn vị nhận key), `buyer_customer_id` (`FK NULL` đại lý đứng tên mua nếu qua đại lý), `signed_date`, `contract_status` (`draft` \| `active` \| `completed` \| `cancelled`), `lead_unit`, `sale_owner_name`, `sale_owner_email`, `data_origin`, `erp_contract_id` (`UNIQUE NULL`), `erp_synced_at`, `erp_raw_snapshot` (`JSONB`), `note`, `created_at`, `updated_at`.
   - `contract_items`: `id`, `contract_id` (`FK`), `product_id` (`FK NULL`), `product_name_snapshot`, `vendor_supplier`, `delivery_method`, `version`, `license_duration_label`, `warranty_info`, `quantity` (`INT > 0`), `created_at`.
6. **`cic_license.handover_documents` (Biên bản Bàn giao & Giấy Xác nhận Quyền Sử dụng Phần mềm chuẩn Nghị định 30/2020/NĐ-CP)**:
   - Lưu trữ bất biến (`Immutable Legal Snapshot`) các văn bản pháp lý đã phát hành kèm mã tra cứu QR công khai:
   - Định danh & Phân loại: `id`, `doc_type` (`handover_minute` – *Biên bản bàn giao 2 bên ký* \| `usage_certificate` – *Giấy xác nhận bản quyền 1 bên phục vụ đấu thầu/kiểm toán*), `doc_number` (`UNIQUE`, VD: `05/2026/BBBG-CIC` hoặc `05/2026/GXN-CIC`), `verification_code` (`UNIQUE`, mã ngẫu nhiên độ entropy cao cho URL QR `/verify/[code]`, VD: `CIC-2026-8F4K9M2P`).
   - Liên kết & Thể thức NĐ30: `customer_id` (`FK`), `contract_id` (`FK NULL`), `issue_place` (`DEFAULT 'Hà Nội'`), `issue_date`, `legal_bases_json` (`JSONB` mảng các dòng *"Căn cứ..."*), `sender_rep_name`, `sender_rep_title`, `sender_auth_note`, `receiver_rep_name`, `receiver_rep_title`, `receiver_it_contact`.
   - Tùy chọn hiển thị & Snapshot nội dung: `key_display_mode` (`full` \| `masked` \| `summary_only` — riêng `usage_certificate` bắt buộc `summary_only`), `copies_count` (`INT DEFAULT 4`), `bilingual_mode` (`BOOLEAN DEFAULT FALSE`), `items_snapshot` (`JSONB`), `license_key_ids` (`UUID[]`).
   - Vòng đời kiểm toán: `doc_status` (`draft` \| `issued` \| `revoked`), `revoked_reason`, `created_by`, `created_at`, `updated_at`.

---

### 3.3. Nhóm Kho Keys, Danh Sách Key Khách Hàng & Yêu Cầu Hỗ Trợ
7. **`cic_license.key_pool` (Kho dữ liệu Keys dự trữ – Màn hình `/admin/key-pool`)**:
   - Quản lý các mã Key nhập trước vào kho (chưa gán khách hàng hoặc rút từ kho ra cấp theo `FIFO`):
   - `id`, `product_id` (`FK`), `key_code` (`UNIQUE`), `version`, `license_type_label`, `pool_status` (`in_stock` \| `allocated` \| `retired`), `vendor_status` (`initialized` \| `activated` \| `expired`), `expired_at`, `allocated_license_key_id` (`UUID NULL` trỏ sang dòng `license_keys` khi xuất cấp cho khách), `allocated_at`, `imported_by`, `note`, `created_at`, `updated_at`.
8. **`cic_license.license_keys` (Danh sách Key Khách hàng – `/admin/customer-keys`, `/portal/cic-keys`, `/portal/internal-keys`)**:
   - *Phân biệt nguồn*: `is_cic_provided = TRUE` (Bản quyền do CIC cấp) vs. `is_cic_provided = FALSE` (Phần mềm nội bộ khách tự thêm để quản lý tài sản riêng).
   - *Cụm trường gốc (Khóa chỉ đọc đối với Khách hàng khi `is_cic_provided = TRUE`)*: `id`, `customer_id`, `contract_id`, `product_id`, `custom_product_name`, `custom_vendor_name`, `custom_vendor_contact`, `key_code`, `delivery_method`, `license_type_label`, `version`, `warranty_info`, `vendor_status` (`initialized` \| `activated` \| `expiring_soon` \| `expired` \| `revoked`), `issued_at`, `activated_at`, `expired_at`, `last_checked_at`, `sale_owner_email`, `admin_note`.
   - *Cụm trường phân bổ nội bộ (IT Khách hàng cập nhật qua Inline Edit hoặc Kỹ sư điền qua Self-Checkin)*: `usage_status` (`unused` \| `in_use` \| `maintenance`), `pc_name` (*Tên máy/Mã tài sản*), `mac_address` (*Mã MAC*), `end_user_name`, `end_user_email`, `end_user_phone`, `department` (*Phòng ban*), `customer_note`, `updated_by_actor`.
   - *Cụm Token Kỹ sư Tự khai báo máy 1 lần (`Self-Checkin Link`)*: `checkin_token_hash` (`UNIQUE NULL` – băm SHA-256, tự xóa về `NULL` ngay khi kỹ sư gửi xong), `checkin_expires_at` (`TIMESTAMPTZ NULL`), `checkin_completed_at` (`TIMESTAMPTZ NULL`), `created_at`, `updated_at`.
9. **`cic_license.key_check_logs` (Lịch sử kiểm tra API hãng)**:
   - `id`, `license_key_id` (`FK`), `vendor_status`, `raw_payload` (`JSONB` lưu phản hồi kỹ thuật khi bật cổng OpenAPI hãng tùy chọn), `checked_by`, `checked_at`.
10. **`cic_license.support_requests` (Yêu cầu Hỗ trợ / Đổi máy – `/portal/support` & `/admin/support-requests`)**:
    - `id`, `ticket_code` (`UNIQUE`), `customer_id` (`FK`), `contact_id` (`FK NULL`), `license_key_id` (`FK NULL`), `request_type` (`deactivate_transfer` \| `activation_error` \| `renewal_quote` \| `other`), `subject`, `description`, `old_pc_info`, `new_pc_info`, `status` (`open` \| `processing` \| `resolved` \| `closed`), `admin_reply`, `handled_by`, `resolved_at`, `created_at`, `updated_at`.

---

### 3.4. Nhóm Email Tự Động, Quy Tắc Nhắc Hạn & Quản Trị Hệ Thống
11. **`cic_license.email_templates` (Mẫu Email – `/admin/email-templates`)**:
    - `id`, `code` (`UNIQUE`), `name`, `template_type` (`portal_account` \| `portal_otp` \| `password_reset` \| `key_handover` \| `expiry_warning` \| `post_activation` \| `support_reply`), `subject_template`, `body_html_template`, `is_active`, `updated_at`.
12. **`cic_license.alert_rules` (Cấu hình Lịch nhắc hạn trực quan – `/admin/alert-rules`)**:
    - `id`, `name`, `rule_type` (`before_or_after_expiry` \| `after_activation`), `offset_days` (`INT`, VD: `-60`, `-30`, `0`, `30`, `365`, `730`), `template_id` (`FK`), `notify_customer` (`BOOLEAN`), `notify_sale_owner` (`BOOLEAN`), `cc_emails` (`TEXT`), `is_active` (`BOOLEAN`), `updated_at`.
13. **`cic_license.email_logs` (Lịch sử & Hàng đợi Email – `/admin/email-logs`)**:
    - `id`, `customer_id`, `template_id`, `alert_rule_id`, `recipient_to`, `recipient_cc`, `subject`, `body_html`, `trigger_type`, `trigger_milestone_days`, `status` (`pending` \| `sent` \| `failed`), `retry_count`, `error_message`, `sent_at`, `created_at`.
14. **`cic_license.admin_users`, `cic_license.audit_logs`, `cic_license.integration_sync_logs`, `cic_license.system_settings`**: Quản lý tài khoản nội bộ, nhật ký thao tác kiểm toán, nhật ký đồng bộ tích hợp và cấu hình hệ thống mã hóa AES-256-GCM.

---

## 4. Hợp Đồng Ánh Xạ Tên Trường Bắt Buộc (`SQL snake_case` ↔ `TypeScript camelCase` ↔ `UI`)

> [!IMPORTANT]
> Mọi thực thể trong `src/features/<entity>/` (`schema.ts`, `mock.repo.ts`, `db.repo.ts`, `src/mocks/data/*.json`) và giao diện Form/Bảng **BẮT BUỘC khớp chính xác 100%** với bảng ánh xạ dưới đây. Tuyệt đối không tự đặt tên trường khác tên cột trong `supabase/migrations/0001_init_cic_license_schema.sql`.

### 4.1. `cic_license.license_catalogs` (`/admin/catalogs`)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID PK` | — |
| `catalog_type` | `catalogType` | `vendor` \| `software_category` \| `license_type` \| `duration_preset` \| `delivery_method` | Nhóm danh mục (5 Tab) |
| `code` | `code` | `TEXT NOT NULL`, `UNIQUE (catalog_type, code)` | Mã danh mục |
| `name` | `name` | `TEXT NOT NULL` | Tên hiển thị |
| `meta_json` | `metaJson` | `JSONB` (VD: `{ "note": "...", "months": 12 }`) | Ghi chú / Thông số phụ |
| `sort_order` | `sortOrder` | `INTEGER DEFAULT 0` | Thứ tự sắp xếp |
| `is_active` | `isActive` | `BOOLEAN DEFAULT TRUE` | Trạng thái (`Hoạt động` / `Tạm ẩn`) |
| `created_at` / `updated_at` | `createdAt` / `updatedAt` | `TIMESTAMPTZ` | Thời gian tạo / cập nhật |

### 4.2. `cic_license.products` (`/admin/products`)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID PK` | — |
| `code` | `code` | `TEXT UNIQUE NOT NULL` | Mã sản phẩm (SKU) |
| `name` | `name` | `TEXT NOT NULL` | Tên phần mềm đầy đủ |
| `vendor_name` | `vendorName` | `TEXT NOT NULL` (khớp `license_catalogs.vendor`) | Hãng phần mềm |
| `category_name` | `categoryName` | `TEXT NULL` (khớp `license_catalogs.software_category`) | Loại phần mềm |
| `version` | `version` | `TEXT NULL` | Phiên bản mặc định |
| `license_model` | `licenseModel` | `standalone` \| `network` \| `named_user` \| `dongle` \| `file_license` | Kiểu License |
| `delivery_method` | `deliveryMethod` | `TEXT NULL` (khớp `license_catalogs.delivery_method`) | Hình thức chuyển giao |
| `expiry_mode` | `expiryMode` | `vendor_api` \| `fixed_months` \| `perpetual` | Cơ chế kiểm tra hạn |
| `default_duration_months` | `defaultDurationMonths` | `INTEGER > 0 NULL` | Thời hạn mặc định (tháng) |
| `unit_label` | `unitLabel` | `TEXT DEFAULT 'Bộ'` | Đơn vị tính |
| `installer_url` | `installerUrl` | `TEXT NULL` (bắt buộc `https://`) | Link tải bộ cài chính hãng |
| `guide_url` | `guideUrl` | `TEXT NULL` (bắt buộc `https://`) | Link hướng dẫn kích hoạt |
| `deactivation_note` | `deactivationNote` | `TEXT NULL` | Lưu ý hủy kích hoạt khi đổi máy |
| `status` | `status` | `active` \| `inactive` | Trạng thái |
| `data_origin` | `dataOrigin` | `manual` \| `excel_import` \| `erp_sync` | Nguồn dữ liệu (ERP Seam) |
| `erp_product_id` | `erpProductId` | `TEXT UNIQUE NULL` | Mã sản phẩm bên CIC ERP |
| `note` | `note` | `TEXT NULL` | Ghi chú nội bộ |

### 4.3. `cic_license.customers` (`/admin/customers`)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID PK` | — |
| `tax_code` | `taxCode` | `TEXT UNIQUE NOT NULL` (chuẩn hóa 10/13 số, không khoảng trắng) | Mã số thuế / ĐVQHNS |
| `entity_type` | `entityType` | `enterprise` \| `state_agency` \| `individual` | Phân loại đơn vị |
| `company_name` | `companyName` | `TEXT NOT NULL` | Tên pháp nhân đầy đủ (in NĐ30) |
| `short_name` | `shortName` | `TEXT NULL` | Tên viết tắt |
| `company_role` | `companyRole` | `customer` \| `reseller` \| `both` | Vai trò (Khách hàng / Đại lý) |
| `province` | `province` | `TEXT NULL` | Tỉnh / Thành phố |
| `address` | `address` | `TEXT NULL` | Địa chỉ trụ sở |
| `representative_name` | `representativeName` | `TEXT NULL` | Họ tên đại diện ký Biên bản |
| `representative_title` | `representativeTitle` | `TEXT NULL` | Chức vụ đại diện |
| `phone` / `email` / `website` | `phone` / `email` / `website` | `TEXT NULL` | Điện thoại / Email / Website |
| `lead_unit` | `leadUnit` | `TEXT NULL` | Đơn vị CIC phụ trách (DCS, KT...) |
| `sale_owner_name` / `sale_owner_email` | `saleOwnerName` / `saleOwnerEmail` | `TEXT NULL` | Sale phụ trách & Email nhận cảnh báo |
| `data_origin` / `erp_company_id` / `erp_synced_at` | `dataOrigin` / `erpCompanyId` / `erpSyncedAt` | ERP Seam (`UNIQUE NULL`) | Khớp nối chờ CIC ERP |
| `note` | `note` | `TEXT NULL` | Ghi chú |

### 4.4. `cic_license.customer_contacts` (`/admin/portal-accounts`)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID PK` | — |
| `customer_id` | `customerId` | `UUID FK → customers(id)` | Đơn vị quản lý |
| `full_name` / `position` | `fullName` / `position` | `TEXT` | Họ tên đầu mối IT / Chức vụ |
| `email` / `phone` | `email` / `phone` | `TEXT NOT NULL`, `UNIQUE (customer_id, lower(email))` | Email đăng nhập / SĐT |
| `can_login` / `is_active` | `canLogin` / `isActive` | `BOOLEAN` | Quyền vào Portal / Trạng thái khóa |
| `username` | `username` | `TEXT UNIQUE NULL` | Tên đăng nhập phụ |
| `password_hash` / `reset_token_*` / `otp_*` | *(Chỉ xử lý tầng server, cấm trả về UI)* | `scrypt` & `SHA-256` | Mật khẩu / OTP 6 số / Khôi phục |
| `last_login_at` | `lastLoginAt` | `TIMESTAMPTZ NULL` | Đăng nhập gần nhất |
| `data_origin` / `erp_contact_id` | `dataOrigin` / `erpContactId` | ERP Seam | Khớp nối chờ CIC ERP |

### 4.5. `cic_license.contracts` & `cic_license.contract_items` (`/admin/contracts`)
| Bảng & Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `contracts.id` | `id` | `UUID PK` | — |
| `contracts.contract_code` | `contractCode` | `TEXT UNIQUE NOT NULL` | Số Hợp đồng / Đợt cấp |
| `contracts.customer_id` | `customerId` | `UUID FK → customers(id)` | Khách hàng nhận bản quyền |
| `contracts.buyer_customer_id` | `buyerCustomerId` | `UUID FK NULL → customers(id)` | Đại lý đứng tên mua (nếu có) |
| `contracts.signed_date` | `signedDate` | `DATE NULL` (`YYYY-MM-DD`) | Ngày ký hợp đồng |
| `contracts.contract_status` | `contractStatus` | `draft` \| `active` \| `completed` \| `cancelled` | Trạng thái HĐ |
| `contracts.lead_unit` | `leadUnit` | `TEXT NULL` | Đơn vị CIC thực hiện |
| `contracts.sale_owner_name` / `sale_owner_email` | `saleOwnerName` / `saleOwnerEmail` | `TEXT NULL` | Sale phụ trách & Email cảnh báo hạn |
| `contracts.data_origin` / `erp_contract_id` / `erp_synced_at` / `erp_raw_snapshot` | `dataOrigin` / `erpContractId` / `erpSyncedAt` / `erpRawSnapshot` | ERP Seam (`UNIQUE NULL` + `JSONB`) | Khớp nối chờ CIC ERP |
| `contract_items.id` / `contract_id` / `product_id` | `id` / `contractId` / `productId` | `UUID FK` | Dòng sản phẩm thuộc HĐ |
| `contract_items.product_name_snapshot` | `productNameSnapshot` | `TEXT NOT NULL` | Tên sản phẩm chốt tại thời điểm ký |
| `contract_items.vendor_supplier` / `delivery_method` / `version` | `vendorSupplier` / `deliveryMethod` / `version` | `TEXT NULL` | Nhà cung cấp / Hình thức / Phiên bản |
| `contract_items.license_duration_label` / `warranty_info` | `licenseDurationLabel` / `warrantyInfo` | `TEXT NULL` | Thời hạn / Bảo hành |
| `contract_items.quantity` | `quantity` | `INTEGER > 0` | Số lượng Key mua (đối chiếu tiến độ cấp) |

> **Lưu ý khi rà soát trước Phase 2:** Đã đối chiếu toàn bộ cột giữa `0001_init_cic_license_schema.sql` và code Phase 1 — đã hoàn tất đồng bộ 100% 5 thực thể Phase 2 (`license_catalogs`, `products`, `customers`, `customer_contacts`, `contracts`/`contract_items`).

### 4.6. `cic_license.key_pool` (`/admin/key-pool` — Phase 3)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID PK` | — |
| `product_id` | `productId` | `UUID FK → products(id)` | Sản phẩm phần mềm |
| `key_code` | `keyCode` | `TEXT NOT NULL`, Partial Unique `UPPER(key_code) WHERE pool_status <> 'retired'` | Mã License Key (khử ký tự ẩn, giữ nguyên hoa/thường khi hiển thị) |
| `version` / `license_type_label` | `version` / `licenseTypeLabel` | `TEXT NULL` | Phiên bản / Kiểu License |
| `pool_status` | `poolStatus` | `in_stock` \| `allocated` \| `retired` | Trạng thái kho |
| `vendor_status` | `vendorStatus` | `initialized` \| `activated` \| `expired` | Trạng thái hãng |
| `expired_at` | `expiredAt` | `TIMESTAMPTZ NULL` | Hạn dự trữ (nếu có) |
| `allocated_license_key_id` | `allocatedLicenseKeyId` | `UUID NULL → license_keys(id)` | Bản ghi Key KH đã xuất cấp |
| `allocated_at` / `imported_by` / `note` | `allocatedAt` / `importedBy` / `note` | `TIMESTAMPTZ` / `TEXT` | Ngày xuất / Người nhập / Ghi chú |

### 4.7. `cic_license.license_keys` (`/admin/customer-keys`, `/portal/cic-keys`, `/portal/internal-keys` — Phase 3 & 4)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` / `customer_id` / `contract_id` / `contract_item_id` / `product_id` | `id` / `customerId` / `contractId` / `contractItemId` / `productId` | `UUID PK / FK` (`contract_id`, `contract_item_id` cho phép `NULL` khi cấp Demo/Trial kèm `adminNote`) | Định danh & Liên kết 1–1 dòng sản phẩm HĐ |
| `is_cic_provided` | `isCicProvided` | `BOOLEAN DEFAULT TRUE` | Nguồn (`TRUE`: CIC cấp, `FALSE`: Tự quản lý) |
| `custom_product_name` / `custom_vendor_name` / `custom_vendor_contact` | `customProductName` / `customVendorName` / `customVendorContact` | `TEXT NULL` (chỉ dùng khi `isCicProvided=false`) | Phần mềm mua ngoài CIC |
| `key_code` | `keyCode` | `TEXT NOT NULL`, Partial Unique `UPPER(key_code) WHERE is_cic_provided=TRUE AND vendor_status <> 'revoked'` | Mã License Key |
| `delivery_method` / `license_type_label` / `version` / `warranty_info` | `deliveryMethod` / `licenseTypeLabel` / `version` / `warrantyInfo` | `TEXT NULL` | Thông số bàn giao gốc |
| `vendor_status` | `vendorStatus` | `initialized` \| `activated` \| `expiring_soon` \| `expired` \| `revoked` | Trạng thái bản quyền |
| `issued_at` / `activated_at` / `expired_at` / `last_checked_at` | `issuedAt` / `activatedAt` / `expiredAt` / `lastCheckedAt` | `TIMESTAMPTZ NULL` | Ngày cấp / Kích hoạt / Hết hạn / Check gần nhất |
| `sale_owner_email` / `admin_note` | `saleOwnerEmail` / `adminNote` | `TEXT NULL` | Email Sale / Ghi chú nội bộ (bắt buộc khi vượt SL HĐ) |
| `usage_status` | `usageStatus` | `unused` \| `in_use` \| `maintenance` | Trạng thái phân bổ máy (IT KH sửa) |
| `pc_name` / `mac_address` / `end_user_name` / `end_user_email` / `end_user_phone` / `department` / `customer_note` | `pcName` / `macAddress` / `endUserName` / `endUserEmail` / `endUserPhone` / `department` / `customerNote` | `TEXT NULL` | Phân bổ thiết bị nội bộ (IT KH & Self-Checkin) |
| `checkin_token_hash` / `checkin_expires_at` / `checkin_completed_at` | *(Token hash chỉ xử lý server)* / `checkinExpiresAt` / `checkinCompletedAt` | `TEXT UNIQUE NULL` / `TIMESTAMPTZ` | Link kỹ sư tự khai báo dùng 1 lần |

### 4.8. `cic_license.handover_documents` (`/admin/handover-docs` & `/verify/[code]` — Phase 3)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` / `doc_type` | `id` / `docType` | `UUID` / `handover_minute` \| `usage_certificate` | Loại văn bản (`BBBG-CIC` / `GXN-CIC`) |
| `doc_number` / `verification_code` | `docNumber` / `verificationCode` | `TEXT UNIQUE NOT NULL` | Số văn bản NĐ30 / Mã QR `/verify/[code]` |
| `customer_id` / `contract_id` | `customerId` / `contractId` | `UUID FK` | Khách hàng / Hợp đồng |
| `issue_place` / `issue_date` / `legal_bases_json` | `issuePlace` / `issueDate` / `legalBasesJson` | `TEXT` / `DATE` / `JSONB` | Địa danh / Ngày ký / Các dòng "Căn cứ..." |
| `sender_rep_name` / `sender_rep_title` / `sender_auth_note` | `senderRepName` / `senderRepTitle` / `senderAuthNote` | `TEXT` | Đại diện Bên Giao (CIC) |
| `receiver_rep_name` / `receiver_rep_title` / `receiver_it_contact` | `receiverRepName` / `receiverRepTitle` / `receiverItContact` | `TEXT NULL` | Đại diện Bên Nhận & Đầu mối IT |
| `key_display_mode` / `copies_count` / `bilingual_mode` | `keyDisplayMode` / `copiesCount` / `bilingualMode` | `full`\|`masked`\|`summary_only` / `INT 1..10` / `BOOL` | Cách hiện Key / Số bản in / Song ngữ |
| `items_snapshot` / `license_key_ids` | `itemsSnapshot` / `licenseKeyIds` | `JSONB` / `UUID[]` | Snapshot bất biến NĐ30 / Danh sách Key thuộc đợt |
| `doc_status` / `revoked_reason` / `revoked_at` / `replaces_doc_id` / `created_by` | `docStatus` / `revokedReason` / `revokedAt` / `replacesDocId` / `createdBy` | `draft`\|`issued`\|`revoked` / `TEXT` / `TIMESTAMPTZ` / `UUID FK self NULL` | Trạng thái, Lý do thu hồi (nội bộ), Liên kết bản thay thế |

### 4.9. `cic_license.support_requests` (`/portal/support` ↔ `/admin/support-requests` — Phase 4)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` / `ticket_code` | `id` / `ticketCode` | `UUID PK` / `TEXT UNIQUE NOT NULL` (`YC-YYYY-0001`) | Mã yêu cầu hỗ trợ |
| `customer_id` / `contact_id` / `license_key_id` | `customerId` / `contactId` / `licenseKeyId` | `UUID FK` (`contact_id`, `license_key_id` `NULL` nếu không gắn cụ thể) | Đơn vị / Người gửi / Bản quyền liên quan |
| `request_type` | `requestType` | `deactivate_transfer` \| `activation_error` \| `renewal_quote` \| `other` | Phân loại yêu cầu |
| `subject` / `description` | `subject` / `description` | `TEXT NOT NULL` | Tiêu đề & Mô tả chi tiết |
| `old_pc_info` / `new_pc_info` | `oldPcInfo` / `newPcInfo` | `TEXT NULL` | Máy tính cũ / Máy tính mới (khi đổi máy) |
| `status` | `status` | `open` \| `processing` \| `resolved` \| `closed` | Trạng thái xử lý |
| `admin_reply` / `handled_by` / `resolved_at` | `adminReply` / `handledBy` / `resolvedAt` | `TEXT NULL` / `TEXT NULL` / `TIMESTAMPTZ NULL` | Phản hồi từ CIC / Người xử lý / Thời điểm xong |
| `created_at` / `updated_at` | `createdAt` / `updatedAt` | `TIMESTAMPTZ NOT NULL` | Thời điểm tạo & cập nhật |

### 4.10. `cic_license.key_check_logs` (Lịch sử kiểm tra OpenAPI hãng — Phase 5)
| Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `id` / `license_key_id` | `id` / `licenseKeyId` | `UUID PK` / `UUID FK → license_keys(id) ON DELETE CASCADE` | Định danh & Key liên kết |
| `vendor_status` | `vendorStatus` | `TEXT NOT NULL` | Trạng thái hãng trả về |
| `raw_payload` | `rawPayload` | `JSONB NOT NULL DEFAULT '{}'` | Toàn bộ thông số kỹ thuật OpenAPI (>20 trường) |
| `checked_by` / `checked_at` | `checkedBy` / `checkedAt` | `TEXT NULL` / `TIMESTAMPTZ NOT NULL` | Người kiểm tra (`system_cron` / Họ tên) & Thời điểm |

### 4.11. `cic_license.email_templates`, `alert_rules`, `email_logs` & `email_alert_dispatches` (Phase 5)
| Bảng & Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `email_templates.id` / `code` / `name` / `template_type` | `id` / `code` / `name` / `templateType` | `UUID PK` / `TEXT UNIQUE` | Mã & Tên mẫu email |
| `email_templates.subject_template` / `body_html_template` / `is_active` | `subjectTemplate` / `bodyHtmlTemplate` / `isActive` | `TEXT NOT NULL` / `BOOLEAN` | Tiêu đề, Nội dung HTML & Trạng thái bật |
| `alert_rules.id` / `name` / `rule_type` / `offset_days` | `id` / `name` / `ruleType` / `offsetDays` | `UNIQUE (rule_type, offset_days)` (`-30, 0, +30, +60` / `+365, +730`) | Loại mốc & Số ngày lệch chuẩn dấu |
| `alert_rules.template_id` / `notify_customer` / `notify_sale_owner` / `cc_emails` / `is_active` | `templateId` / `notifyCustomer` / `notifySaleOwner` / `ccEmails` / `isActive` | `UUID FK` / `BOOLEAN` / `TEXT NULL` | Mẫu email, Đối tượng nhận & Email CC |
| `email_logs.id` / `customer_id` / `template_id` / `alert_rule_id` | `id` / `customerId` / `templateId` / `alertRuleId` | `UUID PK` / `UUID FK NULL` | Tham chiếu khách hàng, mẫu & rule |
| `email_logs.recipient_to` / `recipient_cc` / `subject` / `body_html` | `recipientTo` / `recipientCc` / `subject` / `bodyHtml` | `TEXT` | Người nhận, CC, Tiêu đề & Nội dung HTML đã gửi |
| `email_logs.trigger_type` / `trigger_milestone_days` / `status` / `retry_count` / `error_message` / `sent_at` | `triggerType` / `triggerMilestoneDays` / `status` / `retryCount` / `errorMessage` / `sentAt` | `pending`\|`sent`\|`failed` / `INT` / `TEXT` | Loại kích hoạt, Trạng thái, Số lần thử lại & Lỗi SMTP |
| `email_alert_dispatches.license_key_id` / `alert_rule_id` / `target_date` / `email_log_id` | `licenseKeyId` / `alertRuleId` / `targetDate` / `emailLogId` | `UNIQUE (license_key_id, alert_rule_id, target_date)` (Migration `0004`) | Khóa chống gửi trùng Idempotent theo chu kỳ hạn |

### 4.12. `cic_license.audit_logs`, `integration_sync_logs` & `system_settings` (Phase 5)
| Bảng & Cột PostgreSQL (`snake_case`) | Trường TS / Zod (`camelCase`) | Kiểu & Ràng buộc | Nhãn hiển thị UI |
| :--- | :--- | :--- | :--- |
| `audit_logs.actor_type` / `actor_id` / `actor_name` | `actorType` / `actorId` / `actorName` | `admin`\|`portal`\|`system` | Đối tượng thực hiện |
| `audit_logs.action` / `entity_type` / `entity_id` / `diff_summary` / `ip_address` | `action` / `entityType` / `entityId` / `diffSummary` / `ipAddress` | `TEXT` / `JSONB` (đã lọc ẩn mật khẩu/secret) | Hành động, Thực thể & Chi tiết thay đổi |
| `integration_sync_logs.provider` / `sync_mode` / `status` / `records_*` / `error_details` / `triggered_by` | `provider` / `syncMode` / `status` / `recordsProcessed`... | `manual`\|`scheduled` / `running`\|`success`\|`partial`\|`failed` | Lịch sử chạy Cron OpenAPI / Email / ERP & Lock chống chồng chéo |
| `system_settings.key` / `value_json` / `updated_by` / `updated_at` | `key` / `valueJson` / `updatedBy` / `updatedAt` | `TEXT PK` / `JSONB` (khóa nhạy cảm mã hóa AES-256-GCM) | Cấu hình SMTP, OpenAPI hãng (tùy chọn), CIC ERP & Cron |
