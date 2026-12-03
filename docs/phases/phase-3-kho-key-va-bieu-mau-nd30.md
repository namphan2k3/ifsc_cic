# Đặc Tả Nghiệp Vụ Phase 3 — Kho Keys, Cấp Key, Wizard 1 Chạm & Văn Bản NĐ 30

> [!IMPORTANT]
> - **Trạng thái:** ✅ **HOÀN THÀNH 100% (`Mốc 3.1 → 3.4` + Luồng nhập Key 2 nhánh `BD-19`)** — Đã hoàn tất Kho dữ liệu Keys (`Smart Paste` + cảnh báo mềm gói thuê bao), Danh sách Key Khách hàng (tự chọn nguồn cấp thông minh + `FIFO` + Thu hồi/Trả Kho), Wizard `⚡ Bàn giao Key nhanh` 1 chạm (hỗ trợ mở trực tiếp từ `/admin/contracts`), Biên bản & Giấy xác nhận NĐ 30 (`PDF`/`.docx`), và Trang xác thực QR công khai (`/verify/[code]`).
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-01` → `BD-19`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md).
> - **Ánh xạ dữ liệu 1–1 (`4.6 key_pool`, `4.7 license_keys`, `4.8 handover_documents`):** [`docs/02-data-model.md`](../02-data-model.md).
> - **Quy chuẩn Biểu mẫu Nhà nước NĐ 30/2020/NĐ-CP:** [`docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`](../09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md).

---

## 1. Mốc 3.1 — Kho dữ liệu Keys (`/admin/key-pool`)
- **Bảng DB:** `cic_license.key_pool` *(khớp 100% Mục 4.6 trong `docs/02-data-model.md`)*
- **Luồng chính:**
  1. Bảng hiển thị: *Mã License Key*, *Sản phẩm / Phiên bản*, *Trạng thái Kho* (`Trong kho` / `Đã xuất cấp` / `Đã hủy`), *Người nhập & Ngày nhập*, *Thông tin xuất cấp* (nếu đã cấp), *Thao tác* (Xuất cấp nhanh, Sửa ghi chú, Hủy khỏi kho `retired`).
  2. Dải KPI nhỏ gọn (`Trong kho sẵn sàng`, `Đã xuất cấp`, `Tổng theo sản phẩm` giúp nhân viên nhìn phát biết còn bao nhiêu Key sẵn sàng để cấp!).
  3. Ngăn trượt **`Smart Paste` / Nhập lô Key vào kho (2 bước)**:
     - *Bước 1 (Dán & Kiểm tra — Dry-Run Preview)*: Chọn Sản phẩm, Phiên bản, Kiểu License, dán danh sách Key từ Excel/Zalo/PDF (`Ctrl+V`). Hệ thống gọi `POST /api/admin/key-pool/preview` trả về bảng phân loại từng dòng: **Hợp lệ** / **Trùng nội bộ trong lô (`in-batch duplicate`)** / **Đã tồn tại trong Kho hoặc Key KH** / **Cảnh báo dính dấu tiếng Việt hoặc ký tự lạ**.
     - *Bước 2 (Ghi nguyên tử — Atomic Commit)*: Chỉ cho bấm **Nhập X Key hợp lệ vào kho** khi có $\ge 1$ dòng hợp lệ; ghi toàn bộ trong 1 Transaction.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.1.1`: Mọi `key_code` đi qua `sanitizeLicenseKey()` (khử `[\u200B-\u200D\uFEFF\u00A0]`, cắt khoảng trắng & dấu ngoặc kép thừa, bỏ qua dòng trống; giữ nguyên hoa/thường gốc khi hiển thị nhưng so khớp chống trùng theo `UPPER(key_code)` để tránh trùng `lic-key-abc` với `LIC-KEY-ABC`).
  - `BR-3.1.2`: **Cấm trùng toàn cục theo Partial Unique Index (`UPPER(key_code)`)**: `key_code` trong `key_pool` chỉ kiểm tra trùng với các bản ghi **còn hiệu lực (`pool_status <> 'retired'`)** trong `key_pool` **và** các bản ghi `license_keys` có `is_cic_provided = true AND vendor_status <> 'revoked'`. Nhờ đó, nếu dán nhầm lô Key vào sai sản phẩm thì bấm `retired` rồi dán lại vào đúng sản phẩm vẫn hợp lệ.
  - `BR-3.1.3`: **Xuất cấp `FIFO` khớp chuẩn `(product_id, version, license_type_label)` & chống tranh chấp (`BD-08`)**: Khi rút `N` Key cho sản phẩm `P`, lọc khớp bộ `(product_id, version, license_type_label)` tương ứng của dòng `contract_items` *(nếu dòng có chỉ định phiên bản/kiểu license)* rồi lấy theo `created_at ASC` với `pool_status = 'in_stock'` (dưới PostgreSQL dùng `FOR UPDATE SKIP LOCKED`) để không bao giờ rút nhầm bản 2025 cho HĐ mua bản 2026. Nếu số Key tồn kho khớp điều kiện `< N`, báo rõ còn bao nhiêu Key sẵn sàng, không xuất thiếu âm thầm.
  - `BR-3.1.4`: Key đã `allocated` không cho xóa/sửa `key_code` từ Kho; chỉ quay lại `in_stock` qua luồng Thu hồi & Trả lại Kho có điều kiện (`BD-10`, cập nhật lại đúng dòng `key_pool` gốc về `in_stock` và xóa `allocated_license_key_id`).
  - `BR-3.1.5`: **Định vị Kho dự trữ cho bản quyền không trôi hạn & Cảnh báo mềm gói thuê bao (`BD-19`)**: Kho Key dùng để lưu trữ bản quyền Vĩnh viễn (`perpetual`), USB Dongle, phần mềm In-house, Key Demo/Trial hoặc mã Voucher chưa kích hoạt. Khi mở Drawer *Dán lô Key vào Kho*, dropdown Sản phẩm mặc định chọn sản phẩm đang hoạt động đầu tiên **không phải gói thuê bao** (`pickPreferredPoolProduct`). Nếu nhân viên chủ động chọn sản phẩm `expiryMode === 'fixed_months'`, giao diện hiển thị ngay **cảnh báo mềm màu hổ phách** nhắc ưu tiên nhập thẳng vào Hợp đồng theo đơn đặt hãng (*Back-to-Back*) để tránh trôi hạn nằm kho, **không chặn cứng** để vẫn xử lý được trường hợp mã Voucher/Redeem chưa nạp.
