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

## 2. Cơ Chế Tính Hạn Bản Quyền Thực Tế (Vận Hành Độc Lập 100%, Không Phụ Thuộc API Hãng)

> [!IMPORTANT]
> **Nguyên tắc thực tế thương mại (`BD-16` & `BD-18`):**
> - Trên **Hợp đồng thương mại** lúc ký chỉ ghi **thời lượng gói** (VD: *12 tháng / 24 tháng*), chưa chốt ngày bắt đầu và ngày kết thúc cụ thể.
> - **Web Quản lý License** là nơi chốt lịch hạn thực tế tại thời điểm bàn giao Key & lập Biên bản bàn giao (`Ngày bàn giao + số tháng gói = Ngày hết hạn`).
> - Hệ thống **không phụ thuộc bất kỳ API hãng nào** và **không gắn cứng tên phần mềm/hãng cụ thể**; cổng OpenAPI bên thứ 3 là tính năng mở rộng **tắt mặc định** (`vendor_api_config.enabled = false`).

### 2.1. Nhóm 1 – Thuê Bao Tính Hạn Từ Ngày Bàn Giao (`expiry_mode = 'fixed_months'` – Mặc định chính)
- Áp dụng cho các phần mềm thuê bao theo năm/tháng (đồng hồ hạn chạy liên tục kể từ ngày phát hành/bàn giao bản quyền, không phụ thuộc thời điểm người dùng mở máy cài đặt thực tế):
  - Khi bàn giao Key mà không sửa tay ngày hết hạn, hệ thống tự tính `expired_at = issued_at + default_duration_months` (kẹp ngày cuối tháng chuẩn lịch `BD-11`, luôn cho phép nhân viên điều chỉnh tay trước khi lưu).
  - Trên **Biên bản bàn giao (`BBBG-CIC`)** và **Trang QR (`/verify/[code]`)** bắt buộc in rõ `Từ DD/MM/YYYY đến DD/MM/YYYY` kèm chú thích pháp lý để tránh hiểu nhầm khi khách cài muộn.
  - Hàng ngày Worker (Pha B) tự động đồng bộ `vendor_status` sang `expiring_soon` khi còn `<= 30 ngày` và `expired` khi quá hạn, cấp dữ liệu cho Email nhắc gia hạn.

### 2.2. Nhóm 2 – Bản Quyền Mua Đứt Vĩnh Viễn (`expiry_mode = 'perpetual'`)
- Áp dụng cho phần mềm mua đứt vĩnh viễn / khóa cứng USB Dongle:
  - Không đặt hạn khóa phần mềm (`expired_at = NULL`, in `Vĩnh viễn` kèm hạn bảo trì/nâng cấp nếu có).
  - Hệ thống theo dõi mốc `+365 ngày` và `+730 ngày` kể từ ngày bàn giao/kích hoạt để gửi Email chăm sóc khách hàng và giới thiệu nâng cấp phiên bản mới.

### 2.3. Nhóm 3 – Cổng OpenAPI Hãng Bên Thứ 3 (`expiry_mode = 'vendor_api'` – Tùy chọn, Tắt mặc định)
- **Công tắc Bật/Tắt độc lập (`BD-18`)**: Lưu tại `cic_license.system_settings` (`vendor_api_config.enabled`, mặc định `false`).
- Khi **Tắt** (trạng thái mặc định): ẩn hoàn toàn nút kiểm tra hãng trên Kho Keys, khóa nút kiểm tra trên Chi tiết Key kèm thông báo, Dashboard hiển thị *Tính hạn nội bộ (OpenAPI hãng: Tắt)*, Cron Worker tự bỏ qua Pha A và vẫn chạy trọn vẹn Pha B.
- Khi **Bật** (nếu trong tương lai có hãng đối tác hoặc phần mềm tự phát triển cung cấp API kiểm tra trạng thái): hỗ trợ cấu hình Base URL + khóa xác thực mã hóa AES-256-GCM trong `/admin/integrations`, lưu log phản hồi vào `key_check_logs.raw_payload` và tuân thủ `No-Null-Overwrite` (`BR-5.2.1`).
