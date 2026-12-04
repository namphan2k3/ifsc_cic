# CIC ERP DESIGN SYSTEM & UI BLUEPRINT (THAM CHIẾU CHUẨN CHO HỆ THỐNG QUẢN LÝ KEY MỚI)

Tài liệu này trích xuất chính xác 100% hệ thống **Design Tokens, Typography, Thư viện Biểu đồ, Bảng dữ liệu `.cic-grid-*` và Khung biểu mẫu 360° Slide-over Drawer** từ `https://erp.cic.com.vn/`, kết hợp cùng **kỷ luật kiến trúc Vibe-Code của `robot-web`** để làm chuẩn thiết kế đồng bộ cho hệ thống Quản lý Key mới.

---

## 1. Hệ Sinh Thái Thư Viện Giao Diện Đang Dùng Trên `CIC ERP`

| Hạng mục | Công nghệ / Thư viện trên `erp.cic.com.vn` | Áp dụng cho Web Quản lý Key mới |
| :--- | :--- | :--- |
| **CSS & Theming** | **Tailwind CSS** + hệ biến CSS `:root` / `.dark` (ánh xạ cả dải `--c-orange-*` và `--c-indigo-*` về tông Cam thương hiệu CIC). | Kế thừa nguyên bộ biến CSS `:root` & cấu hình `tailwind.config.ts`, hỗ trợ sáng chuẩn `bg-slate-50` (và sẵn sàng `.dark` mode). |
| **Bộ Font chữ** | Duy nhất **`Roboto`** (`400, 500, 700` — chuyển từ `Inter` sang `Roboto` ngày `02/12/2026` theo yêu cầu Chủ sản phẩm) cho toàn bộ `body`, `h1..h3`, bảng và con số (`tabular-nums`). | **Đồng bộ 100% duy nhất 1 font `Roboto` (`font-sans`, `--font-roboto`) cho tất cả văn bản và chữ số** (kèm `tabular-nums` cho con số/mã số). **CẤM dùng `Fira Code` / `font-mono`, `Inter` hay `Outfit`.** *(Riêng bản in A4 Nghị định 30/2020/NĐ-CP vẫn giữ `Times New Roman`).* |
| **Hệ thống Icon & Badge** | **`lucide-react`** nét mảnh vừa đủ ở Sidebar; tối giản badge/icon trong vùng làm việc. | **Hạn chế tối đa badge màu và icon trang trí**: Không nhét icon vào các pill lọc/tab phụ, không đặt Eyebrow cam trên tiêu đề, bảng ưu tiên chữ thuần phân cấp `slate-900` / `slate-500`. |
| **Thư viện Biểu đồ** | **`recharts`** (`ResponsiveContainer`, `ComposedChart`, `Bar`, `Area` + `linearGradient`, Donut `PieChart`) | Dùng `recharts` cho Dashboard Quản trị (Biến động kích hoạt/hết hạn theo tháng, Tỷ trọng Key theo Hãng/Đơn vị) và Dashboard Cổng IT Khách hàng. |
| **Thông báo nổi** | Toast kiểu **`sonner`** (biến `--normal-bg`, `--success-bg`, `--warning-bg`, `--error-bg`) | Kết hợp quy chuẩn Floating Toast góc dưới phải (tự mờ dần, tạm dừng khi di chuột, cấm dùng `window.alert/confirm`). |

---

## 2. Hệ Thống Design Tokens Gốc (`:root` CSS Variables)

### 2.1. Bảng màu Chuẩn (Neutral Slate, Brand Orange & Semantic Status)