- **RBAC:** `super_admin`, `license_operator` (Toàn quyền nhập/xuất/hủy); `sales_viewer` (Chỉ xem số lượng tồn kho, che chuỗi `key_code` thật).
- **Checklist E2E Mốc 3.1:** Dán lô có dòng trống + trùng nội bộ + trùng DB → kiểm tra Preview báo đúng từng lỗi → Commit dòng hợp lệ → lọc theo sản phẩm & trạng thái → Hủy mềm (`retired`) 1 Key chưa cấp qua `<ConfirmDialog />` → Kiểm tra Desktop `1440px` & Mobile `390px`.

---

## 2. Mốc 3.2 — Danh sách Key Khách hàng (`/admin/customer-keys`)
- **Bảng DB:** `cic_license.license_keys` *(chỉ quản lý nhóm `is_cic_provided = true` trên Admin; khớp Mục 4.7)*
- **Luồng chính:**
  1. Bộ lọc đa chiều: Tìm theo Mã Key / Tên công ty / MST / Tên máy / MAC / Người dùng cuối, lọc Sản phẩm, lọc Trạng thái bản quyền (`initialized`, `activated`, `expiring_soon`, `expired`, `revoked`), lọc Hợp đồng.
  2. Nút **`⚡ Bàn giao Key nhanh`** (mở Wizard Mốc 3.3), nút **`+ Cấp Key lẻ / Nhập lô`** (hỗ trợ dán tay hoặc rút `FIFO` từ Kho), nút **`Xuất Excel`**.
  3. Ngăn trượt **Chi tiết Key (2 Tab)**:
     - *Tab 1 — Thông tin bản quyền & Phân bổ máy*:
       - Form chỉnh sửa thông tin CIC: *Ngày bàn giao, Ngày hết hạn, Trạng thái, Ghi chú nội bộ* (tuyệt đối không hiển thị mã `BD-*` hay tên cột `snake_case` trên nhãn UI).
       - **Khung đọc nhanh `Phân bổ máy trạm (IT khách khai báo)`** nền `bg-slate-50`: *Tên máy PC, Địa chỉ MAC, Người dùng cuối, Phòng ban, Trạng thái sử dụng*.
       - Nút viền đỏ **`Thu hồi Key...`** tách biệt với nút *Lưu thay đổi*; khi bấm mở **`<ConfirmDialog />`** chứa: cảnh báo cam liên thông văn bản NĐ 30 (`BR-3.2.5`), **ô nhập Lý do thu hồi bắt buộc**, và checkbox *"Trả về lại Kho Keys"* (chỉ bật khi Key xuất từ Kho và `vendorStatus === 'initialized' && activatedAt === null` theo `BD-10`).
     - *Tab 2 — Lịch sử kiểm tra OpenAPI hãng*: Sẵn khung kết nối Phase 5.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.2.1`: **Tính hạn tự động (`BD-11`)**: Với sản phẩm `fixed_months`, mặc định tính `expiredAt = addMonthsClamped(issuedAt, defaultDurationMonths)` (VD `31/01 + 1 tháng = 28/02`); với `perpetual` mặc định `expiredAt = null`. Nhân viên luôn được sửa tay `expiredAt` trước khi lưu.
  - `BR-3.2.2`: **Cảnh báo vượt số lượng & liên kết 1–1 theo `contract_item_id` (`BD-02`)**: Khi đã chọn Hợp đồng, dropdown chọn sản phẩm liệt kê theo từng dòng **`contract_item_id`** *(hiển thị: Tên SP · Phiên bản/Thời hạn · `Đã cấp X/Y`)* và lưu `contract_item_id` vào `license_keys` để cộng/trừ `issuedCount` chính xác ngay cả khi 1 Hợp đồng có 2 dòng cùng `productId`. Nếu `issuedCount + newCount > item.quantity`, UI hiện banner cảnh báo cam và **bắt buộc nhập lý do vào `adminNote`** mới cho lưu.
  - `BR-3.2.3`: **Cập nhật đồng bộ `contract_items.issuedCount`**: Khi cấp mới thành công thì tăng `issuedCount`; khi Thu hồi (`revoked`) thì giảm `issuedCount` của đúng dòng `contract_item_id` tương ứng.
  - `BR-3.2.4`: **Chống trùng `UPPER(key_code)` theo Partial Unique**: Chỉ chặn trùng trên các bản ghi `is_cic_provided = true AND vendor_status <> 'revoked'` để Key cấp nhầm đã thu hồi & trả Kho (`BD-10`) có thể cấp lại cho khách hàng khác mà không văng lỗi Unique DB.
  - `BR-3.2.5`: **Cảnh báo liên thông Biên bản & Hủy sạch link Check-in khi Thu hồi Key**: Trong `<ConfirmDialog />` lúc bấm Thu hồi Key, nếu Key đang nằm trong văn bản `handover_documents` có `doc_status = 'issued'`, bắt buộc hiển thị dòng nhắc màu cam: *"Key này đang nằm trong văn bản `<docNumber>`. Vui lòng kiểm tra thu hồi/lập lại văn bản nếu cần."* Đồng thời khi xác nhận Thu hồi, **bắt buộc xóa `checkin_token_hash = null`** trên bản ghi `license_keys` để mọi link tự khai báo cũ chết hẳn 100%.
  - `BR-3.2.6`: **Cấp Key Demo / Trial / Bảo hành không qua Hợp đồng**: Cho phép để trống `contractId = null` khi cấp lẻ trên `/admin/customer-keys`, nhưng **bắt buộc nhập lý do vào `adminNote`** để kiểm soát thất thoát.
  - `BR-3.2.7`: **Tự động chọn nguồn cấp Key theo loại sản phẩm (`BD-19`)**: Trong Ngăn trượt *Cấp Key cho Khách hàng*, khi chọn sản phẩm hoặc dòng Hợp đồng: nếu `expiryMode === 'fixed_months'` tự bật **`Nhập thẳng Key hãng (Theo đơn)`** (`manual_paste`); nếu `perpetual`/`vendor_api` có tồn kho khớp `(productId, version)` $> 0$ tự bật **`Rút FIFO từ Kho dự trữ`** (`fifo_pool`), hết tồn kho tự chuyển về `manual_paste`.
- **RBAC:** `super_admin`, `license_operator` (CRUD & Thu hồi); `sales_viewer` (Chỉ xem trong phạm vi Data Scope).
- **Checklist E2E Mốc 3.2:** Cấp Key mới từ Kho `FIFO` → Kiểm tra số lượng tồn kho giảm & tiến độ Hợp đồng tăng → Thử cấp vượt số lượng HĐ xác nhận bắt buộc nhập lý do `adminNote` → Mở Ngăn trượt Chi tiết → Thu hồi & Trả lại Kho Key chưa kích hoạt → Kiểm tra Kho tăng lại +1 & HĐ giảm -1 → Kiểm tra Desktop `1440px` & Mobile `390px`.

---

## 3. Mốc 3.3 — `⚡ Bàn giao Key nhanh` (1-Click Smart Handover Wizard)
- **Mục tiêu:** Thay vì mở 4–5 màn hình rời rạc, nhân viên CIC hoàn tất toàn bộ quy trình bàn giao trong **01 Ngăn trượt duy nhất (< 60 giây)**:
  1. **Chọn / Tạo nhanh Khách hàng**: Có nút hành động inline **`+ Tạo nhanh theo MST`** ngay cạnh nhãn *Khách hàng* để tra cứu MST & tạo mới ngay trong Ngăn trượt mà không phải rời trang.
  2. **Chọn / Tạo nhanh Hợp đồng**: Có nút hành động inline **`+ Tạo HĐ mới`** ngay cạnh nhãn *Hợp đồng* (tự điền Sale từ khách, tự sinh dòng sản phẩm tương ứng theo `BR-3.3.4`).
  3. **Chọn Sản phẩm & Nguồn Key**: Chọn *Rút `FIFO` từ Kho (nhập số lượng)* hoặc *Dán `Smart Paste` Key trực tiếp*; tự tính ngày hết hạn theo `BD-11`.
  4. **Tùy chọn Cổng Portal & Biên bản NĐ30**:
     - Checkbox *Bật/Cấp tài khoản Portal* (nhập Email IT): **Tuyệt đối không reset mật khẩu** nếu email đã có tài khoản đang hoạt động (`BR-3.3.2`).
     - Checkbox *Phát hành ngay Biên bản bàn giao (`BBBG-CIC`)* kèm **2 nút chọn chế độ hiển thị Key**: `Che giữa mã Key` *(mặc định)* | `In đủ mã Key`.
     - Footer hiển thị lời nhắc tự nhiên (*"Tự động đồng bộ Kho, Hợp đồng & Biên bản"*), cấm dùng thuật ngữ `Transaction`/`Commit` hay dấu backtick thô trên UI.
- **Quy tắc Transaction & Ngoại lệ (`BD-08`):**
  - `BR-3.3.1`: DB Transaction chỉ thực hiện các thao tác dữ liệu nguyên tử *(Khách + HĐ + `contract_items` + Rút/Ghi Key + Contact Portal + Sinh `handover_documents` + Ghi `email_logs pending`)*.
  - `BR-3.3.2`: **Bảo vệ tài khoản khách cũ**: Nếu email IT đã tồn tại trên đơn vị đó, chỉ đảm bảo `canLogin = true, isActive = true`, **cấm ghi đè `password_hash`**.
  - `BR-3.3.3`: Gửi Email thông báo chạy **sau khi Commit thành công** (lỗi SMTP không bao giờ làm rollback Key vừa cấp).
  - `BR-3.3.4`: **Khớp nối chặt `contract_item_id` trong Wizard**:
    - Nếu **tạo Hợp đồng mới** ngay trong Wizard: tự động khởi tạo luôn 01 dòng `contract_items` khớp sản phẩm ở Bước 3 với `quantity = số Key bàn giao` (đảm bảo `BR-2.5.2`).
    - Nếu **chọn Hợp đồng có sẵn**: Dropdown Sản phẩm ở Bước 3 **liệt kê theo từng dòng `contract_item_id` của HĐ đó** *(Tên SP · Phiên bản/Thời hạn · `Đã cấp X/Y`)* và khớp `FIFO` theo `(product_id, version, license_type_label)`; nếu số lượng cấp vượt `Y` thì hiện ngay cảnh báo cam + ô `adminNote` bắt buộc ngay trong Wizard (`BD-02`).
  - `BR-3.3.5`: **Mở sẵn từ Hợp đồng & Tự động chọn nhánh nguồn cấp (`BD-19`)**: Hỗ trợ mở Wizard qua đường dẫn `/admin/customer-keys?quickHandover=1&contractId=<id>` (từ nút **`Nhập & Gán Key`** trên `/admin/contracts`). Khi mở kèm `contractId`, Wizard tự điền sẵn Khách hàng, Hợp đồng, chọn **dòng `contract_items` đầu tiên còn thiếu Key (`issuedCount < quantity`)** và tự kích hoạt nguồn cấp chuẩn theo `src/lib/key-source-policy.ts`: **`Nhập thẳng Key hãng (Theo đơn)`** cho gói thuê bao `fixed_months`, hoặc **`Rút FIFO từ Kho dự trữ`** cho bản quyền vĩnh viễn / OpenAPI đang có tồn kho khớp $> 0$.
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
     - Nằm trong khung Sidebar Admin chuẩn; cột danh sách bên trái bắt buộc có **Ô tìm kiếm + Bộ lọc Loại văn bản (`BBBG`/`GXN`) + Bộ lọc Trạng thái (`Đã phát hành`/`Đã thu hồi`)**.
     - Bản xem trước & file `.docx` tuân thủ nghiêm ngặt Phụ lục I – NĐ 30/2020/NĐ-CP:
       - Lề A4 (`Trên 20mm, Dưới 20mm, Trái 30mm, Phải 15mm`), font `Times New Roman`, mực đen `#000000`, đánh số trang từ trang 2.
       - Quốc hiệu – Tiêu ngữ 2 cột `42%–58%`: đường kẻ dưới dòng **Độc lập - Tự do - Hạnh phúc** dài **bằng đúng độ dài dòng chữ Tiêu ngữ**; đường kẻ dưới tên cơ quan ban hành dài **`1/3` đến `1/2`** độ dài dòng tên đơn vị.
       - Phần `BÊN GIAO (BÊN A)` và `BÊN NHẬN (BÊN B)` ghi đủ thông tin pháp nhân: *Tên đơn vị, MST, Địa chỉ, Đại diện & Chức vụ*.
       - Khối chữ ký chia đều **2 cột `50% – 50%`** (*ĐẠI DIỆN BÊN GIAO* / *ĐẠI DIỆN BÊN NHẬN*), chừa khoảng trống ký & đóng dấu tối thiểu **`110px–130px`**; cụm **QR Xác thực điện tử + Mã tra cứu** đặt xuống **dải chân trang (Footer dưới khối chữ ký)** để con dấu đỏ không bao giờ đè lên mã QR.
     - Nút **Tải Word (`.docx`)** & nút **In / Lưu PDF (`window.print()` chuẩn `@page A4`)**.
  4. **Thu hồi văn bản (`BD-09`)**: Bấm Thu hồi → `<ConfirmDialog />` bắt buộc nhập lý do (`revokedReason`) → chuyển `docStatus = 'revoked'` (giữ nguyên Snapshot lịch sử; `revokedReason` **chỉ hiển thị nội bộ** trong `/admin/handover-docs`).
  5. **Trang Xác thực QR Công khai (`/verify/[code]` & `GET /api/public/verify/[code]`)**:
     - Không cần đăng nhập; gắn Rate Limit theo IP (`20–30 req/phút`).
     - Nếu `issued`: hiện thẻ xác thực xanh lá (*Đơn vị thụ hưởng, MST, Số HĐ, Chủng loại phần mềm, Số lượng, Ngày phát hành & **Thời hạn bản quyền** — VD `12/04/2027` hoặc `Vĩnh viễn`*).
     - Nếu `revoked`: **không trả 404**, hiện băng rôn cảnh báo đỏ *"Văn bản này đã bị thu hồi / hủy bỏ hiệu lực"* kèm **thời điểm thu hồi & số văn bản thay thế dạng link bấm được tới `/verify/[replacementCode]`** (tra từ `replaces_doc_id`, nếu có) — **KHÔNG hiển thị `revokedReason` nội bộ** ra công khai.
     - **Tuyệt đối không trả về** `keyCode`, `macAddress`, `pcName`, `endUserEmail`, `endUserPhone`, `revokedReason` hay giá trị tiền.
- **RBAC & Data Scope:** `super_admin`, `license_operator` (Toàn quyền Xem, Lập mới, Tải `.docx`/PDF, Thu hồi); `sales_viewer` (Chỉ Xem & Tải `.docx`/PDF văn bản thuộc phạm vi `Data Scope` `all`/`unit`/`own` của mình để trình khách ký, **không có quyền Phát hành mới hoặc Thu hồi**).
- **Checklist E2E Mốc 3.4:** Lập `BBBG-CIC` chọn đích danh 2 Key → Mở bản xem trước A4 kiểm tra thể thức NĐ30 → Tải `.docx` thành công → Mở `/verify/[code]` xác nhận hiện xanh & **0 lộ `keyCode`** → Quay lại bấm Thu hồi kèm lý do → Mở lại `/verify/[code]` xác nhận hiện băng rôn đỏ *"Đã thu hồi"* → Lập `GXN-CIC` xác nhận ép `summary_only` không hiện mã Key → Kiểm tra Desktop `1440px` & Mobile `390px`.
