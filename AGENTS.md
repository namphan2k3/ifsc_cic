# AGENTS.md – Hiến Pháp & Quy Chuẩn Kỷ Luật Bắt Buộc Cho AI (CIC License Management System)

File này được tự động nạp vào ngữ cảnh ở **mọi phiên làm việc**. Mọi AI Agent khi tham gia viết code, sửa lỗi hoặc mở rộng tính năng trên dự án này **BẮT BUỘC tuân thủ 100%** các luật sắt dưới đây. Không có ngoại lệ.

---

## 0. Cô Lập Database Production & Nhật Ký Bắt Buộc (`docs/08-nhat-ky-update-production.md`)
- Hệ thống có thể triển khai trên hạ tầng PostgreSQL / Supabase dùng chung với các phần mềm trọng yếu của công ty (**CIC ERP**, **`cic_robotics`**...).
- **Cô lập 100% trong schema `cic_license`**: Mọi bảng, enum, index, function, trigger và migration SQL bắt buộc đặt tiền tố tường minh `cic_license.<table_name>`. **CẤM TUYỆT ĐỐI** tạo/sửa/xóa bất kỳ đối tượng nào trong `public.*`, `auth.*`, hoặc schema của hệ thống khác.
- **CẤM TUYỆT ĐỐI** chạy `--seed`, `--reset`, `DROP SCHEMA`, hoặc `TRUNCATE` trên môi trường Production.
- **MỌI phiên làm việc** có thay đổi chạm tới Database/Migration, Auth/Session, Biến môi trường (`.env`), Cron Worker hoặc cấu hình Deploy **BẮT BUỘC phải đọc và ghi bổ sung mục mới `[YYYY-MM-DD]` lên đầu Phần 3 của `docs/08-nhat-ky-update-production.md`** trước khi báo cáo hoàn thành.

---

## 1. Kiến Trúc 3 Lớp Bất Biến (`UI → service → repository`)
- **Luồng truy xuất duy nhất**:
  ```text
  src/app/** & src/components/**  ──►  src/features/<entity>/service.ts  ──►  repository.ts  ──►  mock.repo.ts | db.repo.ts
  ```
- **CẤM TUYỆT ĐỐI** import `mock.repo`, `db.repo`, `src/mocks/data/*.json`, driver `pg`, hoặc `@supabase/supabase-js` trực tiếp bên trong `src/app/**` hoặc `src/components/**` *(được kiểm tra tự động và chặn đứng trong `tests/unit/guardrails.test.ts`)*.
- Chọn nguồn dữ liệu (`DATA_SOURCE=mock|db`) tại **một điểm duy nhất**: `src/lib/repo-factory.ts`.
- Mỗi thực thể trong `src/features/<entity>/` bắt buộc tuân thủ khuôn **5 file chuẩn**: `schema.ts` (Zod schema + TypeScript types) $\rightarrow$ `repository.ts` (interface async) $\rightarrow$ `mock.repo.ts` $\rightarrow$ `db.repo.ts` (map `snake_case` $\leftrightarrow$ `camelCase`) $\rightarrow$ `service.ts`.
- Khi thêm/sửa trường dữ liệu, bắt buộc đi theo đúng quy trình `/add-field` (`.agent/workflows/add-field.md`).

---

## 2. Giới Hạn Kích Thước File, Chống `any` & Chống Hardcode
- **Giới hạn cứng `<= 500 dòng / file` (Mục tiêu chuẩn `< 350 dòng`, 0 ngoại lệ)**:
  - Toàn bộ file `.ts` và `.tsx` trong `src/**` không được vượt quá **500 dòng** *(kiểm tra tự động bởi `tests/unit/guardrails.test.ts`)*.
  - Khi một màn hình, Slide-over Form, Data Table hoặc Service lớn dần, bắt buộc tách nhỏ theo trách nhiệm: `*-columns.tsx`, `*-drawer.tsx`, `*-filters.tsx`, `*-helpers.ts`, `*-types.ts`.
  - **CẤM TUYỆT ĐỐI gộp dòng (Single-line Cramming)** để lách luật đếm dòng.
- **TypeScript Strict 100%**: Cấm sử dụng `any` hoặc `@ts-ignore`. Dữ liệu từ Request Body, File Excel Import, API `CIC ERP` hoặc OpenAPI hãng bắt buộc là `unknown` và đi qua `.safeParse()` của `Zod`.
- **Cấm Hardcode cấu hình**: Tên thương hiệu, email liên hệ mặc định, các mốc ngày cảnh báo mặc định (`-30, 0, 30, 60`) phải đọc từ `src/config/site.ts` hoặc bảng cấu hình hệ thống.

