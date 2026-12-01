# Đặc Tả Nghiệp Vụ Phase 3 — Kho Keys, Cấp Key, Wizard 1 Chạm & Văn Bản NĐ 30

> [!IMPORTANT]
> - **Trạng thái:** 🟢 **ĐÃ CHỐT ĐẶC TẢ BA** — Sẵn sàng dựng HTML Prototype duyệt giao diện trước khi lập trình tuần tự từng mốc (`Mốc 3.1 → 3.4`).
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-01` → `BD-14`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md).
> - **Ánh xạ dữ liệu 1–1 (`4.6 key_pool`, `4.7 license_keys`, `4.8 handover_documents`):** [`docs/02-data-model.md`](../02-data-model.md).
> - **Quy chuẩn Biểu mẫu Nhà nước NĐ 30/2020/NĐ-CP:** [`docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`](../09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md).

---

## 1. Mốc 3.1 — Kho dữ liệu Keys (`/admin/key-pool`)
- **Bảng DB:** `cic_license.key_pool` *(khớp 100% Mục 4.6 trong `docs/02-data-model.md`)*
- **Luồng chính:**
  1. Bảng hiển thị: *Mã License Key*, *Sản phẩm / Phiên bản*, *Trạng thái Kho* (`Trong kho` / `Đã xuất cấp` / `Đã hủy`), *Người nhập & Ngày nhập*, *Thông tin xuất cấp* (nếu đã cấp), *Thao tác* (Xuất cấp nhanh, Sửa ghi chú, Hủy khỏi kho `retired`).
  2. Dải KPI nhỏ gọn (`Trong kho sẵn sàng`, `Đã xuất cấp`, `Tổng theo sản phẩm` giúp nhân viên nhìn phát biết còn bao nhiêu Key GstarCAD/enjiCAD để cấp!).
  3. Ngăn trượt **`Smart Paste` / Nhập lô Key vào kho (2 bước)**:
     - *Bước 1 (Dán & Kiểm tra — Dry-Run Preview)*: Chọn Sản phẩm, Phiên bản, Kiểu License, dán danh sách Key từ Excel/Zalo/PDF (`Ctrl+V`). Hệ thống gọi `POST /api/admin/key-pool/preview` trả về bảng phân loại từng dòng: **Hợp lệ** / **Trùng nội bộ trong lô (`in-batch duplicate`)** / **Đã tồn tại trong Kho hoặc Key KH** / **Cảnh báo dính dấu tiếng Việt hoặc ký tự lạ**.
     - *Bước 2 (Ghi nguyên tử — Atomic Commit)*: Chỉ cho bấm **Nhập X Key hợp lệ vào kho** khi có $\ge 1$ dòng hợp lệ; ghi toàn bộ trong 1 Transaction.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.1.1`: Mọi `key_code` đi qua `sanitizeLicenseKey()` (khử `[\u200B-\u200D\uFEFF\u00A0]`, cắt khoảng trắng & dấu ngoặc kép thừa, bỏ qua dòng trống; giữ nguyên hoa/thường gốc khi hiển thị nhưng so khớp chống trùng theo `UPPER(key_code)` để tránh trùng `gstarcad-abc` với `GSTARCAD-ABC`).
  - `BR-3.1.2`: **Cấm trùng toàn cục theo Partial Unique Index (`UPPER(key_code)`)**: `key_code` trong `key_pool` chỉ kiểm tra trùng với các bản ghi **còn hiệu lực (`pool_status <> 'retired'`)** trong `key_pool` **và** các bản ghi `license_keys` có `is_cic_provided = true AND vendor_status <> 'revoked'`. Nhờ đó, nếu dán nhầm lô Key vào sai sản phẩm thì bấm `retired` rồi dán lại vào đúng sản phẩm vẫn hợp lệ.
  - `BR-3.1.3`: **Xuất cấp `FIFO` khớp chuẩn `(product_id, version, license_type_label)` & chống tranh chấp (`BD-08`)**: Khi rút `N` Key cho sản phẩm `P`, lọc khớp bộ `(product_id, version, license_type_label)` tương ứng của dòng `contract_items` *(nếu dòng có chỉ định phiên bản/kiểu license)* rồi lấy theo `created_at ASC` với `pool_status = 'in_stock'` (dưới PostgreSQL dùng `FOR UPDATE SKIP LOCKED`) để không bao giờ rút nhầm bản 2025 cho HĐ mua bản 2026. Nếu số Key tồn kho khớp điều kiện `< N`, báo rõ còn bao nhiêu Key sẵn sàng, không xuất thiếu âm thầm.
  - `BR-3.1.4`: Key đã `allocated` không cho xóa/sửa `key_code` từ Kho; chỉ quay lại `in_stock` qua luồng Thu hồi & Trả lại Kho có điều kiện (`BD-10`, cập nhật lại đúng dòng `key_pool` gốc về `in_stock` và xóa `allocated_license_key_id`).
