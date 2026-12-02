# Đặc Tả Nghiệp Vụ Phase 5 — Dashboard, OpenAPI Hãng, Email Tự Động, Audit & Chuyển Đổi PostgreSQL

> [!IMPORTANT]
> - **Trạng thái:** 🟢 **ĐÃ CHỐT BA SPEC CHI TIẾT** (Chờ duyệt rà soát cuối & dựng HTML Prototype trước khi lập trình).
> - **Chiến lược triển khai đã chốt:**
>   1. **Đợt 1 — Hoàn thiện 100% Mock Demo vận hành đầy đủ (`Mốc 5.1 → 5.3 + Mốc 5.4A`)**: Dựng trọn bộ giao diện, dịch vụ, cổng OpenAPI hãng tùy chọn có công tắc bật/tắt (`VendorOpenApiMockAdapter`, tắt mặc định theo `BD-18`), máy gửi Email mô phỏng (`SimulatedMailer` có ghi `email_logs` & xem trước HTML) và Nhật ký Audit + Cấu hình Tích hợp để demo chốt toàn bộ nghiệp vụ với khách hàng.
>   2. **Đợt 2 — Chuyển đổi Hạ tầng Production (`Mốc 5.4B` — mở ngay sau khi khách chốt)**: Bật `DATA_SOURCE=db`, hoàn thiện 100% tầng `db.repo.ts` trên PostgreSQL schema `cic_license`, cắm adapter thật (`NodemailerSmtpAdapter`, `VendorOpenApiHttpAdapter` tùy chọn) và công cụ Migrate từ file Excel/CSV xuất ra từ web CUBA `:8080` cũ.
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định (`BD-01` → `BD-16`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md), [`docs/02-data-model.md`](../02-data-model.md), [`docs/04-ui-design-system.md`](../04-ui-design-system.md), [`docs/05-bao-mat-va-kiem-soat-loi.md`](../05-bao-mat-va-kiem-soat-loi.md) và [`docs/06-tich-hop-erp-va-hang.md`](../06-tich-hop-erp-va-hang.md).

---

## 1. Mốc 5.1 — Tổng Quan Quản Trị (`/admin`)

### 1.1. Bố cục chuẩn `CIC ERP` (Responsive Desktop `>= 1280px`, Tablet `768px`, Mobile `390px`)
1. **Hàng 1 — 5 Thẻ KPI chính có glow & thanh tiến độ** *(bấm được để đi thẳng sang danh sách đã lọc sẵn)*:
   - **Key CIC đang hiệu lực**: tổng `isCicProvided === true && effectiveStatus !== 'revoked'` $\rightarrow$ `/admin/customer-keys`.
   - **Sắp hết hạn (`<= 30` ngày)**: tổng `effectiveStatus === 'expiring_soon'` $\rightarrow$ `/admin/customer-keys?status=expiring_soon`.
   - **Kho Keys sẵn sàng xuất**: tổng `key_pool.poolStatus === 'in_stock'` *(với `sales_viewer` vẫn giữ nguyên thẻ hiển thị số tồn chỉ đọc không gắn link bấm để giữ cân đối lưới 5 cột và tránh bấm sang trang 403)* $\rightarrow$ `/admin/key-pool?status=in_stock`.
   - **Yêu cầu hỗ trợ đang mở**: tổng `support_requests.status IN ('open', 'processing')` trong Data Scope $\rightarrow$ `/admin/support-requests?status=open`.
   - **Khách hàng đang hoạt động**: tổng khách hàng trong Data Scope + dòng phụ số tài khoản Portal đã bật $\rightarrow$ `/admin/customers`.
2. **Hàng 2 — Dải 6 thẻ trạng thái Vòng đời Key nền pastel (đồng bộ 100% `BD-16`)**:
   - `Chờ kích hoạt hãng` *(chỉ Key `vendor_api` chưa có `expiredAt` — nền `cyan-50`)*
   - `Đang hiệu lực` *(nền `emerald-50`)*
   - `Sắp hết hạn` *(nền `amber-50`)*
   - `Đã hết hạn` *(nền `rose-50`)*
   - `Đã thu hồi` *(nền `slate-100`)*
   - `Khách tự quản lý` *(`isCicProvided === false` — nền `slate-100/80`, lọc chặt theo `isCustomerVisibleInScope`, **chỉ xem số tổng hợp không gắn link bấm** nhằm giữ đúng cam kết cô lập dữ liệu phần mềm nội bộ của khách hàng)*
3. **Hàng 3 — 2 Biểu đồ `Recharts` chuẩn `docs/04-ui-design-system.md`**:
   - **Trái (`lg:col-span-8`) — `ComposedChart` (cao `320px`, 12 tháng gần nhất + 3 tháng sắp tới)**:
     - Cột cam `#f97316` (`radius={[6,6,0,0]}`): Số lượng Key CIC mới bàn giao theo tháng (`issuedAt`).
     - Miền/Đường cyan `#22d3ee` (gradient `opacity 0.28 → 0`): Số lượng Key đến hạn tái ký theo tháng (`expiredAt` — kéo thêm +3 tháng tới để Sale nhìn trước làn sóng gia hạn).
     - Đường hồng `#f472b6`: Số lượt Yêu cầu hỗ trợ / Đổi máy phát sinh theo tháng.
     - Lưới ngang nét đứt `#e2e8f0`, không vẽ lưới dọc.
   - **Phải (`lg:col-span-4`) — `PieChart` Donut (cao `218px`, 7 màu chuẩn)**:
     - Phân bổ Key CIC đang hiệu lực theo **Sản phẩm** (Top 6 sản phẩm + nhóm gộp `"Khác"` nếu > 6 sản phẩm để chú giải không tràn), ở tâm đặt `TỔNG SỐ` + tổng đậm `tabular-nums`, bên dưới liệt kê chú giải kèm tỷ lệ `%`.