```css
:root {
  /* 1. Neutral Slate Scale (Nền trang, Thẻ, Viền, Chữ) */
  --c-slate-50: #f8fafc;   /* Nền tổng thể của body */
  --c-slate-100: #f1f5f9;  /* Nền header bảng sticky, ô tìm kiếm header, nút phụ */
  --c-slate-200: #e2e8f0;  /* Viền chuẩn của Card, Sidebar, Header, Bảng */
  --c-slate-300: #cbd5e1;  /* Viền Checkbox, Scrollbar thumb */
  --c-slate-400: #94a3b8;  /* Nhãn form uppercase 11px, Placeholder, Icon phụ */
  --c-slate-500: #64748b;  /* Chữ phụ, chú thích trục biểu đồ */
  --c-slate-600: #475569;  /* Chữ menu Sidebar mặc định, nội dung địa chỉ */
  --c-slate-700: #334155;  /* Mã số DN, văn bản nhấn vừa */
  --c-slate-800: #1e293b;  /* Chữ trong ô Input */
  --c-slate-900: #0f172a;  /* Chữ tiêu đề chính, con số KPI */

  /* 2. Brand Primary Orange Scale (Màu Cam chủ đạo CIC ERP) */
  --color-primary-50:  #fff7ed; /* Nền menu active, nền tab active, nền card vai trò chọn */
  --color-primary-100: #ffedd5; /* Viền hộp icon KPI cam, ring highlight */
  --color-primary-200: #fed7aa; /* Viền khung header 360 */
  --color-primary-300: #fdba74; /* Hover viền nút lọc */
  --color-primary-400: #fb923c; /* Nhấn trên nền tối */
  --color-primary-500: #f97316; /* Cột biểu đồ chính, thanh progress, viền focus input */
  --color-primary-600: #ea580c; /* Nút Primary CTA (+ Tạo mới, Lưu), Tab gạch chân active */
  --color-primary-700: #c2410c; /* Nút Primary CTA khi Hover, chữ menu active */

  /* 3. Semantic Status Tokens (Trạng thái Key & Cảnh báo) */
  --color-success-50: #ecfdf5; --color-success-100: #d1fae5; --color-success-500: #10b981; --color-success-600: #059669; /* Đã kích hoạt (Activated) */
  --color-warning-50: #fffbeb; --color-warning-100: #fef3c7; --color-warning-500: #f59e0b; --color-warning-600: #d97706; /* Sắp hết hạn (< 30 ngày) */
  --color-danger-50:  #fef2f2; --color-danger-100:  #fee2e2; --color-danger-500:  #ef4444; --color-danger-600:  #dc2626; /* Đã hết hạn (Expired) / Xóa */
  --color-info-50:    #eff6ff; --color-info-100:    #dbeafe; --color-info-500:    #3b82f6; --color-info-600:    #2563eb; /* Mới cấp / Chưa kích hoạt */
}
```

### 2.2. Bo góc, Đổ bóng, Chuyển động & Phân lớp Z-Index

```css
:root {
  /* Border Radius */
  --radius-sm: 6px;     /* Badge nhỏ trong bảng (KH, Đại lý) */
  --radius-md: 8px;     /* Input, Select, Nút bấm chuẩn (rounded-lg) */
  --radius-lg: 12px;    /* KPI Card, Chart Card, Ô tìm kiếm Header, Sub-nav tab (rounded-xl) */
  --radius-xl: 16px;    /* Hộp lớn / Popover */
  --radius-2xl: 20px;   /* Khung 360 Header trên mobile */
  --radius-full: 9999px;/* Thanh tiến độ, Avatar, Chip tròn */

  /* Box Shadows */
  --shadow-xs: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --shadow-sm: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --shadow-primary: 0 10px 25px -5px rgb(249 115 22 / 0.3); /* Bóng cam cho nút CTA chính */

  /* Motion & Physics (Industrial Precision - Không dùng thư viện JS nặng) */
  --transition-fast:   0.15s cubic-bezier(0.22, 1, 0.36, 1);
  --transition-normal: 0.20s cubic-bezier(0.22, 1, 0.36, 1);
  --transition-drawer: 0.26s cubic-bezier(0.32, 0.72, 0, 1); /* Trượt Slide-over Panel */

  /* Z-Index Hierarchy */
  --z-dropdown: 50; --z-sticky: 100; --z-overlay: 200; --z-modal: 300; --z-popover: 400; --z-tooltip: 500;
}
```

---

## 3. Chuẩn Thiết Kế 05 Nhóm Component Đặc Trưng Của `CIC ERP`