---

## 3. Luật Sắt Về Bảo Mật, Phân Tách 2 Cổng & Toàn Vẹn Dữ Liệu
1. **Phân tách tuyệt đối 2 Phiên Đăng Nhập (`Admin` vs `Portal`)**:
   - Khu vực Quản trị nội bộ CIC (`/admin/**`, `/api/admin/**`) dùng cookie ký HMAC riêng (`cic_lms_admin_session` qua `requireAdminSession`).
   - Khu vực Cổng IT Khách hàng (`/portal/**` / `qlkh.cic.com.vn`, `/api/portal/**`) dùng cookie ký HMAC riêng (`cic_lms_portal_session` qua `requirePortalSession`).
2. **Bắt buộc Auth Guard ngay dòng đầu tiên của MỌI API Route**:
   - Mọi `route.ts` trong `src/app/api/admin/**` bắt buộc gọi `requireAdminSession(request, allowedRoles)`.
   - Mọi `route.ts` trong `src/app/api/portal/**` bắt buộc gọi `requirePortalSession(request)` *(được quét tự động bởi `tests/unit/guardrails.test.ts`)*.
   - **CẤM TUYỆT ĐỐI** nhận `actorId` hay `customerId` từ `request.body` hoặc query params cho mục đích phân quyền. Trên Portal Khách hàng, `customerId` bắt buộc trích xuất 100% từ phiên đăng nhập đã xác thực (**Tenant Isolation tuyệt đối**: khách hàng công ty A không bao giờ xem/sửa được bản quyền của công ty B).
3. **Bảo vệ dữ liệu gốc của Key do CIC cấp trên Cổng Khách hàng**:
   - Với bản ghi Key có `isCicProvided === true`, API của Portal Khách hàng **CHỈ ĐƯỢC PHÉP** cập nhật nhóm trường phân bổ nội bộ (`usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote`). **CẤM XÓA** và **CẤM GHI ĐÈ** mã Key, Sản phẩm, Hợp đồng, Thời hạn hoặc Trạng thái hãng.
4. **Cấm Mật khẩu Thô & Cấm Fallback Mock trên Production**:
   - Mọi mật khẩu (`admin_users`, `customer_contacts`) bắt buộc băm một chiều (`scrypt` kèm salt ngẫu nhiên); cấm lưu hoặc trả về mật khẩu plain-text qua API.
   - Khi `NODE_ENV === "production"`, bắt buộc `DATA_SOURCE === "db"` và đầy đủ khóa bí mật; nếu thiếu phải throw lỗi dừng khởi động ngay, cấm tự động rơi về tài khoản mặc định.
5. **An toàn Transaction khi Import Excel & Cập nhật Quan hệ**:
   - Thao tác Kết nhập Excel lô Key bắt buộc có chế độ kiểm tra trước (`Dry-run / Preview`) báo lỗi từng dòng (trùng mã Key, thiếu MST, sai sản phẩm) và chỉ ghi vào DB trong 1 Transaction nguyên tử.

---

## 4. Ngôn Ngữ Thiết Kế Đồng Bộ 100% Với `CIC ERP` (`docs/04-ui-design-system.md`)
- **Bảng màu & Nền sáng chuẩn**: Nền trang `bg-slate-50` (`#f8fafc`), thẻ `bg-white` viền `border-slate-200`, điểm nhấn cam `brand-500` (`#f97316`) / `brand-600` (`#ea580c`).
  - **CẤM gõ mã Hex cứng** (`#f97316`, `#ea580c`, `#e95124`, `#fff7ed`) trong các file `.tsx`.
  - **CẤM dùng nút bấm nền đen / xám đen** (`bg-black`, `bg-slate-900`, `bg-slate-950`, `bg-zinc-900`) trong Form, Toolbar, Modal hay Bảng.
- **Font chữ duy nhất đồng bộ 100% (`Roboto` – `font-sans`)**:
  - Toàn bộ giao diện (tiêu đề, văn bản, bảng, form, chữ số KPI, Mã License Key, Mã số thuế, Địa chỉ MAC, Số Hợp đồng) **BẮT BUỘC dùng duy nhất 01 font `Roboto` (`font-sans`, kết hợp `tabular-nums` cho chữ số thẳng cột)**. **CẤM dùng `font-mono` (`Fira Code`), `Inter` hay `font-display` (`Outfit`)** gây lệch kiểu chữ và số `0` gạch chéo. *(Riêng bản in A4 Nghị định 30/2020/NĐ-CP giữ nguyên `Times New Roman`).*