4. **Hàng 4 — 2 Bảng Hành động ngay**:
   - **Top 10 Key sắp hết hạn / vừa quá hạn**: Mã Key, Khách hàng, Sản phẩm, Sale phụ trách, số ngày còn lại (`tabular-nums`), nút 1 chạm mở Chi tiết Key (`/admin/customer-keys`).
   - **Tình trạng Vận hành Tự động & Yêu cầu chờ xử lý**: 5 yêu cầu hỗ trợ đang `open`/`processing` mới nhất + dải trạng thái nhanh (lần quét OpenAPI gần nhất, số email gửi thành công / lỗi cần `Resend` kèm link `/admin/email-logs?status=failed`).

### 1.2. Quy tắc Nghiệp vụ & Bảo mật (`BR-5.1.*`)
- **`BR-5.1.1` — Áp chặt Data Scope theo `BD-04`**:
  - `super_admin` và `license_operator` (`dataScope: "all"`): xem toàn công ty.
  - `sales_viewer` (`dataScope: "own"` / `"unit"`): toàn bộ KPI, dải trạng thái, biểu đồ `Recharts` và Top 10 Key sắp hết hạn **chỉ tổng hợp từ tập khách hàng trong phạm vi phụ trách của chính Sale đó** (`isCustomerVisibleInScope`), không rò rỉ dữ liệu khách của đơn vị/Sale khác.
- **`BR-5.1.2` — Một nguồn sự thật duy nhất (`BD-16`)**: Mọi con số KPI và biểu đồ đều tính bằng `computeEffectiveVendorStatus()`, đảm bảo khớp 100% với trang danh sách `/admin/customer-keys`.
- **`BR-5.1.3` — An toàn Render SSR & Responsive**: Component biểu đồ Recharts là Client Component tách riêng, bọc `ResponsiveContainer` với `minWidth={0}` và chiều cao cố định để không phát sinh warning width `-1` trên Next.js App Router và không tràn ngang trên Mobile `390px`.

---

## 2. Mốc 5.2 — Cổng OpenAPI Hãng Tùy Chọn (Tắt Mặc Định `BD-18`) & Worker Quét Hạn Định Kỳ

### 2.1. Kiến trúc Adapter & Thực thể `key-check-logs`
- Tách tầng giao tiếp theo Adapter Pattern tại `src/lib/integrations/vendor-api/` (**tắt mặc định `vendor_api_config.enabled = false`** để hệ thống chạy độc lập hoàn toàn không phụ thuộc API hãng nào):
  - `types.ts`: interface `VendorKeyCheckAdapter` (`testConnection()`, `querySerialKey(keyCode)`).
  - `vendor-openapi-http.adapter.ts`: adapter chuẩn RSA/HMAC tùy chọn cho đối tác có API kiểm tra serial (cache khóa RSA 15 phút, timeout cứng `8.000 ms`, retry tối đa `1` lần khi gặp `429 / 502 / 503 / 504`).
  - `vendor-openapi-mock.adapter.ts`: mô phỏng đầy đủ 4 kịch bản thực tế cho chế độ Mock/Sandbox (*Chờ kích hoạt*, *Đã kích hoạt + trả 20 trường kỹ thuật*, *Sắp hết hạn / Đã hết hạn*, *Lỗi kết nối*).
- Thực thể 5 file `src/features/key-check-logs/` (`schema.ts`, `repository.ts`, `mock.repo.ts`, `db.repo.ts`, `service.ts`) lưu lịch sử vào `cic_license.key_check_logs`.

### 2.2. Hai Luồng Thực Thi & API
1. **Kiểm tra thủ công 1 Key / Lô Key từ giao diện Admin**:
   - `POST /api/admin/customer-keys/[id]/check-vendor` (`requireAdminSession`, capability vận hành — chỉ `super_admin` & `license_operator`).
   - `GET /api/admin/customer-keys/[id]/check-logs` (hiển thị trong Tab **Lịch sử kiểm tra hãng** của Ngăn trượt chi tiết Key `/admin/customer-keys`).
   - `POST /api/admin/key-pool/[id]/check-vendor` (kiểm tra tình trạng Key `in_stock` trong Kho Keys trước khi xuất cấp).