### 3.1. Khung App Shell, Thanh Cuộn Mảnh & Kéo Giãn Sidebar Dùng Chung (`ResizableSidebar`)
- **Quy chuẩn Thanh cuộn (`Scrollbar` đồng bộ toàn hệ thống trong `globals.css`)**:
  - Toàn cục (`::-webkit-scrollbar`): `width: 8px; height: 8px; border-radius: 9999px; background-thumb: #cbd5e1` (hover `#94a3b8`), `track: transparent`.
  - Vùng cuộn mảnh `.scrollbar-thin` (áp dụng cho Sidebar và bên trong Ngăn trượt Form): `width: 5px; height: 5px`, thumb mảnh dịu `rgba(148, 163, 184, 0.35)` (hover `0.65`).
  - Khi mở Ngăn trượt (`body.slide-panel-open`), tự động khóa cuộn nền (`overflow: hidden`) để không xuất hiện 2 thanh cuộn chồng nhau.
- **Hành vi Kéo giãn & Thu gọn Sidebar dùng chung (`<ResizableSidebar />` cho cả `/admin` và `/portal`)**:
  - Mặc định rộng `216px`, có **thanh nắm kéo dọc ở mép phải (`w-1.5 cursor-col-resize hover:bg-brand-500/50 active:bg-brand-500`)** cho phép kéo rộng/hẹp tự do (`180px – 320px`) và tự lưu vào `localStorage`.
  - Bấm nút thu gọn `<` trên đầu Sidebar sẽ thu nhanh về thanh Icon gọn (`64px`, hiện tooltip tên mục khi di chuột) hoặc bung lại độ rộng cũ.

---

### 3.2. Dashboard: Thẻ KPI Có Glow, Dải Thẻ Trạng Thái Pastel & Biểu Đồ `Recharts`

1. **Thẻ KPI (`KPI Card` – Hàng trên cùng):**
   - Khung thẻ: `bg-white p-4 lg:p-5 rounded-xl border border-slate-200 transition-all duration-300 hover:-translate-y-0.5` + hiệu ứng viền sáng nhẹ khi hover theo màu chỉ số (`.glow-orange`, `.glow-emerald`, `.glow-purple`, `.glow-amber`).
   - Cấu trúc bên trong:
     - Góc trên trái: Hộp Icon vuông `p-2.5 rounded-lg border bg-orange-50 text-orange-600 border-orange-100` (icon `19x19`).
     - Nhãn chỉ số: `text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1`.
     - Con số chính: `text-xl font-black tracking-tight text-slate-900 tabular-nums`.
     - Thanh tiến độ đáy thẻ: `w-full h-1.5 bg-slate-100 rounded-full overflow-hidden` chứa thanh con `h-full rounded-full bg-orange-500`.

2. **Dải Thẻ Trạng Thái Nền Pastel (Áp dụng cho *Trạng thái Vòng đời Key*):**
   - Chia lưới 5–6 ô nhỏ nằm ngang dưới hàng KPI, mỗi ô mang màu nền pastel dịu theo ngữ nghĩa:
     - *Chưa kích hoạt (`Initialized`):* Nền xanh ngọc/xanh dương nhạt (`bg-cyan-50/70 border-cyan-200/70 text-cyan-700`).
     - *Đang hoạt động (`Activated`):* Nền xanh lá nhạt (`bg-emerald-50/70 border-emerald-200/70 text-emerald-700`).
     - *Sắp hết hạn (`< 30 ngày`):* Nền vàng cam nhạt (`bg-amber-50/70 border-amber-200/70 text-amber-700`).
     - *Đã hết hạn (`Expired`):* Nền đỏ hồng nhạt (`bg-rose-50/70 border-rose-200/70 text-rose-700`).
     - *Key khách tự quản lý:* Nền xám/tím nhạt (`bg-slate-100/80 border-slate-200 text-slate-700`).

