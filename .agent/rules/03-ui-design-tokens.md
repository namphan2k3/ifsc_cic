# Rule 03 – Quy Chuẩn Code & Hệ Thống Design Tokens `CIC ERP`

## 1. Quy tắc đặt tên & Tổ chức File
- **Tên file & thư mục**: `kebab-case` (`license-key-drawer.tsx`, `customer-columns.tsx`).
- **Component**: `PascalCase`. **Biến & Hàm**: `camelCase`. **Hằng số cấu hình**: `UPPER_SNAKE_CASE`.
- **Giới hạn kích thước file**: Mọi file `.ts` / `.tsx` trong `src/**` **bắt buộc `<= 500 dòng`** (khuyến nghị `< 300 dòng`). Khi vượt ngưỡng, tách ngay thành các module con (`*-columns.tsx`, `*-drawer.tsx`, `*-toolbar.tsx`, `*-helpers.ts`). Cấm gộp nhiều lệnh trên 1 dòng để lách luật.
- Mặc định viết **Server Component**; chỉ đặt `"use client"` ở các lá tương tác (bộ lọc bảng, Slide-over Form, biểu đồ `recharts`, Toast).

## 2. Hệ thống Màu sắc & Font chữ chuẩn `CIC ERP` (`docs/04-ui-design-system.md`)
- **Nền sáng chuẩn**: Trang dùng `bg-slate-50`, thẻ dùng `bg-white border border-slate-200 rounded-xl`.
- **Màu Cam thương hiệu**: Chỉ dùng token `brand-50..700` (`bg-brand-600 hover:bg-brand-700`, `bg-brand-50 text-brand-700`, `ring-brand-500`). **Cấm gõ cứng mã Hex** (`#f97316`, `#ea580c`, `#e95124`, `#fff7ed`) trong `.tsx`.
- **Cấm nút bấm nền đen**: Tuyệt đối không dùng `bg-black`, `bg-slate-900`, `bg-slate-950`, `bg-zinc-900` cho nút bấm. Phân cấp đúng 4 loại nút:
  1. *Primary CTA*: `bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-sm`
  2. *Accent Sub-action*: `bg-brand-50 text-brand-600 hover:bg-brand-100 border border-brand-200 font-bold`
  3. *Secondary / Cancel*: `bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold` (hoặc `bg-white border border-slate-200`)
  4. *Danger / Delete*: `bg-rose-600 hover:bg-rose-700 text-white font-bold`
- **Typography, Tối giản Badge/Icon & Quy tắc Tooltip Chống Ngợp Chữ**:
  - **Duy nhất 01 font `Roboto` (`font-sans`) đồng bộ 100% toàn hệ thống** kể cả tiêu đề, bảng và mọi chữ số / mã số (`tabular-nums`). **CẤM dùng `font-mono` (`Fira Code`), `Inter` hoặc `Outfit`**.
  - Dùng Logo CIC chính thức (`/images/cic-logo.png`). Không dùng dòng Eyebrow cam IN HOA phía trên tiêu đề; hạn chế lạm dụng badge màu trong bảng/tab.
  - **Quy chuẩn dùng Icon (`lucide-react` đơn sắc)**: Cho phép và khuyến khích dùng icon nét mảnh (`14px–16px`, `strokeWidth={1.75}`) ở Sidebar, ô tìm kiếm, nút hành động, liên kết Download Hub và thao tác bảng để dễ quét thị giác (không làm giao diện toàn chữ). Chỉ dùng màu đơn sắc (`slate-400/500`, `brand-600` khi active, `rose-600` khi xóa/khóa); **CẤM** emoji sặc sỡ hoặc hộp icon màu cầu vồng kiểu template AI.
  - **Cấm bày "1 đống chữ" giải thích trên màn hình**: Tuyệt đối không viết các dòng chú thích dài dưới tiêu đề hoặc dưới từng ô `<input>`. Khi cần giải thích quy tắc nghiệp vụ / quyền hạn, **bắt buộc gom vào icon `ⓘ` (`<InfoTooltip />`)** ngay cạnh nhãn trường.

## 3. Quy chuẩn Bảng `.cic-grid-*`, Slide-Over 360° & Ô Nhập Liệu
- **Bảng dữ liệu**: Dùng hệ class `.cic-grid-table`, xếp tầng thông tin (*Stacked Metadata*) để không phát sinh cuộn ngang trên màn hình Laptop `>= 1280px`; cột thao tác gọn `<= 130px`.
- **Form & Chi tiết bản ghi**: Ưu tiên mở trong `<SlideOverPanel />` trượt từ mép phải (kèm thẻ tóm tắt chỉ số trên đầu và thanh tab gạch chân cam), nhãn trường `text-[11px] font-bold uppercase tracking-wider text-slate-400`, ô input nền dịu `bg-slate-200/50 focus:bg-white focus:ring-2 focus:ring-brand-500`.
- **Hộp thoại xác nhận & Thông báo**: Cấm tuyệt đối `window.confirm()`, `window.alert()`, `window.prompt()`. Toast thông báo bắt buộc tự đóng (`auto-dismiss ~3.2s`), không ép người dùng bấm tắt.

## 4. Quy chuẩn Responsive Bắt Buộc (Desktop · Tablet · Mobile)
- **Làm Responsive ngay từ đầu — không để nợ về sau**: Mọi trang và component phải hiển thị gọn gàng, không tràn ngang toàn trang (`overflow-x-hidden`) trên **Desktop (`>= 1280px`)**, **Tablet / Laptop nhỏ (`768px–1279px`)** và **Mobile (`< 768px`, đặc biệt các màn khách hàng dùng trên điện thoại như `/portal/*`, `/verify/[code]`, `/checkin/[token]`)**.
- **Cấm kích thước cứng gây tràn**: Không đặt `w-[480px]`, `min-w-[800px]` cố định mà không đi kèm `w-full max-w-[...]`. Mọi lưới KPI/Form dùng mobile-first (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`, `grid-cols-1 md:grid-cols-2`).
- **Sidebar, Header & Toolbar**: Trên `< lg` (`< 1024px`), Sidebar đóng thành Drawer mở qua nút menu; thanh tìm kiếm/lọc và cụm nút hành động tự `flex-wrap gap-2` để không bị đè chữ hay tràn khỏi khung.
- **Bảng, Tab & Ngăn trượt**:
  - Bảng luôn bọc trong `overflow-x-auto` (hoặc chuyển card view trên mobile) và ẩn cột thứ yếu bằng `hidden md:table-cell` / `hidden lg:table-cell` khi cần.
  - Thanh Tab ngang dùng `overflow-x-auto whitespace-nowrap`.
  - `<SlideOverPanel />` tự co về `w-full` trên màn hình `< 640px` (ẩn thanh kéo viền trái), nút bấm tối thiểu cao `36px–40px` dễ chạm.
