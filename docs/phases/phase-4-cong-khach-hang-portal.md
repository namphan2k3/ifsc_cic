# Đặc Tả Nghiệp Vụ Phase 4 — Cổng IT Khách Hàng (`qlkh.cic.com.vn`)

> [!NOTE]
> - **Trạng thái:** 🟡 **KHUNG NGHIỆP VỤ (DRAFT)** — Sẽ rà soát chốt sâu từng rule `BR-4.*`, edge cases và dựng HTML Prototype ngay sau khi hoàn thành Phase 3.
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-06`, `BD-07`, `BD-14`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md).
> - **Lưu ý phạm vi đã cắt bỏ:** Không làm phân hệ Báo cáo PDF kiểm kê riêng (`BD-14`), chỉ làm chuẩn nút **Xuất Excel** theo bộ lọc ngay trên bảng Key.

---

## 1. Mốc 4.1 — Tổng quan Bản quyền (`/portal`), Chuyển đơn vị & Hồ sơ (`/portal/profile`)
- **Chuyển đổi đơn vị (`Tenant Switcher` — `BD-07`)**: Với tài khoản IT quản trị đa công ty, Header Portal hiển thị nút chuyển nhanh đơn vị đang làm việc và cấp lại cookie session gắn `activeCustomerId` mới; thu hồi phiên tức thì nếu đơn vị đang chọn vừa bị khóa (`BR-2.4.4`).
- **`/portal` (Tổng quan Khách hàng — 4 khối thực dụng)**:
  1. Dải 4 KPI bấm lọc thẳng (*Tổng bản quyền*, *Chưa phân bổ / Thiếu thông tin máy*, *Sắp hết hạn ≤ 30 ngày*, *Yêu cầu hỗ trợ đang mở*).
  2. 2 bảng gọn *"Cần xử lý ngay"*: *Bản quyền sắp hết hạn* (nút Yêu cầu gia hạn) & *Key trống chưa khai báo máy* (nút Gán máy / Copy link tự khai báo).
  3. **Download Hub Mini**: Chỉ hiển thị đúng phần mềm đơn vị đang sở hữu kèm nút *Tải bộ cài* & *HDSD*.
  4. **Hồ sơ pháp lý & Đầu mối CIC**: Tải lại Biên bản/Giấy xác nhận gần nhất + thông tin Sale/Kỹ thuật CIC phụ trách.
- **`/portal/profile`**: Xem thông tin pháp nhân đơn vị, đổi mật khẩu (tự động đồng bộ `password_hash` trên toàn bộ `customer_contacts` cùng `lower(email)` theo `BD-07`).

---

## 2. Mốc 4.2 — Bản quyền CIC cung cấp (`/portal/cic-keys`)
- **Khóa trường gốc (`BD-06`)**: Khóa cứng toàn bộ trường gốc do CIC cấp (`is_cic_provided = true`), chỉ cho phép cập nhật nhóm trường phân bổ nội bộ (`usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote`).
- **Tiện ích thực chiến**:
  - Sửa nhanh tại chỗ như Excel (`Inline Grid Editing`).
  - Nút tải **Bộ cài & Hướng dẫn** gắn theo từng sản phẩm.
  - Nút tạo **Link Kỹ sư Tự khai báo máy** (`/checkin/[token]`).
  - **Xuất/Nhập Excel phân bổ máy**: Giới hạn tối đa `2.000 dòng/lần`; khớp dòng theo `key_code` trong phạm vi `session.customerId`, tự động bỏ qua mọi cột gốc do CIC cấp và **chặn báo lỗi ngay ở bước `Dry-Run Preview`** nếu file chứa `key_code` lạ không thuộc công ty đang đăng nhập hoặc có 2 dòng trùng `key_code` trong cùng file.

---

## 3. Mốc 4.3 — Link Kỹ sư Tự khai báo máy (`/checkin/[token]`)
- Phạm vi đúng **01 Key**, hạn 7 ngày, lưu SHA-256 token hash, gắn Rate Limit theo IP (`20–30 req/phút`).
- Kỹ sư mở link thấy nút Copy bộ cài/mã Key + copy nhanh lệnh `hostname & getmac` để điền thông tin máy.
- **Đốt token nguyên tử (`One-Time Burn`) bằng 1 câu SQL**:
  `UPDATE ... SET checkin_token_hash = NULL WHERE checkin_token_hash = $1 AND checkin_expires_at > NOW() AND vendor_status <> 'revoked' RETURNING id`
  (`rowCount = 0` báo lịch sự *"Link khai báo đã được sử dụng hoặc hết hiệu lực"*).
- Nếu kỹ sư lỡ gõ nhầm sau khi gửi, IT sửa bằng `Inline Edit` trên `/portal/cic-keys` hoặc tạo link Check-in mới.

---

## 4. Mốc 4.4 — Phần mềm Tự quản lý (`/portal/internal-keys`) & Yêu cầu Hỗ trợ (`/portal/support`, `/admin/support-requests`)
- **`/portal/internal-keys`**: Toàn quyền CRUD + Xuất/Nhập Excel các phần mềm đơn vị tự mua ngoài CIC (`is_cic_provided = false`).
- **`/portal/support` & `/admin/support-requests`**: Tạo và theo dõi ticket đổi máy / chuyển key / gia hạn gắn trực tiếp với từng Key; nhân sự CIC tiếp nhận và phản hồi trên `/admin/support-requests`.
