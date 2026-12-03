# Đặc Tả Nghiệp Vụ Phase 2 — 5 Màn Hình Quản Trị Lõi (`/admin`)

> [!NOTE]
> - **Trạng thái:** ✅ **ĐÃ HOÀN THÀNH 5/5 MỐC (`Mốc 2.1 → 2.5`)** — Đã test Unit, `ci:gate` xanh, kiểm thử tương tác E2E trên Desktop `1440px` & Mobile `390px`, đã push lên `main`.
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-01` → `BD-14`) và Hạng mục đã bỏ tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md).
> - **Ánh xạ dữ liệu 1–1:** [`docs/02-data-model.md`](../02-data-model.md).

---

## 1. Màn 1 — Danh mục Thuộc tính (`/admin/catalogs`) — *Mốc 2.1*
- **Bảng DB:** `cic_license.license_catalogs`
- **Nghiệp vụ & Luật cốt lõi:**
  - `BR-2.1.1`: Quản lý động 5 nhóm thuộc tính qua 5 tab cố định (`vendor`, `software_category`, `license_type`, `duration_preset`, `delivery_method`).
  - `BR-2.1.2`: `code` tự động cắt khoảng trắng và viết HOA (`^[A-Za-z0-9_-]+$`), **duy nhất theo cặp `(catalog_type, code)`**.
  - `BR-2.1.3`: Riêng tab `duration_preset` có thêm trường `metaJson.months` (số nguyên dương `1..120`, để trống = Vĩnh viễn) dùng để tự động cộng hạn ở Phase 3.
  - `BR-2.1.4`: Chỉ ẩn/hiện mềm (`is_active`), xác nhận qua `<ConfirmDialog />`; mục bị ẩn không hiện trong dropdown tạo mới nhưng vẫn hiển thị nguyên vẹn trên dữ liệu cũ.
- **RBAC:** `super_admin`, `license_operator` (Xem + Thêm/Sửa/Ẩn-Hiện); `sales_viewer` (Chỉ xem).

---

## 2. Màn 2 — Sản phẩm Phần mềm & Download Hub (`/admin/products`) — *Mốc 2.2*
- **Bảng DB:** `cic_license.products` *(đồng bộ đủ 18/18 cột gồm cả `category_name`, `delivery_method`, `data_origin`)*
- **Luồng chính & Tương tác:**
  1. Bảng `.cic-grid-table` (Desktop) / Thẻ xếp chồng (Mobile) hiển thị: *Tên sản phẩm + SKU & Hãng*, *Loại PM & Kiểu License*, *Cơ chế kiểm tra hạn*, *Trạng thái Download & Setup Hub* (icon Bộ cài / HDSD), *Trạng thái*, *Thao tác* (Sửa, Tạm ngưng/Kích hoạt).
  2. Bộ lọc: Ô tìm kiếm (SKU / tên / hãng), lọc theo **Hãng** (lấy động từ `catalogs.vendor`), lọc theo **Cơ chế hạn** (`vendor_api` / `fixed_months` / `perpetual`), lọc **Trạng thái**.
  3. Ngăn trượt `<SlideOverPanel />` Thêm/Sửa gồm 2 Section Card:
     - *Phần 1 — Thông tin cơ bản*: `code` (SKU), `name`, `vendorName` (dropdown từ `catalogs.vendor`), `categoryName` (dropdown từ `catalogs.software_category`), `version`, `licenseModel`, `deliveryMethod` (dropdown từ `catalogs.delivery_method`), `expiryMode`, `defaultDurationMonths`, `unitLabel`, `status`, `note`.
     - *Phần 2 — Download & Setup Hub*: `installerUrl`, `guideUrl`, `deactivationNote`.
- **Quy tắc Nghiệp vụ & Ngoại lệ (Business Rules & Edge Cases):**
  - `BR-2.2.1`: `code` (SKU) chuẩn hóa viết HOA, không khoảng trắng, **duy nhất toàn bảng**. Báo lỗi rõ `400` khi trùng SKU.
  - `BR-2.2.2`: **Ràng buộc logic Cơ chế hạn (`expiryMode`)**:
    - Nếu chọn `perpetual` (*Vĩnh viễn*): tự động ẩn/xóa `defaultDurationMonths = null`.
    - Nếu chọn `fixed_months` (*Tự tính theo số tháng*): khuyến nghị/bắt buộc nhập `defaultDurationMonths` (gợi ý nhanh `12`, `24`, `36` tháng lấy từ `catalogs.duration_preset`).
    - Nếu chọn `vendor_api` (*OpenAPI Hãng — Tùy chọn*): hiện nhãn giải thích qua `<InfoTooltip />` rằng chỉ dùng khi bật tích hợp OpenAPI đối tác trong Kết nối & Cấu hình.
  - `BR-2.2.3`: **Bảo mật URL Download Hub**: `installerUrl` và `guideUrl` nếu có nhập **bắt buộc bắt đầu bằng `https://`** (chặn `http://`, `javascript:`, link sai định dạng). Cho phép để trống (`null`).
  - `BR-2.2.4`: **Chống mất dữ liệu khi danh mục cũ bị ẩn**: Nếu sản phẩm đang gắn một `vendorName` đã bị tạm ẩn ở `/admin/catalogs`, khi mở form Sửa vẫn giữ giá trị cũ trong dropdown (kèm chú thích `(đã ẩn)`) để không làm trắng trường khi lưu.
