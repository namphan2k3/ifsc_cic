# Rule 01 – Tổng Quan Dự Án, Triết Lý Tách Màn Hình & Chuẩn `ERP-Ready`

## 1. Hệ thống giải quyết bài toán gì?
Hệ thống **Quản lý Bản quyền Phần mềm CIC (CIC License Management System)** gồm **02 phân khu Web** hoạt động trên cùng 01 Cơ sở dữ liệu (cô lập trong schema `cic_license`):
1. **Web Quản trị Nội bộ (`/admin`)**: Chia 6 nhóm – **14 màn hình chuyên biệt** (không nhồi nhét nhiều chức năng vào 1 trang): Tổng quan, Danh sách Key Khách hàng, Kho dữ liệu Keys, Hợp đồng / Đợt cấp Key, Yêu cầu Hỗ trợ, Danh sách Khách hàng, Tài khoản Cổng Khách hàng, Sản phẩm Phần mềm, Danh mục Thuộc tính, Mẫu Email, Cấu hình Lịch nhắc hạn, Lịch sử Email, Tài khoản Nội bộ, Kết nối & Nhật ký Audit.
2. **Cổng IT Khách hàng (`/portal` – `qlkh.cic.com.vn`)**: Chia **5 màn hình rõ ràng**: Tổng quan Bản quyền, Bản quyền do CIC cung cấp (khóa sửa trường gốc, cho gán Máy/MAC/Phòng ban), Phần mềm Tự quản lý (mua ngoài CIC), Yêu cầu Hỗ trợ Kỹ thuật, và Hồ sơ Tài khoản.

## 2. Nguyên tắc "Độc Lập Hôm Nay – Sẵn Sàng Nối CRM/ERP Ngày Mai (`ERP-Ready`)"
- **Giai đoạn hiện tại**: Xây dựng hệ thống **hoạt động độc lập 100%** (nhân viên chủ động khai báo/import Sản phẩm, Khách hàng, Hợp đồng, Kho Keys và Danh sách Key Khách hàng). Tuyệt đối không có màn hình hay luồng nào bị phụ thuộc cứng vào CRM/ERP.
- **Luôn sẵn sàng kết nối CRM/ERP về sau mà không phải sửa lại DB/UI**:
  1. Chuẩn hóa `tax_code` (Mã số DN cắt khoảng trắng, viết hoa) trên `customers` và `contract_code` trên `contracts` làm khóa nghiệp vụ tự nhiên.
  2. Mọi bảng liên đới đều có sẵn cột `data_origin` (`'manual' | 'excel_import' | 'erp_sync'`), `erp_*_id` (`NULL`) và `erp_synced_at`.
  3. Tuân thủ quy tắc **Non-Destructive Merge**: Khi bật đồng bộ ERP trong tương lai, chỉ bổ sung/cập nhật thông tin hồ sơ chung, không bao giờ ghi đè mật khẩu tài khoản Portal hay danh sách Key đã cấp.
- Ngôn ngữ giao diện & tài liệu: **Tiếng Việt**. Tên biến, hàm, file, bảng CSDL và Git commit: **Tiếng Anh**.

## 3. Tech Stack đã chốt
| Tầng | Công nghệ |
| :--- | :--- |
| **Framework** | Next.js 14 (App Router) + React 18 + TypeScript (`strict: true`) |
| **Giao diện & Icons** | Tailwind CSS + Hệ Design Tokens `CIC ERP` + `lucide-react` |
| **Bảng & Biểu đồ** | `@tanstack/react-table` (kết hợp chuẩn `.cic-grid-*`) + `recharts` |
| **Validation** | `zod` (Nguồn sự thật duy nhất cho Schema & Runtime Validation) |
| **Database** | PostgreSQL `>= 15` / Supabase (Cô lập 100% trong schema `cic_license`) |
| **Kiểm thử & CI** | `vitest` (Unit + Architecture Guardrails) + ESLint (`--max-warnings=0`) |