3. **Chuẩn cấu hình Biểu đồ `Recharts`:**
   - Khung bọc biểu đồ: `bg-white p-4 sm:p-5 lg:p-6 rounded-xl border border-slate-200`, tiêu đề `text-sm font-black uppercase tracking-wide text-slate-900` + dòng mô tả phụ `text-xs text-slate-500`.
   - **Biểu đồ Cột kết hợp Miền (`ComposedChart`, cao `320px`):**
     - Lưới ngang nét đứt: `<CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />`.
     - Trục X / Y: `tick={{ fill: "#64748b", fontSize: 11 }}`, ẩn đường kẻ trục thô.
     - Dữ liệu kỳ chính: Cột cam `<Bar fill="#f97316" radius={[6, 6, 0, 0]} />`.
     - Đường so sánh / xu hướng: `<Area stroke="#22d3ee" strokeWidth={3} fill="url(#colorCyan)" />` (gradient `#22d3ee` từ `opacity="0.28"` xuống `0`) và `#f472b6` (`strokeWidth={2.5}`).
   - **Biểu đồ Donut Tỷ trọng (`PieChart`, cao `218px`):**
     - Bảng 7 màu chuẩn theo thứ tự: `["#f97316", "#10b981", "#6366f1", "#8b5cf6", "#06b6d4", "#ec4899", "#f59e0b"]`.
     - Ở tâm vòng Donut đặt chữ `TỔNG SỐ` (`10px uppercase text-slate-400`) và tổng số lượng đậm; bên dưới liệt kê danh sách chú giải kèm tỷ lệ `%` (`tabular-nums`).

---

### 3.3. Thanh Sub-Nav, Bộ Lọc Pill & Bảng Dữ Liệu Mật Độ Cao (`.cic-grid-*`)

- **Thanh Tab Phân hệ con (Sub-Nav):**
  - Tab đang chọn: `px-3 py-1.5 rounded-xl text-xs font-semibold text-orange-600 bg-orange-50 shadow-xs ring-1 ring-orange-500/20` (kèm con số đếm trong ngoặc).
  - Tab thường: `px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100`.
- **Thanh Bộ lọc Nhanh (Filter Pills) & Tìm kiếm:**
  - Nút lọc chính đang chọn: `px-3 py-1.5 rounded-xl text-xs font-bold bg-orange-600 text-white shadow-sm`.
  - Nút lọc tiêu chí phụ: `px-3 py-1.5 rounded-lg text-xs font-bold border bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:text-orange-600`.
  - Ô tìm kiếm danh sách: `min-h-[38px] px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-sm placeholder-slate-400`.
  - Nút CTA chính góc phải (VD: `+ Cấp Key mới`): `flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-semibold text-sm shadow-sm shadow-orange-500/30`.
- **Bảng Dữ liệu `.cic-grid-table` (Kết hợp quy tắc Không Cuộn Ngang trên Desktop):**
  - Header bảng (`thead th`): Sticky, nền `#f1f5f9` (`slate-100`), viền đáy `#e2e8f0`, `padding: 11px 16px`, chữ **`11px` in hoa đậm (`font-semibold uppercase tracking-[0.04em] text-slate-600`)**, icon sắp xếp chỉ hiện khi hover hoặc đang active màu cam `#ea580c`.
  - Dòng & Ô dữ liệu (`tbody td`): `padding: 13px 16px`, `font-size: 13px`, `min-width: 0`, viền ngang mảnh `border-b border-slate-100`, hover dòng `hover:bg-slate-50/90`.
  - **Cột `Thao tác` tinh gọn `<= 130px` (Khóa tự động trong `tests/unit/guardrails.test.ts`):** Bảng dùng `table-layout: fixed; width: 100%` nên **CẤM** đặt nút chữ dài trong cột `Thao tác` gây tràn ngang; dùng tối đa 3–4 nút icon gọn (`26px–28px`) kèm `title`/`aria-label`. Trong các cột co giãn, dùng `truncate` trực tiếp thay vì đặt cứng `max-w-[190px]` gây khoảng trắng chết.