- **RBAC:** `super_admin`, `license_operator` (Xem + Thêm/Sửa/Ẩn-Hiện); `sales_viewer` (Chỉ xem).
- **Checklist E2E bắt buộc Mốc 2.2:** Lọc theo hãng/cơ chế hạn → Mở Drawer tạo mới → Thử nhập URL `http://` bị chặn → Thử trùng SKU bị chặn → Tạo thành công kèm Download Hub `https://` → Sửa đổi sang `perpetual` (kiểm tra ẩn số tháng) → Tạm ngưng/Kích hoạt qua `<ConfirmDialog />` → Xác nhận Mobile `390px` & 0 lỗi Console.

---

## 3. Màn 3 — Danh sách Khách hàng, Auto-lookup MST & 360° (`/admin/customers`) — *Mốc 2.3*
- **Bảng DB:** `cic_license.customers` *(đủ 21 cột)*
- **Luồng chính & Tương tác:**
  1. Dải 4 thẻ KPI (Mobile `2×2`, Desktop `4×1`): *Tổng đơn vị*, *Đã bật Portal*, *Doanh nghiệp / Cơ quan NN*, *Đơn vị có Key sắp hạn* (tính từ dữ liệu thực).
  2. Bộ lọc: Tìm kiếm (Tên công ty / tên viết tắt / MST / địa chỉ / Sale), lọc `entityType` (`enterprise` / `state_agency` / `individual`), lọc `province`, lọc trạng thái Portal.
  3. **Ngăn trượt Thêm mới Khách hàng** & **Ngăn trượt Chi tiết 360° (3 Tab)**:
     - *Tab 1 — Thông tin pháp nhân*: `entityType`, `taxCode` + nút **Tra cứu MST tự động** (chỉ hiện/kích hoạt khi `entityType === 'enterprise'`), `companyName`, `shortName`, `province`, `address`, `representativeName`, `representativeTitle`, `phone`, `email`, `website`, `leadUnit`, `saleOwnerName`, `saleOwnerEmail`, `note`.
     - *Tab 2 — Bản quyền đang sở hữu*: Danh sách Key của khách (kết nối thực tế với Phase 3).
     - *Tab 3 — Hợp đồng & Tài khoản Portal*: Liệt kê nhanh các tài khoản liên hệ (`customer_contacts`) & Hợp đồng thuộc đơn vị này + nút nhảy nhanh sang cấp tài khoản Portal.