2. **Worker Quét Định kỳ (`POST /api/internal/jobs/sync-vendor-keys`)**:
   - Xác thực bắt buộc `Authorization: Bearer <CRON_SECRET>` so sánh bằng `crypto.timingSafeEqual` (`Chốt chặn 10`), và **bị chặn cứng `404 JSON` trên `PORTAL_HOSTNAME` (`qlkh.cic.com.vn`)** (Cron chỉ gọi nội bộ `localhost`/domain Admin).
   - Cho phép `super_admin` kích hoạt thủ công từ `/admin/integrations` qua `POST /api/admin/integrations/run-vendor-sync` (`requireAdminSession(["super_admin"])`), trả ngay **`202 Accepted`** kèm `syncLogId` (chạy nền bất đồng bộ + UI poll trạng thái `running → success/partial/failed`, tránh tuyệt đối lỗi `504 Gateway Timeout` 60s của Nginx!).
   - Chạy 2 pha tuần tự:
     - **Pha A (`expiryMode === 'vendor_api'`)**: Quét theo **lô ưu tiên tối đa `200 Key`/lượt** (`ORDER BY last_checked_at ASC NULLS FIRST LIMIT 200`) với **giới hạn đồng thời `5` request song song**, cập nhật `last_checked_at = NOW()` và tổng hợp kết quả (`records_processed`, `records_updated`, `error_details`) vào `integration_sync_logs`.
     - **Pha B (`expiryMode === 'fixed_months'`)**: Quét toàn bộ Key CIC có `expired_at IS NOT NULL AND vendor_status <> 'revoked'`, đồng bộ `vendor_status` trong DB khớp `computeEffectiveVendorStatus` (`activated` $\rightarrow$ `expiring_soon` $\rightarrow$ `expired`).

### 2.3. Quy tắc An toàn & Edge Cases Bắt Buộc (`BR-5.2.*`)
- **`BR-5.2.1` — Bảo vệ Ngày hết hạn Dự kiến (`No-Null-Overwrite`)**:
  - Chỉ cập nhật `license_keys.expired_at` khi OpenAPI hãng trả về `invalidTime` hợp lệ và **khác `null`**.
  - Tuyệt đối không lấy `null` từ API hãng ghi đè làm mất `expired_at` đã chốt theo hợp đồng. Với Key vĩnh viễn có check hãng (như `enjiCAD Perpetual`), hãng trả `invalidTime = null` & `status = Activated` $\rightarrow$ chỉ cập nhật `activated_at = firstActiveTime`, `vendor_status = 'activated'`, `last_checked_at = NOW()`.
- **`BR-5.2.2` — Cấm đụng vào Key đã thu hồi & Key tự quản lý**: Bỏ qua 100% bản ghi có `vendor_status === 'revoked'` hoặc `is_cic_provided === false`. Nếu nhân viên bấm *Kiểm tra ngay* trên sản phẩm không phải `vendor_api` (`fixed_months` / `perpetual`), trả `400 Bad Request` kèm thông báo rõ ràng.
- **`BR-5.2.3` — Mã hóa bí mật AES-256-GCM & Chống ghi đè chuỗi che**:
  - `accessKeyId` & `accessKeySecret` lưu trong `cic_license.system_settings` (key `vendor_api_config`, mặc định `enabled = false`) mã hóa bằng `src/lib/crypto-settings.ts` (**AES-256-GCM**, IV 12 bytes ngẫu nhiên, AuthTag 16 bytes, khóa dẫn xuất từ `SETTINGS_ENCRYPTION_KEY`).
  - API trả về UI chỉ trả dạng che (`••••1234`, kèm cờ `hasSecretConfigured: true`). Khi Admin lưu cấu hình mà để trống hoặc giữ nguyên chuỗi che `••••`, server **bắt buộc giữ nguyên secret cũ**, cấm ghi đè chuỗi mask vào DB.
- **`BR-5.2.4` — Khóa chống chạy chồng chéo Nguyên tử ở tầng DB (`Partial Unique Index`)**:
  - Đánh **Partial Unique Index** trực tiếp lên `cic_license.integration_sync_logs` trong Migration `0004`:
    ```sql
    CREATE UNIQUE INDEX IF NOT EXISTS uq_running_sync_job
    ON cic_license.integration_sync_logs (provider)
    WHERE status = 'running';
    ```
  - Trước khi `INSERT` bản ghi `running` mới, chạy `UPDATE cic_license.integration_sync_logs SET status = 'failed', finished_at = NOW() WHERE provider = $1 AND status = 'running' AND started_at < NOW() - INTERVAL '15 minutes'` để dọn stale lock bị crash; nếu `INSERT` vướng `23505` (đang có worker khác chạy) $\rightarrow$ trả ngay `409 Conflict`, chống race-condition 100%.
  - Khi lỗi mạng/timeout xảy ra ở 1 phần số Key, tổng kết `integration_sync_logs.status = 'partial'` (không làm sập cả lô quét!).
- **`BR-5.2.5` — Chống phình bảng `key_check_logs` (Smart Diff Logging)**:
  - Khi Worker chạy ngầm định kỳ mà kết quả hãng trả về **không thay đổi trạng thái hay ngày kích hoạt/hết hạn** so với dữ liệu hiện tại: chỉ cập nhật `license_keys.last_checked_at = NOW()`, **không chèn thêm dòng trùng lặp** vào `key_check_logs`.
  - Chỉ ghi dòng mới vào `key_check_logs` khi: **(1) có thay đổi trạng thái/hạn dùng**, **(2) phát sinh lỗi API**, hoặc **(3) nhân viên bấm nút thủ công `Kiểm tra hãng ngay`** (giảm >90% dung lượng JSONB mỗi năm).