- **Phân trang chuẩn dùng chung (`usePagination` + `<CicPagination />`):**
  - Mọi bảng dữ liệu danh sách ở cả **Admin** và **Portal** (từ 10+ bản ghi thực tế) **BẮT BUỘC** dùng chung cặp hook `src/hooks/use-pagination.ts` + component `src/components/ui/cic-pagination.tsx` (hoặc `CicDataGrid` đã tích hợp sẵn):
    ```tsx
    const pagination = usePagination(filteredRows, { defaultPageSize: 20 });
    // Render `pagination.pageItems` cho cả Desktop Table và Mobile Cards
    <CicPagination {...pagination.controlsProps} itemLabel="hợp đồng" />
    ```
  - **Hành vi chuẩn bắt buộc:** Mặc định `20` dòng/trang, cho chọn nhanh `10 / 20 / 50 / 100` dòng/trang, hiển thị rõ `Hiển thị X–Y / Tổng`, tự động kẹp về trang hợp lệ khi lọc/xóa dữ liệu, rút gọn số trang bằng dấu `…` trên Desktop và `Trang X / Y` trên Mobile `< 640px`. Với bảng có checkbox chọn nhiều (*Kho Key*, *Portal Key CIC*), checkbox "Chọn tất cả" ở header chỉ tác động trên các dòng đủ điều kiện của trang đang xem.
- **Quy chuẩn Icon đơn sắc (`lucide-react`):** Được phép và khuyến khích dùng icon nét mảnh (`14px–16px`, `strokeWidth={1.75}`) tại Sidebar, ô tìm kiếm, nút CTA, nút thao tác bảng (*Sửa / Xem / Tải bộ cài / Gửi lại link / Khóa / Tra cứu MST*) để người dùng quét nhanh bằng mắt thay vì toàn chữ. Chỉ dùng tông đơn sắc trung tính (`text-slate-400`/`text-slate-500`, `text-brand-600` khi active/hover, `text-rose-600` khi hủy/khóa) — **cấm** emoji màu mè hoặc hộp icon nền gradient sặc sỡ kiểu AI.
- **Định dạng ô thông tin:**
  - Ô Tên thực thể (Khách hàng / Sản phẩm): Avatar chữ cái đầu vuông bo góc (`w-8 h-8 rounded bg-slate-100 border border-slate-200 text-xs font-bold text-slate-500`) + Tên đậm `12px font-semibold hover:text-orange-600` ở dòng trên + dòng phụ `text-[11px] text-slate-500` ở dòng dưới.
    - Ô Mã định danh (`Mã Key`, `MST`, `Mã MAC`, `Số HĐ`): Dùng cùng font `Roboto` (`font-sans text-xs font-medium text-slate-700 tabular-nums`), **không dùng `font-mono`**.

---

### 3.4. Ngăn Trượt 360° (`Slide-Over Panel`) & Chuẩn Thiết Kế Form Nhập Liệu

Thay vì dùng popup nhỏ chật chội, `CIC ERP` sử dụng **Ngăn trượt rộng từ bên phải (`Slide-over Drawer`)** cho cả màn hình **Thêm mới / Chỉnh sửa** lẫn **Xem chi tiết 360°** (rất hợp để xem Chi tiết Khách hàng 3 tab hoặc Chi tiết Key + Lịch sử check hãng):

1. **Khung Ngăn Trượt (`slide-panel-stacked`):**
   - Trượt từ mép phải với bóng đổ sâu `-10px 0 30px -8px rgba(0,0,0,0.16)`, khóa cuộn trang nền, có tab đánh dấu dọc màu cam bên sườn trái và nút đóng `✕` bo góc ở góc phải trên (`bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg`).
2. **Thanh Header Tóm tắt & Tab ngang bên trong Drawer:**
   - Thẻ tóm tắt dính trên đầu (`sticky top-0 bg-white`): Avatar gradient + Tiêu đề lớn + cụm chỉ số tóm tắt nhanh nằm trong hộp `bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70` (VD với Khách hàng: `Tổng Key: 20 • Đang dùng: 15 • Sắp hết hạn: 2`).
   - Dải Tab gạch chân: Tab đang mở dùng `px-4 py-3.5 text-sm font-bold border-b-2 border-orange-600 text-orange-600`.