- **Quy tắc Nghiệp vụ & Ngoại lệ (Business Rules & Edge Cases):**
  - `BR-2.3.1`: **Chuẩn hóa cứng `tax_code`**: Cắt mọi khoảng trắng, chuyển chữ HOA. Riêng Doanh nghiệp: chấp nhận **10 số** (`0100107862`) hoặc **chi nhánh 13 số ép về 1 định dạng duy nhất có dấu gạch ngang `XXXXXXXXXX-XXX`** (VD: gõ `0100107862001` hay `0100107862 - 001` đều tự chuẩn hóa thành `0100107862-001` trước khi kiểm tra trùng và lưu DB). Với Cơ quan NN chấp nhận mã ĐVQHNS (`>= 7` ký tự); với Cá nhân chấp nhận CCCD/SĐT (`>= 9` ký tự).
  - `BR-2.3.2`: **Chống trùng `tax_code`**: Tuyệt đối không cho tạo 2 khách hàng cùng `tax_code` (kể cả khi gõ khác dấu cách hoặc hoa/thường). Khi trùng, báo rõ tên đơn vị đang giữ mã đó.
  - `BR-2.3.3`: **Cơ chế `Auto-lookup MST` an toàn (`GET /api/admin/customers/lookup-mst?taxCode=...`)**:
    - Bắt buộc qua server route (không gọi trực tiếp từ browser tránh CORS & lộ nguồn).
    - **Timeout cứng `3.000ms`**: Nếu API ngoài chậm/lỗi/không tìm thấy mã, trả về trạng thái `fallback` dịu (không trả 500!), hiện thông báo nhỏ để nhân viên nhập tay ngay không bị gián đoạn.
    - Chỉ điền gợi ý vào `companyName`, `address`, `province` (nếu nhân viên đã tự gõ sẵn tên hoặc muốn sửa lại cho đúng dấu Biên bản NĐ30 thì vẫn sửa tự do).
  - `BR-2.3.4`: **Phạm vi dữ liệu (Data Scope)**: Áp dụng lọc theo `lead_unit` hoặc `sale_owner_email` khi nhân sự thuộc phạm vi `unit` / `own` (`BD-04`).
- **RBAC:** `super_admin`, `license_operator` (Toàn quyền CRUD); `sales_viewer` (Chỉ xem trong phạm vi dữ liệu được gán).
- **Checklist E2E bắt buộc Mốc 2.3:** Chuyển đổi 3 loại `entityType` (xác nhận nút Tra cứu MST hiện/ẩn đúng) → Thử bấm Tra cứu MST (cả mã khớp lẫn mã lỗi/timeout) → Thử tạo trùng MST bị chặn `400` → Tạo mới hợp lệ → Mở Ngăn trượt 360° chuyển qua cả 3 Tab → Sửa thông tin pháp nhân & lưu → Kiểm tra thẻ Mobile `390px` + 0 lỗi Console.

---

## 4. Màn 4 — Tài khoản Cổng Khách hàng (`/admin/portal-accounts`) — *Mốc 2.4*
- **Bảng DB:** `cic_license.customer_contacts` *(liên kết `customers`)*
- **Luồng chính & Tương tác:**
  1. Bảng tập trung toàn bộ đầu mối IT có quyền đăng nhập `qlkh.cic.com.vn` (hiển thị *Họ tên + Email/SĐT*, *Đơn vị quản lý + nhãn "+ N chi nhánh liên kết" nếu 1 email quản trị đa công ty*, *Đăng nhập gần nhất*, *Trạng thái Hoạt động / Đã khóa*).
  2. Bộ lọc: Tìm kiếm (Email / Họ tên / Tên công ty / MST), lọc trạng thái (`Hoạt động` / `Đã khóa` / `Chưa bật đăng nhập`).
  3. Thao tác nhanh trên từng dòng:
     - `Mail` (**Gửi email kích hoạt / đặt lại mật khẩu**): Sinh 1-time `reset_token` (hạn 24h) và gửi/mô phỏng email hướng dẫn vào Portal (xác nhận qua `<ConfirmDialog />`).
     - `Pencil` (**Sửa thông tin liên hệ / đổi mật khẩu**).
     - `Lock` / `Unlock` (**Khóa / Mở khóa tài khoản** qua `<ConfirmDialog />`).
  4. Ngăn trượt **Cấp tài khoản Portal mới**: Chọn Khách hàng (combobox tìm theo Tên/MST), nhập Họ tên, Chức vụ, Email đăng nhập, SĐT, bật `canLogin = true`, tùy chọn đặt mật khẩu ban đầu (hoặc để trống để khách dùng **Email OTP 6 số** ngay!).