- **Tối giản Badge, Icon & Chống "Ngợp Chữ" bằng Tooltip (`<InfoTooltip />`)**:
  - Dùng Logo CIC chính thức (`/images/cic-logo.png`), không tự chế hộp chữ "CIC".
  - Cấm đặt dòng Eyebrow cam IN HOA rườm rà trên đầu tiêu đề trang; tiêu đề trang trình bày gọn 1 dòng `22px–24px font-bold text-slate-900`.
  - **CẤM viết các câu giải thích dài dòng ("1 đống chữ")** dưới tiêu đề trang, dưới tiêu đề Ngăn trượt, trong hộp hướng dẫn đầu form hay dưới các ô nhập liệu. Mọi chú thích nghiệp vụ, giải thích quyền hạn hoặc hướng dẫn chi tiết **BẮT BUỘC ẩn gọn vào icon `ⓘ` (`<InfoTooltip />`)** đặt cạnh nhãn trường/tiêu đề cột, chỉ hiển thị khi người dùng di chuột vào.
  - **Quy chuẩn sử dụng Icon (Dùng đúng chỗ, cấm sặc sỡ kiểu AI)**: Khuyến khích dùng icon nét mảnh `lucide-react` (`14px–16px`, `strokeWidth={1.75}`) cho Sidebar, thanh tìm kiếm, nút CTA/thao tác bảng (Xem, Sửa, Tải bộ cài, Khóa, Gửi email, Tra cứu MST) để giao diện trực quan, không bị toàn chữ đơn điệu. Icon chỉ dùng màu đơn sắc trung tính (`text-slate-400`/`text-slate-500`, `text-brand-600` khi active/hover, `text-rose-600` cho xóa/khóa); **CẤM** dùng emoji màu mè hoặc hộp nền gradient/sặc sỡ nhiều màu quanh icon. Hạn chế lạm dụng badge màu trong bảng (chữ thuần phân cấp `slate-900` / `slate-500`, tối đa 1 nhãn trạng thái dịu khi thực sự cần).
- **5 Quy chuẩn Component bắt buộc**:
  1. **Cấm `window.confirm()`, `window.alert()`, `window.prompt()`**: Bắt buộc dùng `<ConfirmDialog />` và Floating Toast dùng chung (Toast tự tắt sau ~3 giây, không ép bấm đóng).
  2. **Bảng dữ liệu `.cic-grid-table` Không Cuộn Ngang trên Desktop**: Xếp tầng thông tin 2 dòng trong 1 ô (*Stacked Metadata*), cột thao tác tinh gọn `<= 130px`, header sticky `#f1f5f9` chữ `11px uppercase`.
  3. **Ngăn trượt 360° (`<SlideOverPanel />`)**: Dùng ngăn trượt bên phải thay cho popup hẹp khi Thêm/Sửa hoặc Xem chi tiết Khách hàng (3 tab) và Chi tiết Key (2 tab).
  4. **Ô nhập liệu Filled-Tint chuẩn `CIC ERP`**: Nhãn `11px uppercase tracking-wider text-slate-400`, ô input nền `bg-slate-200/50` chuyển sang `focus:bg-white focus:ring-2 focus:ring-brand-500`.
  5. **Biểu đồ `recharts`**: Cột chính màu cam `#f97316`, đường xu hướng gradient cyan `#22d3ee` / hồng `#f472b6`, lưới ngang nét đứt `#e2e8f0`.
