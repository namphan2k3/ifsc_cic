# 00. Bắt Đầu Từ Đây – Hệ Thống Quản Lý Key CIC (`IFSC-CIC`)

## 1. Dự án là gì?
Hệ thống **Quản lý Bản quyền Phần mềm CIC** thay thế hệ thống CUBA Platform cũ (`:8080` và `qlkh.cic.com.vn`), bao gồm **02 cổng giao diện chính** và **02 liên kết tác vụ phạm vi hẹp** trên cùng một nền tảng dữ liệu:
1. **Web Quản trị Nội bộ (`/admin`)**: Dành cho nhân sự CIC quản lý Sản phẩm phần mềm (kèm Download Hub), Khách hàng (tra cứu MST tự động), Hợp đồng, Kho Key & Danh sách Key KH (hỗ trợ `Smart Paste` + `⚡ Bàn giao Key nhanh` 1 màn hình), phát hành **Biên bản Bàn giao & Giấy Xác nhận Bản quyền chuẩn Nghị định 30/2020/NĐ-CP (`PDF` + `.docx` kèm QR)**, kiểm tra hạn qua OpenAPI hãng và gửi Email nhắc gia hạn tự động.
2. **Cổng IT Khách hàng (`/portal` – tên miền `qlkh.cic.com.vn`)**: Hỗ trợ đăng nhập **Email OTP 6 số** không cần nhớ mật khẩu, tải bộ cài chính hãng, sửa nhanh phân bổ máy ngay trên bảng (`Inline Edit`), tạo link cho kỹ sư tự khai báo máy, tự quản lý phần mềm mua ngoài CIC và Xuất Excel gọn sạch.
3. **Liên kết Xác thực QR & Tự Khai Báo Máy (`/verify/[code]`, `/checkin/[token]`)**: Tra cứu tính hợp pháp của Biên bản/Giấy xác nhận khi đấu thầu/kiểm toán (không lộ mã Key thật) và trang giao 1 Key dùng 1 lần cho kỹ sư tự điền Tên máy + Địa chỉ MAC.

## 2. Triết lý phát triển ("Vibe-Code Kỷ Luật Thép")
- **Giao diện đồng bộ hệ sinh thái `CIC ERP` (`erp.cic.com.vn`)**: Bảng màu Cam-Slate, **duy nhất 01 font `Roboto` (`font-sans tabular-nums`)**, icon `lucide-react` đơn sắc nét mảnh, bảng `.cic-grid-*`, ngăn trượt 360° Slide-over Panel, `<InfoTooltip />` và biểu đồ `Recharts`. *(Riêng văn bản in ấn A4 tuân thủ tuyệt đối Phụ lục I – Nghị định 30/2020/NĐ-CP với font `Times New Roman` đen tuyền).*
- **Kiến trúc 3 lớp tách bạch (`UI → service → repository`)**: Xây dựng và kiểm thử nhanh bằng dữ liệu mẫu (`DATA_SOURCE=mock`), chuyển sang PostgreSQL thật (`DATA_SOURCE=db`, cô lập 100% trong schema `cic_license`) mà không cần sửa giao diện.
- **Tự động chặn lỗi bằng CI Gate (`npm run ci:gate`)**: Mọi quy tắc về giới hạn dòng code (`<= 500 dòng`), cấm import tắt, cấm màu hex cứng, cấm `window.confirm` và bắt buộc xác thực ở mọi API Route đều được kiểm tra tự động bằng Unit Test.

## 3. Các lệnh làm việc hàng ngày
```bash
npm install          # Cài đặt thư viện
npm run dev          # Chạy môi trường phát triển (http://localhost:3000)
npm run typecheck    # Kiểm tra kiểu TypeScript (0 lỗi)
npm run lint         # Kiểm tra ESLint (--max-warnings=0)
npm test             # Chạy toàn bộ Unit Tests & Architecture Guardrail Tests
npm run ci:gate      # Chạy trọn bộ cổng kiểm định bảo mật + code trước khi commit
```

## 4. Bản đồ Tài liệu Kỹ thuật (`docs/`)
| Thứ tự | Tài liệu | Nội dung cốt lõi |
| :---: | :--- | :--- |
| **01** | `docs/01-sitemap-va-phan-he.md` | Sơ đồ màn hình `/admin` (6 nhóm), `/portal` (5 menu), `/verify` & `/checkin`, ma trận RBAC. |
| **02** | `docs/02-data-model.md` | Sơ đồ ERD & đặc tả chi tiết 14 nhóm bảng trong schema `cic_license` (kèm `ERP-Ready`). |
| **03** | `docs/03-kien-truc-he-thong.md` | Kiến trúc 3 lớp, 2 phiên đăng nhập độc lập, Import 2 bước & Background Workers. |
| **04** | `docs/04-ui-design-system.md` | Bộ Design Tokens, Font, Bảng `.cic-grid-*`, Slide-over Form & Recharts. |
| **05** | `docs/05-bao-mat-va-kiem-soat-loi.md` | Các chốt chặn chống lọt Auth, khóa trường Key gốc, bảo mật QR & Self-Checkin 1 lần. |
| **06** | `docs/06-tich-hop-erp-va-hang.md` | Đặc tả cổng chờ 01 API đọc Hợp đồng từ `CIC ERP` & cơ chế tính hạn 3 chế độ (không phụ thuộc API hãng, OpenAPI tùy chọn tắt mặc định). |
| **07** | `docs/07-task-board.md` | Lộ trình triển khai theo từng Phase & danh sách Task chi tiết (đã gắn đủ 8 tiện ích). |
| **08** | `docs/08-nhat-ky-update-production.md` | Quy tắc an toàn Database dùng chung & nhật ký cập nhật Production. |
| **09** | `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md` | **Đặc tả sâu biểu mẫu hành chính Nhà nước (`Nghị định 30/2020/NĐ-CP`) & logic 8 tiện ích "chống lười".** |
| **10** | `docs/10-dac-ta-nghiep-vu-tung-man-hinh.md` & `docs/phases/*` | **BA Master Hub (`BD-01..BD-14`, Sổ Hạng mục Đã Bỏ) và thư mục đặc tả nghiệp vụ tách riêng từng Phase (`phase-2` → `phase-5`).** |