- **Quy tắc Nghiệp vụ & Ngoại lệ (Business Rules & Edge Cases):**
  - `BR-2.4.1`: **Hỗ trợ Đa công ty (`Multi-company Contact`) & Đồng bộ mật khẩu (`BD-07`)**: 1 địa chỉ `email` **được phép** xuất hiện trên nhiều `customer_id` khác nhau (VD: IT Tổng công ty quản lý nhiều chi nhánh), nhưng **cấm trùng trong cùng 1 `customer_id`** (`UNIQUE (customer_id, lower(email))`). Khi đặt/đổi/reset mật khẩu, hệ thống **đồng bộ `password_hash` trên toàn bộ dòng `customer_contacts` có cùng `lower(email)`**.
  - `BR-2.4.2`: **Bảo mật mật khẩu & Token tuyệt đối**: Mật khẩu ban đầu băm `scrypt` 1 chiều; API tuyệt đối **không bao giờ** trả về `passwordHash`, `otpCodeHash`, `resetTokenHash`.
  - `BR-2.4.3`: **Không bắt buộc mật khẩu khi tạo mới**: Vì Cổng Khách hàng hỗ trợ đăng nhập bằng `Email OTP 6 số`, nhân viên CIC có thể cấp tài khoản chỉ với Email mà không cần tạo mật khẩu mặc định yếu.
  - `BR-2.4.4`: **Khóa tài khoản tức thì & không khóa oan Đa công ty**: Khi đăng nhập/gửi OTP, chỉ lọc trên các dòng `customer_contacts` có `is_active = true AND can_login = true` (còn ít nhất 1 công ty mở là cho vào màn chọn đơn vị); đồng thời mọi route `/api/portal/**` kiểm tra nhanh trạng thái active của cặp `(contactId, customerId)` để **thu hồi phiên tức thì** nếu vừa bị khóa.
  - `BR-2.4.5`: **Kế thừa Phạm vi dữ liệu (`Data Scope`)**: Danh sách `/admin/portal-accounts` bắt buộc lọc theo `Data Scope` (`all` / `unit` / `own`) thông qua bảng `customers` liên kết để Sale đơn vị A không nhìn thấy Email/SĐT đầu mối VIP của đơn vị B.
- **RBAC:** `super_admin`, `license_operator` (Xem + Cấp mới + Sửa + Khóa/Mở + Gửi link); `sales_viewer` (Chỉ xem trong phạm vi dữ liệu được gán).
- **Checklist E2E bắt buộc Mốc 2.4:** Lọc trạng thái & tìm kiếm → Mở Drawer cấp tài khoản mới → Thử trùng `(customerId, email)` bị chặn `400` → Tạo thành công tài khoản mới không cần mật khẩu (dùng OTP) → Bấm Khóa qua `<ConfirmDialog />` → Bấm Mở khóa → Bấm Gửi link kích hoạt → Kiểm tra Mobile `390px` & 0 lỗi Console.

---

## 5. Màn 5 — Hợp đồng / Đợt cấp Key (`/admin/contracts`) — *Mốc 2.5*
- **Bảng DB:** `cic_license.contracts` & `cic_license.contract_items` *(1 Hợp đồng có `1..N` dòng sản phẩm)*
- **Luồng chính & Tương tác:**
  1. Bảng hiển thị: *Số Hợp đồng + Ngày ký + tóm tắt sản phẩm*, *Khách hàng chính + MST*, *Tiến độ cấp Key* (`đã cấp / tổng mua` + thanh progress %; đổi màu cảnh báo nếu vượt số lượng theo `BD-02`), *Sale phụ trách + Email nhận cảnh báo*, *Trạng thái HĐ* (`Nháp` / `Đang thực hiện` / `Hoàn thành` / `Đã hủy`), *Thao tác*.
  2. Bộ lọc: Tìm kiếm (Số HĐ / Khách hàng / Sale), lọc Trạng thái HĐ, lọc Năm ký.
  3. Ngăn trượt **Tạo / Sửa Hợp đồng** (size `lg`):
     - *Phần 1 — Thông tin Hợp đồng*: `contractCode` (Số HĐ, duy nhất), `customerId` (**chỉ 01 Khách hàng chính** theo `BD-01`), `signedDate`, `contractStatus`, `leadUnit`, `saleOwnerName`, `saleOwnerEmail` (tự động điền sẵn từ hồ sơ Khách hàng khi chọn khách, vẫn cho sửa tay!), `note`.
     - *Phần 2 — Danh mục Sản phẩm mua*: Danh sách động thêm/xóa nhiều dòng sản phẩm (`productId` chọn từ `/admin/products` → tự điền `productNameSnapshot`, `vendorSupplier`, `deliveryMethod`, `version`, `licenseDurationLabel`, nhập `quantity > 0` và `warrantyInfo`).