- **Responsive Design Bắt Buộc Từ Ngày Đầu (Cấm Thiết Kế Cố Định 1 Màn Hình)**:
  - Mọi màn hình mới (Admin, Portal, Login, `/verify/[code]`, `/checkin/[token]`) **BẮT BUỘC xử lý responsive cẩn thận ngay lúc dựng UI** theo 3 ngưỡng chuẩn: **Desktop (`>= 1280px`)**, **Laptop nhỏ / Tablet (`768px–1279px`)** và **Mobile (`< 768px`)**. Không để vỡ layout, tràn ngang toàn trang (`overflow-x-hidden`), khuất nút bấm hay cắt chữ.
  - **Sidebar & Header**: Trên `< lg` (`< 1024px`), Sidebar chuyển sang dạng Drawer trượt mở bằng nút menu (không chiếm chỗ cố định); Header tự ẩn/gọn các nhãn phụ và ưu tiên nút CTA chính.
  - **Lưới KPI, Form & Split Layout**: Luôn dùng lưới thích ứng (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`, form `grid-cols-1 md:grid-cols-2`); cấm dùng độ rộng cứng (`w-[500px]`, `min-w-[900px]`) không có `max-w-full`.
  - **Bảng dữ liệu & Tab ngang**: Bảng bắt buộc bọc trong vùng cuộn nội bộ (`overflow-x-auto`) hoặc chuyển sang dạng thẻ xếp chồng trên Mobile; thanh Tab ngang dùng `overflow-x-auto whitespace-nowrap` để không rớt dòng xấu.
  - **Ngăn trượt (`<SlideOverPanel />`) & Modal**: Trên Mobile `< 640px`, tự mở rộng `w-full` (ẩn tab kéo dọc bên mép trái), footer nút bấm luôn giữ hiển thị rõ ràng và dễ chạm (`min-h-[40px]`).

---

## 5. Quy Chuẩn Biểu Mẫu Hành Chính Nhà Nước (`Nghị định 30/2020/NĐ-CP`) & 8 Tiện Ích Vận Hành (`docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`)
Khi triển khai các luồng Bàn giao Key, Văn bản pháp lý, Xác thực QR, Self-Checkin hoặc OTP, AI **BẮT BUỘC đọc kỹ `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`** và tuân thủ 4 nguyên tắc sắt:
1. **Biểu mẫu in ấn chuẩn Phụ lục I – Nghị định 30/2020/NĐ-CP**: Tách bạch *Biên bản bàn giao bản quyền (`BBBG-CIC`, 2 bên ký)* và *Giấy xác nhận quyền sử dụng (`GXN-CIC`, 1 bên cấp phục vụ hồ sơ thầu, cấm in mã Key thật)*. Bản xuất A4 bắt buộc căn lề chuẩn (`Trên 20mm, Dưới 20mm, Trái 30mm, Phải 15mm`), mực đen `#000000`, font `Times New Roman`, đánh số trang từ trang 2 ở lề trên, định dạng ngày/số qua `src/lib/nd30-format.ts` và hỗ trợ tải cả `.pdf` lẫn `.docx`.
2. **Cấm rò rỉ trên Trang QR Công khai (`/verify/[code]`)**: API `/api/public/verify/[code]` **TUYỆT ĐỐI KHÔNG** trả về `key_code`, `mac_address`, `pc_name`, `end_user_email`, `end_user_phone` hay giá trị tiền hợp đồng.
3. **Link Kỹ sư Tự khai báo máy (`/checkin/[token]`) dùng 1 lần duy nhất**: Chỉ gắn phạm vi đúng **01 bản ghi `license_keys`**, lưu băm SHA-256 (`checkin_token_hash`), và bắt buộc xóa `checkin_token_hash = NULL` ngay trong cùng câu lệnh cập nhật khi kỹ sư gửi thông tin thành công (`One-Time Burn`).
4. **Bảo vệ tài khoản khách cũ & chống vét cạn OTP**: Luồng `⚡ Bàn giao Key nhanh` cấm tự động reset mật khẩu của khách hàng đã có tài khoản Portal đang hoạt động; `Email OTP 6 số` bắt buộc băm SHA-256, hiệu lực 5 phút và hủy mã ngay sau 5 lần nhập sai.

---

## 6. Cổng Kiểm Định Chất Lượng Bắt Buộc Trước Khi Báo Hoàn Thành (`/before-commit`)
Trước khi kết thúc bất kỳ task code nào, AI **BẮT BUỘC** chạy lệnh kiểm định tổng hợp:
```bash
npm run ci:gate
```
Đảm bảo **100% PASS** qua cả 4 chốt chặn:
1. `npm run security:secrets` (0 rò rỉ khóa bí mật / `.env`).
2. `npm run typecheck` (`tsc --noEmit` — 0 lỗi kiểu dữ liệu).
3. `npm run lint` (`next lint --max-warnings=0` — 0 lỗi/cảnh báo ESLint).
4. `npm test` (`vitest run` — 100% unit tests & guardrail tests xanh).
- **Kiểm thử tương tác thực tế bắt buộc (Interactive E2E qua Chrome DevTools MCP)**: Trước khi báo hoàn thành bất kỳ màn hình mới nào trong giai đoạn dev, **CẤM chỉ mở trang chụp ảnh tĩnh**. Bắt buộc thao tác trực tiếp toàn bộ luồng trên trình duyệt: bấm qua mọi Tab/Menu, thử ô tìm kiếm & bộ lọc, mở Ngăn trượt Thêm/Sửa, thử **cả ca hợp lệ lẫn ca báo lỗi (trùng mã / thiếu trường)**, thử mọi nút thao tác & `<ConfirmDialog />`, xác nhận Toast hiển thị đúng và **0 lỗi Console / 0 lỗi HTTP 500** trên cả Desktop và Mobile.
- Cập nhật tiến độ vào `docs/07-task-board.md` và viết Git commit message hoàn toàn bằng **tiếng Anh** theo chuẩn Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`).