---

## 3. Mốc 5.3 — Hệ Thống Email Tự Động (3 Màn Tách Biệt + Digest Engine + SMTP)

### 3.1. Ba Màn Hình Quản Trị Riêng Biệt (Khớp Sidebar)
1. **`/admin/email-templates`** (*Mẫu Email thông báo* — `super_admin`):
   - Thực thể 5 file `src/features/email-templates/`.
   - Khởi tạo sẵn **8 mẫu chuẩn hệ thống** (`isSystemTemplate`, cấm xóa cứng — chỉ cho sửa nội dung, tiêu đề, bật/tắt `isActive` và khôi phục mặc định):
     1. `EXPIRY_DIGEST_CUSTOMER` — Nhắc hạn/quá hạn gom theo Khách hàng
     2. `EXPIRY_DIGEST_SALE` — Báo cáo nội bộ gom theo từng Sale phụ trách
     3. `POST_ACTIVATION_CARE` — Chăm sóc định kỳ +365/+730 ngày cho Key vĩnh viễn
     4. `PORTAL_WELCOME` — Cấp tài khoản & hướng dẫn đăng nhập Cổng Khách hàng
     5. `PORTAL_OTP` — Mã xác thực đăng nhập 6 chữ số (hiệu lực 5 phút)
     6. `PORTAL_RESET_PASSWORD` — Liên kết đặt lại mật khẩu 1 lần
     7. `HANDOVER_DELIVERY` — Gửi Biên bản bàn giao NĐ 30 & danh sách Key sau `⚡ Bàn giao nhanh`
     8. `SUPPORT_REPLY_NOTIFY` — Thông báo khi CIC phản hồi / hoàn tất Yêu cầu Hỗ trợ
   - Ngăn trượt chỉnh sửa kèm **Danh sách biến mẫu hợp lệ (Whitelist)** (click để chèn nhanh `{{companyName}}`, `{{taxCode}}`, `{{keysTableHtml}}`, `{{portalUrl}}`, `{{hotline}}`, `{{saleOwnerName}}`...), **Xem trước trực tiếp (`Live Preview` trong `<iframe sandbox="" />`)**, và nút **Gửi thử tới email của tôi (`Send Test Email`)**.
2. **`/admin/alert-rules`** (*Cấu hình Lịch nhắc hạn* — `super_admin`):
   - Thực thể 5 file `src/features/alert-rules/`.
   - **Quy ước dấu thống nhất toàn hệ thống (đồng bộ `siteConfig.defaults.expiryAlertMilestonesDays`)**:
     - Số âm (`-30`): **Trước khi hết hạn 30 ngày**
     - Số `0`: **Đúng ngày hết hạn**
     - Số dương (`+30`, `+60`): **Sau khi quá hạn 30 / 60 ngày**
   - **Bộ 6 mốc khởi tạo mặc định**:
     - `before_or_after_expiry`: **`-30`**, **`0`**, **`+30`**, **`+60`** ngày (Admin có thể thêm `-60`, `-15`... hoặc bật/tắt tùy ý).
     - `after_activation`: **`+365`** (1 năm) và **`+730`** (2 năm) kể từ `activatedAt` (fallback `issuedAt`) cho Key vĩnh viễn (`perpetual`).
   - Ràng buộc **Unique `(rule_type, offset_days)`** (cấm tạo 2 rule trùng ngày gây gửi đôi).
   - Validate danh sách `ccEmails` (nhiều email ngăn cách bằng dấu phẩy `,`).
   - Nút **`Chạy thử Quét hôm nay (Dry-Run)`**: tính toán tức thì và hiển thị ngăn trượt danh sách Khách hàng / Sale / Số Key trúng mốc trong ngày hôm nay **mà chưa gửi email thật**, kèm nút **`Gửi ngay cho lô này`** nếu Admin muốn kích hoạt thủ công.
3. **`/admin/email-logs`** (*Lịch sử gửi Email* — `super_admin` & `license_operator`):
   - Thực thể 5 file `src/features/email-logs/`.
   - Lọc theo Trạng thái (`pending`, `sent`, `failed`), Loại kích hoạt (`expiry_digest`, `sale_digest`, `care_milestone`, `handover`, `portal_auth`, `support`, `test`), Khách hàng, Khoảng thời gian, tìm kiếm theo người nhận/tiêu đề.
   - Ngăn trượt xem chi tiết nội dung email trong **`<iframe sandbox="" srcDoc={bodyHtml} />`** (cách ly tuyệt đối CSS/script, an toàn XSS 100%) + hiển thị `errorMessage` và số lần `retryCount`.
   - Nút **`Gửi lại (Resend)`** (`POST /api/admin/email-logs/[id]/resend`) cho các bản ghi `failed` / `pending`.

### 3.2. Quy tắc Nghiệp vụ & Chống Spam/XSS (`BR-5.3.*`)
- **`BR-5.3.1` — Gom Digest thông minh (Anti-Spam)**:
  - Trong 1 ngày chạy quét, nếu 1 khách hàng có $N$ Key cùng chạm mốc của 1 `alert_rule`, hệ thống **CHỈ gửi đúng 01 Email Digest** chứa bảng HTML toàn bộ $N$ Key đó cho khách hàng.
  - Tương tự, gom toàn bộ Key trúng mốc theo từng **`sale_owner_email`** để gửi đúng **01 email tổng hợp/Sale/ngày** (tránh spam hàng chục mail rời cho Sale).