- **Quy tắc Nghiệp vụ & Ngoại lệ (Business Rules & Edge Cases):**
  - `BR-2.5.1`: `contractCode` cắt khoảng trắng, **duy nhất toàn bảng**.
  - `BR-2.5.2`: Hợp đồng bắt buộc có **ít nhất 1 dòng `contract_items`** với `quantity >= 1`.
  - `BR-2.5.3`: **Snapshot chống lệch lịch sử**: Khi lưu dòng `contract_items`, lưu cứng `productNameSnapshot` để sau này dù tên sản phẩm ở `/admin/products` có đổi, Hợp đồng và Biên bản NĐ30 cũ vẫn giữ đúng tên sản phẩm đã ký.
  - `BR-2.5.4`: **Tự động gợi ý Sale phụ trách**: Khi chọn Khách hàng, tự điền `leadUnit`, `saleOwnerName`, `saleOwnerEmail` từ hồ sơ Khách hàng đó để giảm nhập liệu lặp.
  - `BR-2.5.5`: **Vòng đời Trạng thái Hợp đồng & Khóa dòng/Khách đã phát sinh Key**:
    - `draft` → `active` → `completed` (hoặc `cancelled`).
    - Không cho chuyển sang `cancelled` nếu Hợp đồng đã có Key thực tế đang hoạt động.
    - Trường `customerId` trên Hợp đồng chỉ cho phép đổi khi Hợp đồng **chưa phát sinh Key và chưa có Biên bản bàn giao** (`issuedCount === 0 && docsCount === 0`); khi đã phát sinh thì khóa cứng `readonly`.
    - Khi mở form Sửa Hợp đồng (`PATCH`), bất kỳ dòng `contract_items` nào đã phát sinh Key (`issuedCount > 0`) **bắt buộc khóa cứng `productId` và ẩn nút Xóa dòng**; chỉ cho sửa `quantity >= 1` hoặc `warrantyInfo` (nếu sửa giảm làm `quantity < issuedCount` thì áp dụng đúng luật cảnh báo cam `BD-02`, cấm gõ số `<= 0`).
  - `BR-2.5.6`: **Cảnh báo vượt số lượng theo từng dòng SKU (`BD-02`)**: Tiến độ cấp Key hiển thị tổng hợp trên bảng chính và chi tiết theo từng dòng `contract_items` trong Ngăn trượt; cảnh báo cam kích hoạt ngay khi bất kỳ dòng SKU nào có `issuedCount >= quantity`.
  - `BR-2.5.7`: **Nút thao tác 1-click `⚡ Nhập & Gán Key` trực tiếp trên từng Hợp đồng (`BD-19`)**: Mỗi dòng Hợp đồng ở trạng thái khác `cancelled` hiển thị nút **`Nhập & Gán Key`** (trên cả bảng Desktop lẫn thẻ Mobile với vai trò `super_admin` / `license_operator`), điều hướng thẳng sang `/admin/customer-keys?quickHandover=1&contractId=<id>`. Màn hình đích tự mở sẵn ngăn **`⚡ Bàn giao Key nhanh`**, điền sẵn Khách hàng, Hợp đồng, dòng `contract_items` đầu tiên chưa cấp đủ số lượng, ngày hết hạn và tự chọn nguồn cấp phù hợp (*Nhập thẳng Key hãng* cho gói thuê bao hoặc *Rút FIFO từ Kho dự trữ* cho bản quyền vĩnh viễn còn tồn kho).
- **RBAC:** `super_admin`, `license_operator` (CRUD & nút `Nhập & Gán Key`); `sales_viewer` (Chỉ xem trong phạm vi dữ liệu được gán, ẩn nút `Nhập & Gán Key`).
- **Checklist E2E bắt buộc Mốc 2.5:** Tạo HĐ thử không có dòng sản phẩm bị chặn → Thử trùng Số HĐ bị chặn → Chọn Khách hàng kiểm tra tự điền Sale → Thêm 2 dòng sản phẩm + xóa 1 dòng + lưu thành công → Sửa trạng thái HĐ & số lượng → Kiểm tra Mobile `390px` & 0 lỗi Console.