- **RBAC:** `super_admin`, `license_operator` (Toàn quyền nhập/xuất/hủy); `sales_viewer` (Chỉ xem số lượng tồn kho, che chuỗi `key_code` thật).
- **Checklist E2E Mốc 3.1:** Dán lô có dòng trống + trùng nội bộ + trùng DB → kiểm tra Preview báo đúng từng lỗi → Commit dòng hợp lệ → lọc theo sản phẩm & trạng thái → Hủy mềm (`retired`) 1 Key chưa cấp qua `<ConfirmDialog />` → Kiểm tra Desktop `1440px` & Mobile `390px`.

---

## 2. Mốc 3.2 — Danh sách Key Khách hàng (`/admin/customer-keys`)
- **Bảng DB:** `cic_license.license_keys` *(chỉ quản lý nhóm `is_cic_provided = true` trên Admin; khớp Mục 4.7)*
- **Luồng chính:**
  1. Bộ lọc đa chiều: Tìm theo Mã Key / Tên công ty / MST / Tên máy / MAC / Người dùng cuối, lọc Sản phẩm, lọc Trạng thái bản quyền (`initialized`, `activated`, `expiring_soon`, `expired`, `revoked`), lọc Hợp đồng.
  2. Nút **`⚡ Bàn giao Key nhanh`** (mở Wizard Mốc 3.3), nút **`+ Cấp Key lẻ / Nhập lô`** (hỗ trợ dán tay hoặc rút `FIFO` từ Kho), nút **`Xuất Excel`**.
  3. Ngăn trượt **Chi tiết Key (2 Tab)**:
     - *Tab 1 — Thông tin bản quyền & Phân bổ máy*: Sửa ghi chú, ngày hết hạn, trạng thái, xem phân bổ máy do IT khách điền (`pcName`, `macAddress`, `endUserName`, `department`) và nút **Thu hồi Key** (kèm checkbox *"Trả về lại Kho Keys"* chỉ bật khi Key xuất từ Kho và `vendorStatus === 'initialized' && activatedAt === null` theo `BD-10`).
     - *Tab 2 — Lịch sử kiểm tra OpenAPI hãng*: Sẵn khung kết nối Phase 5.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.2.1`: **Tính hạn tự động (`BD-11`)**: Với sản phẩm `fixed_months`, mặc định tính `expiredAt = addMonthsClamped(issuedAt, defaultDurationMonths)` (VD `31/01 + 1 tháng = 28/02`); với `perpetual` mặc định `expiredAt = null`. Nhân viên luôn được sửa tay `expiredAt` trước khi lưu.
  - `BR-3.2.2`: **Cảnh báo vượt số lượng & liên kết 1–1 theo `contract_item_id` (`BD-02`)**: Khi đã chọn Hợp đồng, dropdown chọn sản phẩm liệt kê theo từng dòng **`contract_item_id`** *(hiển thị: Tên SP · Phiên bản/Thời hạn · `Đã cấp X/Y`)* và lưu `contract_item_id` vào `license_keys` để cộng/trừ `issuedCount` chính xác ngay cả khi 1 Hợp đồng có 2 dòng cùng `productId`. Nếu `issuedCount + newCount > item.quantity`, UI hiện banner cảnh báo cam và **bắt buộc nhập lý do vào `adminNote`** mới cho lưu.
  - `BR-3.2.3`: **Cập nhật đồng bộ `contract_items.issuedCount`**: Khi cấp mới thành công thì tăng `issuedCount`; khi Thu hồi (`revoked`) thì giảm `issuedCount` của đúng dòng `contract_item_id` tương ứng.
  - `BR-3.2.4`: **Chống trùng `UPPER(key_code)` theo Partial Unique**: Chỉ chặn trùng trên các bản ghi `is_cic_provided = true AND vendor_status <> 'revoked'` để Key cấp nhầm đã thu hồi & trả Kho (`BD-10`) có thể cấp lại cho khách hàng khác mà không văng lỗi Unique DB.
  - `BR-3.2.5`: **Cảnh báo liên thông Biên bản & Hủy sạch link Check-in khi Thu hồi Key**: Trong `<ConfirmDialog />` lúc bấm Thu hồi Key, nếu Key đang nằm trong văn bản `handover_documents` có `doc_status = 'issued'`, bắt buộc hiển thị dòng nhắc màu cam: *"Key này đang nằm trong văn bản `<docNumber>`. Vui lòng kiểm tra thu hồi/lập lại văn bản nếu cần."* Đồng thời khi xác nhận Thu hồi, **bắt buộc xóa `checkin_token_hash = null`** trên bản ghi `license_keys` để mọi link tự khai báo cũ chết hẳn 100%.
  - `BR-3.2.6`: **Cấp Key Demo / Trial / Bảo hành không qua Hợp đồng**: Cho phép để trống `contractId = null` khi cấp lẻ trên `/admin/customer-keys`, nhưng **bắt buộc nhập lý do vào `adminNote`** để kiểm soát thất thoát.
- **RBAC:** `super_admin`, `license_operator` (CRUD & Thu hồi); `sales_viewer` (Chỉ xem trong phạm vi Data Scope).
- **Checklist E2E Mốc 3.2:** Cấp Key mới từ Kho `FIFO` → Kiểm tra số lượng tồn kho giảm & tiến độ Hợp đồng tăng → Thử cấp vượt số lượng HĐ xác nhận bắt buộc nhập lý do `adminNote` → Mở Ngăn trượt Chi tiết → Thu hồi & Trả lại Kho Key chưa kích hoạt → Kiểm tra Kho tăng lại +1 & HĐ giảm -1 → Kiểm tra Desktop `1440px` & Mobile `390px`.

---

## 3. Mốc 3.3 — `⚡ Bàn giao Key nhanh` (1-Click Smart Handover Wizard)
- **Mục tiêu:** Thay vì mở 4–5 màn hình rời rạc, nhân viên CIC hoàn tất toàn bộ quy trình bàn giao trong **01 Ngăn trượt duy nhất (< 60 giây)**:
  1. **Chọn / Tạo nhanh Khách hàng**: Chọn khách sẵn có hoặc gõ MST → bấm `Tra cứu MST tự động` tạo nhanh.
  2. **Chọn / Tạo nhanh Hợp đồng**: Chọn HĐ sẵn có hoặc gõ Số HĐ mới (tự điền Sale từ khách).
  3. **Chọn Sản phẩm & Nguồn Key**: Chọn *Rút `FIFO` từ Kho (nhập số lượng)* hoặc *Dán `Smart Paste` Key trực tiếp*; tự tính `expiredAt` theo `BD-11`.
  4. **Tùy chọn Cổng Portal & Biên bản NĐ30**:
     - Checkbox *Bật/Cấp tài khoản Portal* (nhập Email IT): **Tuyệt đối không reset mật khẩu** nếu email đã có tài khoản đang hoạt động (`BR-3.3.2`).
     - Checkbox *Tự động phát hành Biên bản bàn giao (`BBBG-CIC`) ngay* (chọn chế độ hiện Key `masked` / `full`).
- **Quy tắc Transaction & Ngoại lệ (`BD-08`):**
  - `BR-3.3.1`: DB Transaction chỉ thực hiện các thao tác dữ liệu nguyên tử *(Khách + HĐ + `contract_items` + Rút/Ghi Key + Contact Portal + Sinh `handover_documents` + Ghi `email_logs pending`)*.
  - `BR-3.3.2`: **Bảo vệ tài khoản khách cũ**: Nếu email IT đã tồn tại trên đơn vị đó, chỉ đảm bảo `canLogin = true, isActive = true`, **cấm ghi đè `password_hash`**.
  - `BR-3.3.3`: Gửi Email thông báo chạy **sau khi Commit thành công** (lỗi SMTP không bao giờ làm rollback Key vừa cấp).
  - `BR-3.3.4`: **Khớp nối chặt `contract_item_id` trong Wizard**:
    - Nếu **tạo Hợp đồng mới** ngay trong Wizard: tự động khởi tạo luôn 01 dòng `contract_items` khớp sản phẩm ở Bước 3 với `quantity = số Key bàn giao` (đảm bảo `BR-2.5.2`).
    - Nếu **chọn Hợp đồng có sẵn**: Dropdown Sản phẩm ở Bước 3 **liệt kê theo từng dòng `contract_item_id` của HĐ đó** *(Tên SP · Phiên bản/Thời hạn · `Đã cấp X/Y`)* và khớp `FIFO` theo `(product_id, version, license_type_label)`; nếu số lượng cấp vượt `Y` thì hiện ngay cảnh báo cam + ô `adminNote` bắt buộc ngay trong Wizard (`BD-02`).
- **RBAC:** `super_admin`, `license_operator` (Toàn quyền thực thi Wizard); `sales_viewer` (Ẩn nút `⚡ Bàn giao Key nhanh`).
- **Checklist E2E Mốc 3.3:** Bấm nút `⚡ Bàn giao Key nhanh` trên Header → Chọn Khách + HĐ + Rút 2 Key FIFO từ Kho + Tích phát hành Biên bản NĐ30 → Lưu thành công → Xác nhận Key xuất hiện ở `/admin/customer-keys`, Kho giảm 2, Biên bản xuất hiện ở `/admin/handover-docs`.

---

## 4. Mốc 3.4 — Biên bản & Giấy xác nhận NĐ 30 (`/admin/handover-docs`) & QR Công khai (`/verify/[code]`)
- **Bảng DB:** `cic_license.handover_documents` *(khớp Mục 4.8 & đặc tả đầy đủ tại `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`)*
- **Luồng chính:**
  1. Danh sách toàn bộ văn bản đã phát hành (`BBBG-CIC` & `GXN-CIC`), lọc theo Loại văn bản, Trạng thái (`Đã phát hành` / `Đã thu hồi`), tìm theo Số văn bản / Khách hàng / Hợp đồng.
  2. Ngăn trượt **Lập Văn bản mới**:
     - Chọn Loại (`Biên bản bàn giao 2 bên` hoặc `Giấy xác nhận bản quyền đấu thầu`).
     - Chọn Khách hàng & Hợp đồng → **Nguồn dữ liệu đóng băng Snapshot**:
       - Với **`BBBG-CIC`**: Bắt buộc **tick chọn $\ge 1$ Key thực tế** thuộc đợt bàn giao (`BD-12`); **ẩn/khóa chọn** mọi Key `revoked`; gắn nhãn nhỏ `(Đã lập BBBG)` cạnh các Key đã nằm trong `BBBG-CIC` còn hiệu lực (mặc định không tự tick khi lập đợt mới).
       - Với **`GXN-CIC`** *(giải quyết trường hợp đấu thầu B2G cần Giấy xác nhận trước khi Key hãng về kho)*: Cho phép chọn **1 trong 2 nguồn**: *(a) Theo các Key đã cấp* HOẶC *(b) Theo danh mục số lượng trên `contract_items` của Hợp đồng* (ngay cả khi chưa xuất Key lẻ).
     - **Liên kết bản thay thế (`replacesDocId`)**: Nếu Hợp đồng có văn bản cũ đang `revoked` (hoặc bấm nút *"Lập bản thay thế"* cạnh dòng văn bản vừa thu hồi), hiển thị ô tùy chọn `Thay thế cho văn bản số...` lưu vào `replaces_doc_id` để `/verify/[code]` của bản cũ tra ngược ra số hiệu văn bản mới chính xác trong 1 query.
     - Chọn chế độ hiện Key: `BBBG-CIC` cho phép `masked` (mặc định) hoặc `full`; **`GXN-CIC` ép cứng `summary_only` (cấm in mã Key thật)**.
     - Số hiệu `docNumber` hiển thị trên Drawer chỉ là **tạm tính xem trước**; số chính thức (`01/2026/BBBG-CIC` hoặc `01/2026/GXN-CIC`) bắt buộc **sinh nguyên tử lúc `INSERT` trong Transaction theo khóa `(năm, doc_type)`** để chống trùng khi 2 nhân viên bấm Lưu cùng lúc. `verificationCode` sinh ngẫu nhiên độ entropy cao (`CIC-2026-XXXXXXXX`).
  3. **Xem trước chuẩn A4 NĐ 30, In/Lưu PDF & Tải Word `.docx` (`BD-13`)**:
     - Bản xem trước đúng lề A4 (`Trên 20mm, Dưới 20mm, Trái 30mm, Phải 15mm`), font `Times New Roman`, mực đen `#000000`, Quốc hiệu – Tiêu ngữ 2 cột `42%–58%`, đánh số trang từ trang 2, khối chữ ký chống đứt trang, gắn mã QR trỏ tới `/verify/[code]`.
     - Nút **Tải Word (`.docx`)** & nút **In / Lưu PDF (`window.print()` chuẩn `@page A4`)**.
  4. **Thu hồi văn bản (`BD-09`)**: Bấm Thu hồi → `<ConfirmDialog />` bắt buộc nhập lý do (`revokedReason`) → chuyển `docStatus = 'revoked'` (giữ nguyên Snapshot lịch sử; `revokedReason` **chỉ hiển thị nội bộ** trong `/admin/handover-docs`).
  5. **Trang Xác thực QR Công khai (`/verify/[code]` & `GET /api/public/verify/[code]`)**:
     - Không cần đăng nhập; gắn Rate Limit theo IP (`20–30 req/phút`).
     - Nếu `issued`: hiện thẻ xác thực xanh lá (*Đơn vị thụ hưởng, MST, Số HĐ, Chủng loại phần mềm, Số lượng, Thời hạn*).
     - Nếu `revoked`: **không trả 404**, hiện băng rôn cảnh báo đỏ *"Văn bản này đã bị thu hồi / hủy bỏ hiệu lực"* kèm **thời điểm thu hồi & số văn bản thay thế (tra từ `replaces_doc_id`, nếu có)** — **KHÔNG hiển thị `revokedReason` nội bộ** ra công khai.
     - **Tuyệt đối không trả về** `keyCode`, `macAddress`, `pcName`, `endUserEmail`, `endUserPhone`, `revokedReason` hay giá trị tiền.
- **RBAC & Data Scope:** `super_admin`, `license_operator` (Toàn quyền Xem, Lập mới, Tải `.docx`/PDF, Thu hồi); `sales_viewer` (Chỉ Xem & Tải `.docx`/PDF văn bản thuộc phạm vi `Data Scope` `all`/`unit`/`own` của mình để trình khách ký, **không có quyền Phát hành mới hoặc Thu hồi**).
- **Checklist E2E Mốc 3.4:** Lập `BBBG-CIC` chọn đích danh 2 Key → Mở bản xem trước A4 kiểm tra thể thức NĐ30 → Tải `.docx` thành công → Mở `/verify/[code]` xác nhận hiện xanh & **0 lộ `keyCode`** → Quay lại bấm Thu hồi kèm lý do → Mở lại `/verify/[code]` xác nhận hiện băng rôn đỏ *"Đã thu hồi"* → Lập `GXN-CIC` xác nhận ép `summary_only` không hiện mã Key → Kiểm tra Desktop `1440px` & Mobile `390px`.