- **`BR-5.3.2` — Chống gửi trùng tuyệt đối, Đồng bộ `Resend`, Múi giờ `Asia/Ho_Chi_Minh` & Cửa sổ Quét bù 3 ngày (`Catch-up Window`)**:
  - Bổ sung bảng `cic_license.email_alert_dispatches` (Migration `0004`) với khóa ngoại **`email_log_id UUID REFERENCES cic_license.email_logs(id) ON DELETE CASCADE`** và khóa **`UNIQUE (license_key_id, alert_rule_id, target_date)`**.
  - **Đồng bộ Transaction giữa Dispatch & Lỗi SMTP (`Resend`)**: Khi tạo lệnh gửi Digest, hệ thống ghi `email_logs (status = 'pending')` + `email_alert_dispatches (email_log_id)` **trong cùng 01 DB Transaction**. Nếu SMTP thành công $\rightarrow$ `status = 'sent'`; nếu SMTP lỗi $\rightarrow$ `status = 'failed'` và **vẫn giữ nguyên liên kết `email_alert_dispatches`** để Cron không đẻ thêm bản ghi log rác mới — việc gửi bù thực hiện tập trung qua nút **`Resend`** (hoặc **`Gửi lại tất cả lỗi`**) trên `/admin/email-logs` (chỉ xóa dispatch nếu Admin chủ động hủy hẳn log lỗi đó).
  - **Ép múi giờ Việt Nam (`Asia/Ho_Chi_Minh`)**: Toàn bộ phép tính ngày hiện tại và chênh lệch số ngày trong Worker bắt buộc quy đổi theo **`Asia/Ho_Chi_Minh`** (`AT TIME ZONE 'Asia/Ho_Chi_Minh'` trên SQL và `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })` trên Node.js), cấm dùng `CURRENT_DATE` / `toISOString().slice(0, 10)` theo UTC gây lệch 1 ngày.
  - **Cửa sổ quét bù 3 ngày (`Catch-up Window`)**: Thay vì so khớp cứng `daysDiff === offsetDays` (rủi ro mất nhịp nếu server bảo trì 1 ngày), Worker quét các Key nằm trong cửa sổ **`[offsetDays .. offsetDays + 2]`** (VD mốc `-30` quét `-30, -29, -28`) mà **chưa có bản ghi trong `email_alert_dispatches`** của cặp `(license_key_id, alert_rule_id, target_date)`. Nhờ khóa `UNIQUE`, ngày thường không gửi trùng mà lỡ sập server 1–2 ngày vẫn tự động bù đủ 100%, và khi gia hạn sang năm mới (`target_date` mới) hệ thống tự gửi bình thường cho chu kỳ mới!
- **`BR-5.3.3` — Cơ chế xác định người nhận (Recipient Resolution) & Chống lộ Key**:
  - Chỉ quét Key `is_cic_provided === true && vendor_status !== 'revoked'`.
  - Email Khách hàng: ưu tiên toàn bộ `customer_contacts` đang `is_active === true && can_login === true` của công ty $\rightarrow$ fallback `customers.email` $\rightarrow$ nếu vẫn trống thì ghi 1 bản ghi `email_logs (status = 'failed', error_message = 'Thiếu email người liên hệ hoặc email đơn vị')` để vận hành xử lý.
  - Email Sale phụ trách: ưu tiên `license_keys.sale_owner_email` $\rightarrow$ `contracts.sale_owner_email` $\rightarrow$ `customers.sale_owner_email`.
- **`BR-5.3.4` — Cấm `Resend` email nhạy cảm chứa mã hết hạn**:
  - Các bản ghi `email_logs` thuộc nhóm `trigger_type = 'portal_auth'` (`PORTAL_OTP`, `PORTAL_RESET_PASSWORD`) **tuyệt đối khóa nút `Resend`** ở cả UI lẫn API (`400 Bad Request`) để không gửi lại mã OTP/token đã hết hạn 5 phút.
- **`BR-5.3.5` — Chống HTML/XSS Injection & Chế độ Test Redirect**:
  - Engine nội suy mẫu (`src/lib/email/template-renderer.ts`) **HTML-escape 100%** mọi biến văn bản (`companyName`, `subject`, `keyCode`...); riêng biến bảng `{{keysTableHtml}}` được sinh phía server với escape từng ô.
  - Cấu hình SMTP trong `/admin/integrations` hỗ trợ trường **`testRedirectEmail`**: khi bật chế độ kiểm thử, mọi email gửi ra tự động chuyển `to` sang `testRedirectEmail` (gắn tiền tố `[TEST → original@email]` vào tiêu đề), loại bỏ 100% rủi ro gửi nhầm email sang khách hàng thật lúc UAT!
  - **Cảnh báo chống bỏ quên `testRedirectEmail` khi Go-Live**: Bất cứ khi nào `testRedirectEmail` đang bật khác rỗng, hiển thị **băng rôn cảnh báo vàng cố định trên đầu trang `/admin/integrations` và `/admin/email-logs`**: *"Chế độ Chuyển hướng Email Kiểm thử đang BẬT — Mọi email khách hàng (bao gồm cả mã OTP Portal) đang được chuyển về `<testRedirectEmail>`"* để tránh quên tắt sau khi lên Production.
