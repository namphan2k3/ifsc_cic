# Rule 04 – Bảo Mật, Cô Lập Khách Hàng & Các Hành Vi Cấm

## 1. Không bao giờ được làm (Zero-Tolerance)
| Hành vi bị cấm | Hậu quả nếu vi phạm |
| :--- | :--- |
| Tạo API Route trong `/api/admin/**` hoặc `/api/portal/**` mà thiếu `requireAdminSession` / `requirePortalSession` ở dòng đầu | Lộ toàn bộ kho License Key và thông tin khách hàng khi bị gọi trực tiếp qua HTTP. |
| Tin tưởng `customerId` hoặc `actorId` do Client gửi lên trong `body` / `query` ở Cổng Khách hàng | Khách hàng A giả mạo ID để xem trộm hoặc phá hoại danh sách Key của Khách hàng B. |
| Cho phép API của Cổng Khách hàng sửa `keyCode`, `productId`, `expiredAt` hoặc xóa Key có `isCicProvided = true` | Khách hàng xóa/sửa hỏng dữ liệu bản quyền gốc do CIC bán. |
| Lưu mật khẩu dạng plain-text hoặc trả về trường `passwordHash` trong JSON API | Lộ mật khẩu khách hàng và quản trị viên. |
| Fallback về tài khoản mặc định khi `NODE_ENV === "production"` | Chiếm quyền điều khiển hệ thống khi thiếu biến môi trường. |
| Chạy SQL chạm vào `public.*` hoặc chạy `--seed` / `--reset` trên DB Production | Phá hỏng dữ liệu thật hoặc ảnh hưởng các hệ thống dùng chung cụm PostgreSQL. |
| Gửi 50 email rời rạc trong 1 đêm cho cùng 1 khách hàng có 50 key cùng hết hạn | Khóa tài khoản SMTP vì bị đánh dấu Spam — bắt buộc gom thành **1 Email tổng hợp (Digest)** cho mỗi khách hàng/đợt nhắc. |

## 2. Luôn luôn thực hiện
- Kiểm tra rõ yêu cầu hoặc tài liệu `docs/02-data-model.md` trước khi thêm cột/bảng mới.
- Mọi màn hình danh sách/chi tiết đều phải xử lý đủ 3 trạng thái: **Đang tải (Skeleton)**, **Trống (Empty state hướng dẫn thao tác)** và **Báo lỗi (Error state)**.
- Mọi thao tác Thêm / Sửa / Xóa / Kết nhập Excel / Cấp tài khoản của Admin đều ghi nhận vào `audit_logs`.
- Chạy `npm run ci:gate` xanh 100% trước khi kết thúc phiên làm việc.
