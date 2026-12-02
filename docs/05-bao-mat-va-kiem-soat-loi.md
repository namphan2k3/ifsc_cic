# 05. Quy Chuẩn Bảo Mật, Chống Lỗi P0 Vibe-Code & Toàn Vẹn Dữ Liệu

Tài liệu này đúc kết toàn bộ bài học kiểm toán bảo mật từ thực tế phát triển bằng AI (Vibe-Coding) và biến thành **các chốt chặn kỹ thuật bắt buộc** trong mã nguồn và Unit Test.

---

## 1. Mười Chốt Chặn Bảo Mật & Toàn Vẹn Dữ Liệu Bắt Buộc

### Chốt chặn 1 – Defense-in-Depth tại MỌI API Route (Chặn CVE Bypass Middleware)
- Không bao giờ chỉ dựa vào `src/middleware.ts` để bảo vệ API.
- **Quy tắc**: Mọi Route Handler trong `src/app/api/admin/**` (trừ `/api/admin/auth/login`) bắt buộc gọi `requireAdminSession(request, allowedRoles)`. Mọi Route Handler trong `src/app/api/portal/**` (trừ `/api/portal/auth/**`) bắt buộc gọi `requirePortalSession(request)`.
- Các API không yêu cầu phiên đăng nhập chỉ được phép đặt trong đúng 2 nhánh phạm vi hẹp: `src/app/api/public/verify/**` và `src/app/api/public/checkin/**` (cùng `src/app/api/health`).
- **Kiểm chứng tự động**: `tests/unit/guardrails.test.ts` quét toàn bộ cây thư mục `src/app/api/**` và đánh trượt CI ngay lập tức nếu có bất kỳ file `route.ts` nào vi phạm.

### Chốt chặn 2 – Cô lập Dữ liệu Khách hàng Tuyệt đối (Strict Tenant Isolation)
- Trên Cổng Khách hàng (`qlkh.cic.com.vn`), mọi thao tác đọc/sửa/xóa bản ghi Key hoặc xuất Excel danh sách Key bắt buộc lọc kèm điều kiện kép `WHERE customer_id = $1`, trong đó `$1` lấy trực tiếp từ `portalSession.customerId` đã xác thực chữ ký HMAC.
- Tuyệt đối không nhận `customerId` từ URL hay JSON body của phía khách hàng.

### Chốt chặn 3 – Khóa Ghi Trường Bản Quyền Gốc (`Field-Level Write Lock`)
- Trong tầng `licenseKeysService.updateByPortalCustomer()`, hệ thống kiểm tra trường `isCicProvided`:
  - Nếu `isCicProvided === true`: Chỉ trích xuất qua `PortalUpdateCicKeySchema` gồm đúng 8 trường nội bộ (`usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote`). Mọi trường khác gửi kèm đều bị loại bỏ hoàn toàn; thao tác `DELETE` trả về lỗi `403 Forbidden`.
  - Nếu `isCicProvided === false` (phần mềm ngoài do khách tự thêm): Khách hàng được phép cập nhật tên phần mềm, nhà cung cấp, mã key và được phép xóa bản ghi của công ty mình.

### Chốt chặn 4 – Băm Mật Khẩu, Link Đặt Mật Khẩu & Chống Vét Cạn `Email OTP 6 Số`
- Mật khẩu của Admin và Khách hàng đều băm bằng `node:crypto` `scrypt` (salt ngẫu nhiên 16 bytes, độ dài khóa 64 bytes, so sánh bằng `timingSafeEqual`). Cấm lưu hoặc gửi mật khẩu thô qua email.
- Với **Đăng nhập `Email OTP 6 số`**:
  - Phản hồi yêu cầu gửi OTP luôn đồng nhất (`Anti-Enumeration`) để không lộ danh sách email khách hàng.
  - Mã 6 số sinh bằng `crypto.randomInt(100000, 1000000)`, chỉ lưu bản băm SHA-256 vào `otp_code_hash`, hiệu lực tối đa **5 phút**, chờ tối thiểu **60 giây** mới cho gửi lại, và **xóa hủy mã ngay lập tức nếu nhập sai quá 5 lần**.