- **`BR-5.3.6` — Kết nối chung `mailerService` cho toàn hệ thống**:
  - Chuẩn hóa 1 cổng gửi thư duy nhất `src/lib/email/mailer.ts` (`SimulatedMailerAdapter` khi Mock/chưa cấu hình SMTP, `SmtpMailerAdapter` khi bật SMTP thật ở Mốc 5.4B) để toàn bộ luồng `OTP`, `Quên mật khẩu`, `⚡ Bàn giao nhanh`, `Phản hồi Ticket` và `Nhắc hạn tự động` đều ghi nhận thống nhất vào `email_logs`.

---

## 4. Mốc 5.4 — Kết Nối, Audit Logs, PostgreSQL (`cic_license`) & Migrate `:8080`

Chia làm 2 đợt rõ ràng đúng chiến lược đã chốt:

### 4.1. Đợt 1 — Mốc 5.4A (Hoàn thiện trọn bộ UI & Mock Demo để chốt với Khách hàng)
1. **Màn hình Kết nối & Cấu hình Hệ thống (`/admin/integrations` — `super_admin`)**:
   - Thực thể 5 file `src/features/system-settings/` (dùng chung bảng `cic_license.system_settings` + `integration_sync_logs`) kết hợp mã hóa **AES-256-GCM** (`src/lib/crypto-settings.ts`).
   - 4 khối cấu hình gọn, trực quan:
     - **SMTP Email Server**: Host, Port, Secure TLS, Username, Password (masked), From Name/Email, Test Redirect Email, nút **`Kiểm tra kết nối & Gửi email thử`**.
     - **Cổng OpenAPI Hãng (Tùy chọn — Tắt mặc định)**: Công tắc Bật/Tắt, chế độ Sandbox/Live, Base URL, `accessKeyId`, `accessKeySecret` (masked), nút **`Kiểm tra kết nối`** & **`Chạy đồng bộ hạn ngay`**.
     - **Kết nối `CIC ERP` (Chờ sẵn Phase 6)**: công tắc *Chế độ Độc lập (Tắt)* / *Kết nối ERP*, API URL, Read-only Token (masked) — khóa chỉ lưu cấu hình chuẩn bị cho Phase 6.
     - **Lịch sử Chạy Đồng bộ (`integration_sync_logs`)**: bảng 20 lần chạy gần nhất (provider, manual/scheduled, status, số bản ghi xử lý/cập nhật, chi tiết lỗi).
2. **Màn hình Nhật ký Audit (`/admin/audit-logs` — `super_admin`)**:
   - Thực thể 5 file `src/features/audit-logs/`.
   - **Tự động ghi Audit Logs (Fail-safe, Redacted)** cho các thao tác trọng yếu: Đăng nhập/xuất, Tạo/Sửa/Khóa User & Tài khoản Portal, Cấp/Thu hồi/Trả kho Key, Phát hành/Thu hồi Văn bản NĐ 30, Sửa cấu hình SMTP/OpenAPI/Mẫu Email/Lịch nhắc, Xử lý Ticket.
   - **`BR-5.4.1` — Bảo vệ bí mật trong Audit (`redactSensitiveAuditFields`)**: Tự động lọc bỏ/che cứng mọi khóa chứa `password`, `secret`, `token`, `otp`, `hash` khỏi `diff_summary` trước khi ghi.
   - **`BR-5.4.2` — Bất biến (Immutable)**: Giao diện `/admin/audit-logs` chỉ có tra cứu, lọc (`actorType`, `action`, `entityType`, khoảng ngày, từ khóa), xem JSON diff chi tiết và **Xuất CSV đối soát** — tuyệt đối không có nút Sửa/Xóa.
3. **Migration SQL `0004_phase5_automation_and_audit.sql`** *(cô lập 100% trong `cic_license.*`)*:
   - Bảng `cic_license.email_alert_dispatches` với `email_log_id UUID NOT NULL REFERENCES cic_license.email_logs(id) ON DELETE CASCADE` và `UNIQUE (license_key_id, alert_rule_id, target_date)` (`BR-5.3.2`).
   - Partial Unique Index `uq_running_sync_job` trên `cic_license.integration_sync_logs (provider) WHERE status = 'running'` (`BR-5.2.4`).
   - Ràng buộc `UNIQUE (rule_type, offset_days)` trên `cic_license.alert_rules`.
   - Các index tối ưu cho `key_check_logs (license_key_id, checked_at DESC)`, `email_logs (status, created_at DESC)`, `audit_logs (created_at DESC, entity_type)` và `integration_sync_logs (provider, status, started_at DESC)`.

