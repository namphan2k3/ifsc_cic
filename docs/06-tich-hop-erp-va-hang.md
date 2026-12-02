# 06. Kiến Trúc Chờ Sẵn Cho CRM/ERP (`ERP-Ready`) & Tích Hợp API Hãng

## 1. Năm Nguyên Tắc Thiết Kế "ERP-Ready" (Làm Độc Lập Trước – Cắm CRM/ERP Sau Không Đập Đi Xây Lại)

Việc đồng bộ với `CIC ERP` sẽ được thực hiện ở giai đoạn mở rộng sau này. Để đến thời điểm kết nối **không phải sửa cấu trúc bảng, không sửa màn hình UI và không sinh dữ liệu trùng lặp**, hệ thống tuân thủ 5 nguyên tắc ngay từ ngày đầu:

1. **Chuẩn hóa Khóa Nghiệp Vụ Tự Nhiên (`normalizeTaxCode` & `normalizeContractCode`)**:
   - Mọi Mã số doanh nghiệp (`tax_code`) khi lưu vào bảng `customers` (dù nhập tay hay Kết nhập Excel) đều đi qua hàm chuẩn hóa chung (cắt khoảng trắng thừa, chuẩn hóa dấu gạch ngang chi nhánh `-012`, `-020`).
   - Sau này khi kéo Hợp đồng từ CRM/ERP về, nếu chưa khớp `erp_company_id`, hệ thống tự động đối chiếu theo `tax_code` để **gắn thẳng vào đúng hồ sơ Khách hàng đã có sẵn** (giữ nguyên toàn bộ tài khoản Portal và danh sách Key cũ của khách).
2. **Tách riêng màn hình `/admin/contracts` (Hợp đồng / Đợt cấp Key) ngay từ giai đoạn độc lập**:
   - Hôm nay nhân viên dùng `/admin/contracts` để ghi nhận số hợp đồng, khách hàng, email Sale phụ trách và số lượng phần mềm bàn giao (hoặc bỏ qua nếu cấp lẻ trực tiếp ở `/admin/customer-keys`).
   - Tương lai khi nối CRM/ERP, dữ liệu hợp đồng phần mềm đổ thẳng vào đúng bảng `contracts` & màn hình `/admin/contracts` sẵn có này.
3. **Ghi nhận Nguồn gốc Bản ghi (`data_origin`)**:
   - Mọi bản ghi trên `customers`, `customer_contacts`, `contracts`, `products` đều mang nhãn `data_origin = 'manual' | 'excel_import' | 'erp_sync'` kèm cột `erp_*_id` (`NULL`).
4. **Quy tắc Gộp Không Phá Hủy (`Non-Destructive Merge`)**:
   - Khi tác vụ đồng bộ CRM/ERP chạy trong tương lai trên một Khách hàng đã tồn tại, hệ thống chỉ cập nhật các trường thông tin doanh nghiệp chung (*Tên, Địa chỉ, Sale phụ trách*), **tuyệt đối bảo toàn** trạng thái `can_login`, `username`, `password_hash` của tài khoản khách hàng và toàn bộ dữ liệu phân bổ máy/MAC trên `license_keys`.
5. **Tách sẵn Cổng Giao Tiếp (`ErpSyncPort` Adapter Pattern)**:
   - Giao diện cấu hình `/admin/integrations` có sẵn công tắc Bật/Tắt tích hợp ERP (mặc định `Tắt – Chế độ Độc lập`). Khi cần kết nối chỉ việc triển khai lớp `CicErpHttpAdapter` đọc **01 API Hợp đồng Phần mềm** duy nhất:
     - Thông tin chung Hợp đồng: `erpContractId`, `contractCode`, `signedDate`, `contractStatus`, `leadUnit`, `saleOwnerName`, `saleOwnerEmail`.
     - Thông tin Khách hàng & Liên hệ đi kèm trong HĐ: `erpCompanyId`, `taxCode`, `companyName`, `role`, `address`, `endUserCustomer`, mảng `contacts[]`.
     - Danh sách dòng hàng Phần mềm trong HĐ: `erpProductId`, `productCode`, `productName`, `vendorSupplier`, `quantity`.

---

## 2. Tích Hợp Kiểm Tra Hạn Bản Quyền Đa Hãng (Chạy Ngay Từ Giai Đoạn Đầu)

### 2.1. Nhóm 1 – Tích hợp OpenAPI Hãng (Tùy chọn Bật/Tắt – `expiry_mode = 'vendor_api'`)
- **Công tắc Bật/Tắt độc lập (`BD-18`)**: Lưu tại `cic_license.system_settings` (`vendor_gstarcad_config.enabled`). Nếu công ty không còn phân phối GstarCAD hoặc không dùng bất kỳ OpenAPI hãng nào, chỉ cần gạt **Tắt (`enabled = false`)** tại `/admin/integrations`: hệ thống tự động ẩn các nút gọi API hãng trên UI, bỏ qua Pha A trong Cron Worker và vẫn chạy trọn vẹn Pha B (tính hạn theo ngày nội bộ + nhắc hạn Email).
- **Endpoints của hãng (khi bật cho GstarCAD / enjiCAD)**:
  - Lấy khóa công khai RSA: `https://openapi.gstarcad.net/openapi/v1/sn/clientrsa`
  - Truy vấn thông tin Serial Key: `https://openapi.gstarcad.net/openapi/v1/sn/query`
- **Thông tin cấu hình**: `accessKeyId` và `accessKeySecret` (mã hóa AES-256-GCM trong `system_settings`).
- **Ánh xạ dữ liệu trả về**:
  - Cập nhật vào `license_keys` (hoặc `key_pool`): `vendor_status` (`Initialized` $\rightarrow$ `initialized`, `Activated` $\rightarrow$ `activated`, `Expired` $\rightarrow$ `expired`), `activated_at` (`firstActiveTime`), `expired_at` (`invalidTime`), `last_checked_at`.
  - Lưu trọn bộ >20 trường thông số kỹ thuật hãng trả về (`licenseType`, `encryptionType`, `nodeCount`, `servicePeriod`, `inventoryArchiveCode`, `productCode`, `versionCode`, `languageCodes`, `freeUpgrade`, `downwardToVersion`, `remainderYears`, `createTime`, `firstActiveTime`, `invalidTime`...) vào `key_check_logs.raw_payload` để hiển thị trên tab **Lịch sử Key**.

### 2.2. Nhóm 2 – Các Hãng Tính Hạn Theo Gói Hợp Đồng (`expiry_mode = 'fixed_months'`)
- Áp dụng cho *Trimble (SketchUp), Bentley (Plaxis), HTRI, Rowbyte, Autodesk...*:
  - Khi cấp Key mới mà không nhập tay ngày hết hạn cụ thể, hệ thống tự tính `expired_at = issued_at + default_duration_months` (VD: `+12 tháng`).
  - Hàng ngày Worker tự động chuyển `vendor_status` sang `expiring_soon` khi còn `<= 30 ngày` và `expired` khi quá hạn.

### 2.3. Nhóm 3 – Bản Quyền Vĩnh Viễn (`expiry_mode = 'perpetual'`)
- Không đặt hạn khóa key; hệ thống theo dõi mốc `365 ngày` và `730 ngày` kể từ `activated_at` (hoặc `issued_at`) để gửi Email chăm sóc và giới thiệu nâng cấp phiên bản mới.