- Với khách hàng cũ đã có tài khoản Portal đang hoạt động, luồng `⚡ Bàn giao Key nhanh` **cấm tự động reset mật khẩu cũ của khách**.

### Chốt chặn 5 – Chống Lộ Mã Key Trên Trang Tra Cứu QR Công Khai (`/verify/[code]`)
- Mã `verification_code` trên Biên bản bàn giao / Giấy xác nhận quyền sử dụng bắt buộc là chuỗi ngẫu nhiên mật mã học độ entropy cao (cấm số thứ tự liên tiếp `1, 2, 3`).
- API `/api/public/verify/[code]` **CẤM TUYỆT ĐỐI** đọc hoặc trả về cột `key_code`, `mac_address`, `pc_name`, `end_user_email`, `end_user_phone` (chỉ xác nhận tính hợp lệ của văn bản, tên đơn vị thụ hưởng, MST, số hợp đồng, tên phần mềm, số lượng và thời hạn).

### Chốt chặn 6 – Phạm Vi 1 Key & Tự Hủy Sau 1 Lần Điền Trên `Self-Checkin Link` (`/checkin/[token]`)
- Mỗi token giao máy cho kỹ sư tự khai báo chỉ gắn với **01 dòng `license_keys` duy nhất**, lưu dạng băm SHA-256 (`checkin_token_hash`) kèm hạn tối đa 7 ngày.
- Câu lệnh cập nhật khi kỹ sư gửi form bắt buộc vừa ghi 7 trường phân bổ máy vừa đặt **`checkin_token_hash = NULL`** trong cùng 1 câu lệnh nguyên tử (`One-Time Burn`), đảm bảo liên kết cũ trong lịch sử chat không thể mở lại lần thứ 2 để xem mã Key.

### Chốt chặn 7 – Kiểm Tra Giao Thức `https://` Trên Download Hub
- Mọi đường dẫn cấu hình trong `installerUrl` và `guideUrl` của Sản phẩm bắt buộc qua `SafeHttpsUrlSchema` (`startsWith("https://")`), chặn tuyệt đối lỗi chèn `javascript:` XSS hoặc đường dẫn không mã hóa.

### Chốt chặn 8 – Fail-Fast Cấu Hình Môi Trường Production
- Trong `src/lib/env.ts`, khi `NODE_ENV === "production"`: bắt buộc `DATA_SOURCE === "db"` và khai báo đủ `DATABASE_URL`, `ADMIN_SESSION_SECRET` (`>= 32` ký tự), `PORTAL_SESSION_SECRET` (`>= 32` ký tự, khác `ADMIN_SESSION_SECRET`). Thiếu bất kỳ biến nào phải dừng khởi động ngay, cấm fallback sang Mock.

### Chốt chặn 9 – Bảo Vệ Khóa Bí Mật Tích Hợp & An Toàn Partial Update
- Khóa nhạy cảm trong `cic_license.system_settings` (SMTP password, khóa OpenAPI đối tác tùy chọn, ERP token) mã hóa đối xứng **AES-256-GCM** bằng `SETTINGS_ENCRYPTION_KEY`.
- Mọi thao tác `PATCH` (đặc biệt là `Inline Grid Editing` trên bảng Portal) chỉ cập nhật đúng trường gửi lên, cấm ghi đè `NULL` làm mất dữ liệu các cột khác.

### Chốt chặn 10 – Bảo Vệ Tác Vụ Ngầm (`/api/internal/jobs/**`)
- Các endpoint kích hoạt Cron Job chạy ngầm bắt buộc xác thực header `Authorization: Bearer <CRON_SECRET>` khớp bằng `timingSafeEqual` và có khóa chống chạy chồng chéo.