### 4.2. Đợt 2 — Mốc 5.4B (Chuyển đổi PostgreSQL Thật & Migrate `:8080` — Thực hiện sau khi khách duyệt Demo)
1. **Shared PostgreSQL Pool cô lập tuyệt đối (`src/lib/db/pool.ts`)**:
   - Driver `pg` (connection pool cấu hình `max: 15`, `idleTimeoutMillis: 30_000`, `connectionTimeoutMillis: 5_000`).
   - Đặt `options: "-c search_path=cic_license"` kèm tiền tố tường minh `cic_license.<table_name>` trên 100% câu SQL (`AGENTS.md` Mục 0).
   - Helper `withTransaction(fn)` chạy `BEGIN / COMMIT / ROLLBACK` trên cùng 1 `PoolClient` (dùng cho `withdrawFifo` với `FOR UPDATE SKIP LOCKED` `BD-08`, `Quick Handover`, `Import Commit`, và `One-Time Burn` `/checkin/[token]`).
2. **Hoàn thiện 100% 14 `db.repo.ts`** & nâng cấp `GET /api/health` kiểm tra `SELECT 1` trên `cic_license` khi `DATA_SOURCE=db` (không lộ connection string).
3. **Cắm Adapter Thật**: `NodemailerSmtpAdapter` (SMTP TLS/STARTTLS) và `VendorOpenApiHttpAdapter` (chỉ bật nếu có đối tác cung cấp API), cấu hình cron job gọi `/api/internal/jobs/sync-vendor-keys` (02:00) & `/api/internal/jobs/send-alert-emails` (07:30) bằng `CRON_SECRET`.
4. **Công cụ Migrate dữ liệu từ Excel/CSV Export của hệ thống CUBA `:8080` cũ (`scripts/migrate-legacy-8080.mjs`)**:
   - **`BR-5.4.3` — Bắt buộc 2 bước `--dry-run` $\rightarrow$ `--apply` & 100% Idempotent**:
     - Đọc thư mục chuẩn gồm 4 file CSV/Excel export từ web cũ: `products.csv`, `customers.csv`, `contacts.csv`, `license_keys.csv` (hỗ trợ cả Key CIC lẫn Key khách tự quản lý).
     - Chế độ `--dry-run` (mặc định) không ghi DB: sinh báo cáo chi tiết `migration-report.json` gồm số dòng hợp lệ, số dòng trùng/bỏ qua và xử lý 3 bẫy dữ liệu thực tế Việt Nam:
       1. **Excel cắt mất số `0` đầu của MST & SĐT**: Tự phát hiện MST 9 chữ số (`100107862` → gợi ý/tự bù `0100107862`), MST chi nhánh 12 chữ số (`100107862-001` → `0100107862-001`) và SĐT 9 chữ số (`909123456` → `0909123456`), ghi cảnh báo tường minh trong `migration-report.json`.
       2. **Parser ngày tháng tường minh (Cấm `new Date(str)` mặc định của JS)**: Chỉ nhận tường minh `YYYY-MM-DD` hoặc `DD/MM/YYYY` (tránh lỗi đảo nhầm ngày/tháng `05/04/2026` thành ngày 4 tháng 5); ngày sai định dạng báo lỗi dòng cụ thể.
       3. **Key cũ không có Hợp đồng gốc**: Cho phép `contract_id = NULL` (khớp `BR-3.2.6`) kèm `admin_note = 'Migrated from legacy :8080'` để nạp trọn vẹn lịch sử Key cũ mà không bị chặn.
     - Chế độ `--apply` ghi theo đúng thứ tự phụ thuộc (`products → customers → customer_contacts → license_keys`), đối chiếu theo khóa tự nhiên (`SKU`, `normalizeTaxCode`, `lower(email)`, `UPPER(key_code)`) nên chạy lại nhiều lần không sinh dữ liệu rác.
   - **`BR-5.4.4` — Chính sách Mật khẩu Không Mật Khẩu Thô (Zero Weak Hash)**:
     - Toàn bộ tài khoản Portal migrate từ web `:8080` cũ được đặt cứng **`password_hash = NULL`** (tuyệt đối không copy mật khẩu thô hoặc hash cũ). Khách hàng cũ đăng nhập ngay không gián đoạn bằng **`Email OTP 6 số`** hoặc tự đặt mật khẩu `scrypt` mới lần đầu tại `/portal/profile` / `/portal/forgot-password`.

---

## 5. Quy Chuẩn Mock Data Liên Kết Phase 5 (`BD-15`)
Để khách hàng trải nghiệm trọn vẹn Phase 5 ngay ở chế độ Mock Demo (`Mốc 5.1 → 5.4A`):
- Bổ sung seed dữ liệu liên kết 1–1 vào `src/mocks/data/`:
  - `key-check-logs.json`: 4–5 bản ghi lịch sử check OpenAPI gắn đúng `6666...02` (`ENJI-2025-PRO-88A1-1001`) chứa đầy đủ >15 trường kỹ thuật mẫu.
  - `email-templates.json`: đủ 8 mẫu email HTML trình bày đẹp, đúng nhận diện CIC.
  - `alert-rules.json`: đủ 6 mốc mặc định (`-30`, `0`, `+30`, `+60` ngày hết hạn + `+365`, `+730` ngày chăm sóc) nối đúng `templateId` tới `email-templates.json`.
  - `email-logs.json`: 5–6 lịch sử email (gồm cả `sent`, `failed` có nút `Resend`, và `portal_auth` để kiểm chứng khóa `Resend`) nối đúng `customerId`, `templateId`, `alertRuleId`.
  - `audit-logs.json` & `integration-sync-logs.json`: 6–8 bản ghi vận hành thực tế nối đúng `admin-users.json` & `customers.json`.