3. **Bố cục Form, Ô Nhập Liệu Filled-Tint & Quy Tắc `<InfoTooltip />` Chống Ngợp Chữ:**
   - Khung nhóm trường (Section Card): `bg-white rounded-xl border border-slate-200 border-t-2 border-t-orange-400 p-5` kèm tiêu đề nhóm in hoa gọn.
   - **Quy tắc sắt Chống "1 Đống Chữ" (`Zero Wall-of-Text`)**:
     - **CẤM** đặt đoạn văn mô tả dài dưới tiêu đề trang, dưới tiêu đề Ngăn trượt, hoặc lặp lại dòng `hint` 1–2 câu dưới mỗi ô nhập liệu gây rối mắt.
     - Mọi hướng dẫn chi tiết (cách tính hạn, ý nghĩa vai trò RBAC, hiệu lực mã OTP, quy tắc chuẩn hóa MST...) **BẮT BUỘC đặt gọn trong `<InfoTooltip content="..." />` (icon `ⓘ` `13px text-slate-400 hover:text-brand-600`)** nằm ngay cạnh nhãn `<label>` hoặc tiêu đề cột bảng.
   - **Nhãn trường (`<label>`):** `inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5` (dấu `*` bắt buộc màu đỏ `text-rose-500`, kèm `ⓘ` nếu cần giải thích).
   - **Ô nhập liệu (`<input>`, `<select>`, `<textarea>`):**
     - Trạng thái bình thường có nền xám dịu, khi bấm vào (`focus`) chuyển sang nền trắng tinh kèm viền sáng cam:
       `w-full px-3.5 py-2.5 bg-slate-200/50 border border-slate-300/50 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition-colors`
     - Khi có lỗi validate: đổi viền sang `border-rose-300`.
   - **Thẻ chọn loại (Selectable Option Cards - thay cho radio/checkbox đơn điệu):**
     - Đang chọn: `flex items-center gap-2 px-3 py-2 rounded-lg border-2 border-orange-500 bg-orange-50 text-orange-700 text-xs font-semibold`.
     - Chưa chọn: `flex items-center gap-2 px-3 py-2 rounded-lg border-2 border-slate-200 text-slate-500 hover:border-slate-300 text-xs font-semibold`.
   - **Chip điền nhanh (`Chọn nhanh:`):** Các gợi ý nhỏ bên dưới ô nhập (VD chọn nhanh thời hạn *12 tháng | 24 tháng | Vĩnh viễn* hoặc phòng ban *Phòng Kỹ thuật | Phòng Thiết kế*): `px-1.5 py-0.5 text-[10px] font-semibold rounded border bg-white text-slate-600 border-slate-200 hover:bg-slate-100`.
4. **Thanh Nút Hành Động Cố Định Đáy Form (Sticky Footer):**
   - Căn phải gồm 2 nút chuẩn:
     - Nút Hủy: `px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg`.
     - Nút Lưu chính: `flex items-center gap-1.5 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-300 text-white rounded-lg font-bold text-xs shadow-sm`.

---

### 3.5. Quy Chuẩn Responsive Bắt Buộc (Desktop · Laptop · Tablet · Mobile)

Mọi màn hình mới bắt buộc được thiết kế và kiểm tra **Responsive ngay từ khi dựng UI** (không để làm xong Desktop mới quay lại vá lỗi vỡ giao diện). Đặc biệt các màn hình khách hàng và kỹ sư hay mở trực tiếp trên điện thoại (`/portal/*`, `/verify/[code]`, `/checkin/[token]`, `/admin/login`) phải thao tác mượt trên màn hình nhỏ `375px–430px`.