- Mở rộng `tests/unit/mock-integrity.test.ts` kiểm tra tự động toàn bộ khóa ngoại của 6 bộ dữ liệu mới trong `npm run ci:gate`.

---

## 6. Checklist E2E Từng Mốc Phase 5 (Desktop `1440px` & Mobile `390px`)
- **Mốc 5.1:** Đăng nhập `super_admin` vào `/admin` kiểm tra 5 KPI glow, 6 thẻ pastel chuẩn `BD-16`, biểu đồ `ComposedChart` & Donut `PieChart` render mượt không tràn ngang (Desktop & Mobile), bấm vào thẻ `Sắp hết hạn` nhảy đúng `/admin/customer-keys?status=expiring_soon` $\rightarrow$ Đăng nhập `sales_viewer` (`tuan.lm`) xác nhận KPI & bảng chỉ hiển thị khách trong phạm vi phụ trách.
- **Mốc 5.2:** Vào `/admin/customer-keys` mở chi tiết `ENJI-2025-PRO-88A1-1001`, bấm **`Kiểm tra hãng ngay`**, xác nhận Tab `Lịch sử kiểm tra hãng` thêm bản ghi mới có JSON payload chi tiết & không ghi đè `null` lên `expiredAt` của Key hợp đồng $\rightarrow$ Gọi `POST /api/internal/jobs/sync-vendor-keys` sai/đúng `CRON_SECRET` xác nhận `401` / `200` + chặn chạy chồng chéo `409`.
- **Mốc 5.3:** Sửa mẫu email tại `/admin/email-templates` xem Live Preview cách ly & bấm Gửi thử $\rightarrow$ Vào `/admin/alert-rules` thử tạo mốc trùng `-30` xác nhận chặn lỗi, bấm **`Chạy thử Quét (Dry-Run)`** xem danh sách trúng mốc $\rightarrow$ Vào `/admin/email-logs` xem nội dung HTML trong iframe sandbox, bấm **`Resend`** bản ghi `failed` chuyển sang `sent`, và xác nhận bản ghi `OTP` bị khóa nút `Resend`.
- **Mốc 5.4A:** Vào `/admin/integrations` lưu cấu hình SMTP/OpenAPI, xác nhận API trả secret dạng che `••••` và bấm lưu lại không làm mất secret cũ, bật `Test Redirect Email` $\rightarrow$ Vào `/admin/audit-logs` xác nhận các thao tác vừa làm được ghi nhận đầy đủ & 0 rò rỉ secret/password trong `diff_summary` $\rightarrow$ Kiểm tra `0px` tràn ngang trên Mobile `390×844` ở tất cả màn hình mới.
- **Mốc 5.4B (khi chuyển DB):** Chạy 4 migration SQL `0001 → 0004` trên PostgreSQL schema `cic_license`, bật `DATA_SOURCE=db`, kiểm tra `GET /api/health` + Integration Test toàn bộ 14 `db.repo.ts` + chạy `migrate-legacy-8080.mjs --dry-run` và `--apply` xác nhận idempotent 100%.

---

## 7. Lưu Ý Kỹ Thuật Bắt Buộc Ở Tầng Runtime (Phase 5)
1. **Không dùng `dangerouslySetInnerHTML` trần để xem trước Email**: Mọi màn hình xem trước Email (`/admin/email-templates`, `/admin/email-logs`) bắt buộc dùng **`<iframe sandbox="" srcDoc={html} />`** (không cấp `allow-scripts`, `allow-same-origin`) để tránh CSS email phá vỡ layout Admin và chặn tuyệt đối XSS.
2. **Mã hóa AES-256-GCM chuẩn trong `src/lib/crypto-settings.ts`**: Định dạng lưu chuỗi `enc:v1:<ivHex>:<tagHex>:<cipherHex>`, khóa 32 bytes dẫn xuất bằng `sha256(env.SETTINGS_ENCRYPTION_KEY)`. Nếu thiếu khóa trên Production, `loadServerEnv()` phải fail-fast ngay lúc khởi động.
3. **Chống `CRON_SECRET` rò rỉ & Timing Attack**: So sánh token trong `/api/internal/jobs/**` bắt buộc dùng `crypto.timingSafeEqual` trên Buffer cùng độ dài, không dùng `===` thông thường.
4. **Hàng rào `guardrails.test.ts` & Chặn `/api/internal/jobs/**` trên `PORTAL_HOSTNAME`**:
   - Cập nhật `tests/unit/guardrails.test.ts` công nhận thêm nhánh `/api/internal/jobs/**` với quy tắc bắt buộc gọi `requireCronSecret(request)` ngay đầu Route Handler.
   - Đảm bảo `src/middleware.ts` trên domain công khai `PORTAL_HOSTNAME` (`qlkh.cic.com.vn`) **chặn cứng `404 JSON` toàn bộ `/api/internal/jobs/**`** (Cron chỉ gọi qua nội bộ `localhost`/domain Admin, tuyệt đối không phơi endpoint job ra domain khách hàng).