| Breakpoint | Kích thước | Hành vi Bố cục Bắt buộc |
| :--- | :--- | :--- |
| **Mobile** | `< 768px` (`default`, `sm:`) | • Sidebar ẩn mặc định, mở dạng overlay drawer qua nút menu.<br>• Mọi lưới thẻ KPI, Form, Split-screen tự xếp **1 cột (`grid-cols-1`)**.<br>• `<SlideOverPanel />` mở toàn chiều rộng (`w-full`), ẩn tay kéo đổi rộng mép trái.<br>• Bảng dữ liệu bọc `overflow-x-auto` (hoặc chuyển sang thẻ xếp chồng), giữ tối đa các cột chính.<br>• Thanh lọc / Toolbar dùng `flex-wrap gap-2`, nút bấm cao `>= 40px` dễ chạm. |
| **Tablet / Laptop nhỏ** | `768px – 1279px` (`md:`, `lg:`) | • Thẻ KPI chia **2 cột (`sm:grid-cols-2`)**, Form chia **2 cột (`md:grid-cols-2`)**.<br>• Trên `md` (`< 1024px`), Sidebar vẫn đóng gọn hoặc thu về icon rail `64px` để nhường không gian cho bảng dữ liệu.<br>• Ẩn cột phụ ít quan trọng bằng `hidden xl:table-cell` để tránh chật chữ. |
| **Desktop chuẩn** | `>= 1280px` (`xl:`, `2xl:`) | • Sidebar đầy đủ `208px` (kéo giãn được `184px–320px` + thu gọn `64px`).<br>• Bảng `.cic-grid-table` hiển thị trọn vẹn **không cuộn ngang** nhờ Stacked Metadata.<br>• Ngăn trượt `<SlideOverPanel />` trượt bên phải vùng làm việc, giữ nguyên Sidebar trái. |

**Checklist chống vỡ Responsive bắt buộc kiểm tra trên mọi PR/Màn hình mới:**
1. **Không tràn ngang toàn trang**: Không bao giờ xuất hiện thanh cuộn ngang trên `<body>` ở độ rộng `375px`, `768px`, `1280px` và `1440px`.
2. **Không khóa chiều rộng cứng thiếu giới hạn**: Luôn dùng `w-full max-w-[...]` thay vì `w-[520px]` trần; chữ dài (Email, Tên công ty, Mã Key) bắt buộc có `truncate` hoặc `break-words` kèm `min-w-0` bên trong flex/grid item.
3. **Thanh Tab & Bộ lọc Pill an toàn**: Luôn gắn `overflow-x-auto whitespace-nowrap` (kèm `.scrollbar-thin`) cho dải tab ngang để không bị vỡ thành 2–3 tầng xấu trên màn hình nhỏ.
4. **Kiểm chứng trực tiếp khi duyệt UI**: Khi chụp ảnh duyệt hoặc kiểm tra giao diện mới, kiểm tra ít nhất 2 kích thước (**Desktop `1440px`** và **Mobile `390px` / Tablet `768px`**) đối với các màn hình có bảng hoặc bố cục chia cột.

---

## 4. Sự Kết Hợp Giữa Giao Diện `CIC ERP` Và Kỷ Luật Vibe-Code Của `robot-web`

Khi bắt tay vào code dự án Quản lý Key mới, ta lấy **100% ngôn ngữ thị giác của `CIC ERP`** đặt trên **bộ khung kỹ thuật chặt chẽ của `robot-web`**:
1. **Kiến trúc thư mục & dữ liệu:** Giữ nguyên mô hình 3 lớp `UI → service → repository (mock | db)` và cô lập PostgreSQL schema riêng (`cic_license`).
2. **Kiểm soát chất lượng tự động (`vitest` + `ci:gate`):** Mọi file `.ts/.tsx <= 500 dòng`, cấm hardcode mã màu ngoài token, cấm `window.confirm/alert`, bắt buộc bọc hàm kiểm tra session ở mọi API Route `/api/**`.
3. **Đồng bộ trải nghiệm trên cả 2 cổng:**
   - **Web Quản trị CIC:** Mang đúng bố cục Sidebar `208px` + Bảng `.cic-grid-*` + Ngăn trượt 360° + Biểu đồ `Recharts` cam/cyan của `CIC ERP` để nhân viên nội bộ cảm giác như đang dùng chung một hệ thống liền mạch.
   - **Cổng Khách hàng `qlkh.cic.com.vn`:** Dùng chung bảng màu sáng cam-slate, thẻ KPI pastel và ngăn trượt cập nhật thông tin máy/MAC tinh gọn, dễ dùng ngay cho IT phía khách hàng.
