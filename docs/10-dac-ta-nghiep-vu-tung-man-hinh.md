# 10. Đặc Tả Nghiệp Vụ Chi Tiết Từng Màn Hình (BA Functional & Business Logic Specification)

> [!IMPORTANT]
> **Mục đích tài liệu:** Đây là tài liệu BA gốc khóa chặt **quy tắc nghiệp vụ (Business Rules), luồng thao tác chính/phụ, ràng buộc dữ liệu, trạng thái chuyển đổi và ngoại lệ thực tế** cho từng màn hình trước khi lập trình. Mọi tên trường tham chiếu 1–1 theo `docs/02-data-model.md` (Mục 4) và `supabase/migrations/0001_init_cic_license_schema.sql`.

---

## 1. Sổ Quyết Định Nghiệp Vụ Cốt Lõi (Business Decisions Register)

| Mã | Chủ đề | Quyết định đã chốt với Chủ sản phẩm |
| :--- | :--- | :--- |
| **`BD-01`** | **Khách hàng trên Hợp đồng** | Mỗi Hợp đồng / Đợt cấp chỉ gắn **01 trường Khách hàng chính (`customer_id`)** là đơn vị thụ hưởng & quản lý Key trên Portal. Không làm rối form bằng trường Đại lý mua riêng *(cột `buyer_customer_id` trong SQL giữ `NULL` làm khớp nối dự phòng cho ERP sau này)*. |
| **`BD-02`** | **Cấp Key vượt số lượng Hợp đồng** | **Không chặn cứng**. Kiểm tra theo **từng dòng sản phẩm (`contract_item` / `product_id`)** (VD: HĐ mua 5 GstarCAD + 2 enjiCAD, cấp cái GstarCAD thứ 6 là cảnh báo ngay). Khi đạt/vượt số lượng, hiện **cảnh báo nổi bật màu cam** và **bắt buộc nhập lý do vào `admin_note`**, vẫn cho phép cấp để không kẹt vận hành. |
| **`BD-03`** | **Phân loại Khách hàng & Tra cứu MST** | Chia 3 loại `entity_type`: **`enterprise`** (Doanh nghiệp — bật nút *Tra cứu MST tự động*, timeout `3 giây`, lỗi/timeout tự rơi về nhập tay an toàn), **`state_agency`** (Cơ quan Nhà nước — nhập tay mã ĐVQHNS 7 số), **`individual`** (Cá nhân — nhập tay CCCD/SĐT). Cả 3 đều định danh duy nhất bằng `tax_code` đã chuẩn hóa (riêng MST chi nhánh 13 số ép 1 chuẩn duy nhất **`XXXXXXXXXX-XXX`**). |
| **`BD-04`** | **Phân quyền RBAC & Phạm vi dữ liệu** | Vai trò có thể tự định nghĩa tên & ma trận quyền về sau. Trước mắt trên mock & DB áp dụng chuẩn **3 cấp Phạm vi dữ liệu (Data Scope)** trên mọi màn liên quan Khách hàng/Hợp đồng/Portal/Key: `all` (*Toàn công ty*), `unit` (*Theo đơn vị `lead_unit`*), `own` (*Chỉ HĐ/Khách do mình phụ trách theo `sale_owner_email`*). |
| **`BD-05`** | **Không xóa cứng dữ liệu đã phát sinh** | Danh mục (`is_active`), Sản phẩm (`status: active/inactive`), Tài khoản Portal (`is_active`) chỉ dùng **ẩn/khóa mềm** để bảo toàn lịch sử bản quyền, hợp đồng và biên bản NĐ30 đã phát hành. |
| **`BD-06`** | **Cô lập tuyệt đối dữ liệu Khách hàng (Tenant Isolation)** | Mọi thao tác trên `/portal/**` và `/api/portal/**` chỉ lấy `customerId` từ phiên đăng nhập đã ký HMAC. Với Key có `is_cic_provided = true`, khách chỉ được sửa nhóm trường phân bổ nội bộ; tuyệt đối không xóa hoặc sửa thông tin gốc do CIC cấp. |
| **`BD-07`** | **Đa công ty Portal & Đồng bộ Mật khẩu** | Khi 1 `email` gắn với $\ge 2$ `customer_id` đang hoạt động, sau khi xác thực OTP/Mật khẩu hệ thống hiện màn **Chọn đơn vị làm việc** rồi ký `activeCustomerId` vào session (kèm nút **Chuyển đổi đơn vị** trên Header Portal). Mỗi khi đặt/đổi/reset mật khẩu, hệ thống **đồng bộ `password_hash` cho toàn bộ dòng `customer_contacts` cùng `lower(email)`** để tránh 1 email có 2 mật khẩu lệch nhau. |
| **`BD-08`** | **Chống tranh chấp `FIFO` & Tách SMTP khỏi Transaction** | Rút Key `FIFO` từ `cic_license.key_pool` dưới PostgreSQL bắt buộc khóa dòng bằng `FOR UPDATE SKIP LOCKED` (`WHERE product_id = $1 AND pool_status = 'in_stock' ORDER BY created_at ASC LIMIT $n`). Trong Wizard 1 chạm, DB Transaction chỉ ghi dữ liệu nghiệp vụ + `email_logs (status='pending')`; **gửi SMTP chạy sau khi Commit thành công** (lỗi mạng thì ghi `failed` để `Resend`, tuyệt đối không giữ lock DB hoặc rollback Key đã cấp). |
| **`BD-09`** | **Bất biến Pháp lý Văn bản NĐ 30** | Mọi `BBBG-CIC` / `GXN-CIC` khi phát hành đều **đóng băng toàn bộ JSON Snapshot** (tên pháp nhân, địa chỉ, đại diện ký, danh sách sản phẩm/Key tại thời điểm ký), không live-join. Nếu sau đó sửa thông tin khách hoặc đổi Key bảo hành và cần bản mới, bắt buộc **Thu hồi (`doc_status = 'revoked'` + lý do)** văn bản cũ và phát hành văn bản thay thế. |
| **`BD-10`** | **Thu hồi Key có điều kiện trả Kho** | Khi thu hồi Key cấp nhầm cho khách (`vendor_status = 'revoked'`): nếu Key có nguồn từ `key_pool` và **chưa từng kích hoạt (`vendor_status === 'initialized' && activated_at === null`)**, cho phép tùy chọn **Thu hồi & Trả lại Kho (`pool_status = 'in_stock'`, xóa `allocated_license_key_id`)**; nếu đã kích hoạt thì chỉ `revoked`, không trả về Kho. |
| **`BD-11`** | **Mốc tính ngày hết hạn (`fixed_months`)** | Mặc định cộng số tháng từ **Ngày bàn giao (`issued_at`)** theo thuật toán **kẹp ngày cuối tháng chuẩn lịch** (VD: `31/01 + 1 tháng = 28/02`), đồng thời luôn cho phép nhân viên sửa tay `expired_at` trước khi lưu. |
| **`BD-12`** | **Lập Biên bản theo từng đợt giao** | 1 Hợp đồng có thể bàn giao làm nhiều đợt; khi lập `BBBG-CIC` hoặc `GXN-CIC`, nhân viên **tick chọn đích danh các Key thuộc đợt bàn giao đó** (không ép gom toàn bộ Key của Hợp đồng vào 1 biên bản). |
| **`BD-13`** | **Định dạng xuất Văn bản NĐ 30** | Ưu tiên xuất **file Word `.docx` chuẩn A4 Nghị định 30** (để nhân sự dễ chỉnh câu chữ nếu chủ đầu tư yêu cầu sửa nhỏ trước khi đóng dấu) kết hợp **bản xem trước & In/Lưu PDF trực tiếp từ trình duyệt (`@page` chuẩn lề NĐ30, `Times New Roman`, đen tuyền)** — gọn, nhanh, không vỡ font tiếng Việt. |
| **`BD-14`** | **Bỏ phân hệ Báo cáo thừa** | Không làm phân hệ Báo cáo tổng hợp PDF riêng (web cũ không dùng); mọi nhu cầu trích xuất số liệu dùng nút **Xuất Excel/CSV 1 chạm** ngay trên từng màn hình danh sách. |

---

## 2. Đặc Tả Chi Tiết Phase 2 (5 Màn Hình Quản Trị Lõi)

### 2.1. Màn 1 — Danh mục Thuộc tính (`/admin/catalogs`) — *Đã hoàn thành Mốc 2.1*
- **Bảng DB:** `cic_license.license_catalogs`
- **Nghiệp vụ & Luật cốt lõi:**
  - `BR-2.1.1`: Quản lý động 5 nhóm thuộc tính qua 5 tab cố định (`vendor`, `software_category`, `license_type`, `duration_preset`, `delivery_method`).
  - `BR-2.1.2`: `code` tự động cắt khoảng trắng và viết HOA (`^[A-Za-z0-9_-]+$`), **duy nhất theo cặp `(catalog_type, code)`**.
  - `BR-2.1.3`: Riêng tab `duration_preset` có thêm trường `metaJson.months` (số nguyên dương `1..120`, để trống = Vĩnh viễn) dùng để tự động cộng hạn ở Phase 3.
  - `BR-2.1.4`: Chỉ ẩn/hiện mềm (`is_active`), xác nhận qua `<ConfirmDialog />`; mục bị ẩn không hiện trong dropdown tạo mới nhưng vẫn hiển thị nguyên vẹn trên dữ liệu cũ.
- **RBAC:** `super_admin`, `license_operator` (Xem + Thêm/Sửa/Ẩn-Hiện); `sales_viewer` (Chỉ xem).

---

### 2.2. Màn 2 — Sản phẩm Phần mềm & Download Hub (`/admin/products`) — *Mốc 2.2*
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
    - Nếu chọn `vendor_api` (*OpenAPI Hãng*): hiện nhãn giải thích qua `<InfoTooltip />` rằng hệ thống tự đối chiếu hạn thực tế từ API hãng (GstarCAD/enjiCAD).
  - `BR-2.2.3`: **Bảo mật URL Download Hub**: `installerUrl` và `guideUrl` nếu có nhập **bắt buộc bắt đầu bằng `https://`** (chặn `http://`, `javascript:`, link sai định dạng). Cho phép để trống (`null`).
  - `BR-2.2.4`: **Chống mất dữ liệu khi danh mục cũ bị ẩn**: Nếu sản phẩm đang gắn một `vendorName` đã bị tạm ẩn ở `/admin/catalogs`, khi mở form Sửa vẫn giữ giá trị cũ trong dropdown (kèm chú thích `(đã ẩn)`) để không làm trắng trường khi lưu.
- **RBAC:** `super_admin`, `license_operator` (Xem + Thêm/Sửa/Ẩn-Hiện); `sales_viewer` (Chỉ xem).
- **Checklist E2E bắt buộc Mốc 2.2:** Lọc theo hãng/cơ chế hạn → Mở Drawer tạo mới → Thử nhập URL `http://` bị chặn → Thử trùng SKU bị chặn → Tạo thành công kèm Download Hub `https://` → Sửa đổi sang `perpetual` (kiểm tra ẩn số tháng) → Tạm ngưng/Kích hoạt qua `<ConfirmDialog />` → Xác nhận Mobile `390px` & 0 lỗi Console.

---

### 2.3. Màn 3 — Danh sách Khách hàng, Auto-lookup MST & 360° (`/admin/customers`) — *Mốc 2.3*
- **Bảng DB:** `cic_license.customers` *(đủ 21 cột)*
- **Luồng chính & Tương tác:**
  1. Dải 4 thẻ KPI (Mobile `2×2`, Desktop `4×1`): *Tổng đơn vị*, *Đã bật Portal*, *Doanh nghiệp / Cơ quan NN*, *Đơn vị có Key sắp hạn* (tính từ dữ liệu thực).
  2. Bộ lọc: Tìm kiếm (Tên công ty / tên viết tắt / MST / địa chỉ / Sale), lọc `entityType` (`enterprise` / `state_agency` / `individual`), lọc `province`, lọc trạng thái Portal.
  3. **Ngăn trượt Thêm mới Khách hàng** & **Ngăn trượt Chi tiết 360° (3 Tab)**:
     - *Tab 1 — Thông tin pháp nhân*: `entityType`, `taxCode` + nút **Tra cứu MST tự động** (chỉ hiện/kích hoạt khi `entityType === 'enterprise'`), `companyName`, `shortName`, `province`, `address`, `representativeName`, `representativeTitle`, `phone`, `email`, `website`, `leadUnit`, `saleOwnerName`, `saleOwnerEmail`, `note`.
     - *Tab 2 — Bản quyền đang sở hữu*: Danh sách Key của khách (Phase 2 hiển thị trạng thái kết nối sẵn với Phase 3).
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

### 2.4. Màn 4 — Tài khoản Cổng Khách hàng (`/admin/portal-accounts`) — *Mốc 2.4*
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

### 2.5. Màn 5 — Hợp đồng / Đợt cấp Key (`/admin/contracts`) — *Mốc 2.5*
- **Bảng DB:** `cic_license.contracts` & `cic_license.contract_items` *(1 Hợp đồng có `1..N` dòng sản phẩm)*
- **Luồng chính & Tương tác:**
  1. Bảng hiển thị: *Số Hợp đồng + Ngày ký + tóm tắt sản phẩm*, *Khách hàng chính + MST*, *Tiến độ cấp Key* (`đã cấp / tổng mua` + thanh progress %; đổi màu cảnh báo nếu vượt số lượng theo `BD-02`), *Sale phụ trách + Email nhận cảnh báo*, *Trạng thái HĐ* (`Nháp` / `Đang thực hiện` / `Hoàn thành` / `Đã hủy`), *Thao tác*.
  2. Bộ lọc: Tìm kiếm (Số HĐ / Khách hàng / Sale), lọc Trạng thái HĐ, lọc Năm ký.
  3. Ngăn trượt **Tạo / Sửa Hợp đồng** (size `lg`):
     - *Phần 1 — Thông tin Hợp đồng*: `contractCode` (Số HĐ, duy nhất), `customerId` (**chỉ 01 Khách hàng chính** theo `BD-01`), `signedDate`, `contractStatus`, `leadUnit`, `saleOwnerName`, `saleOwnerEmail` (tự động điền sẵn từ hồ sơ Khách hàng khi chọn khách, vẫn cho sửa tay!), `note`.
     - *Phần 2 — Danh mục Sản phẩm mua (`contract_items`)*: Danh sách động thêm/xóa nhiều dòng sản phẩm (`productId` chọn từ `/admin/products` → tự điền `productNameSnapshot`, `vendorSupplier`, `deliveryMethod`, `version`, `licenseDurationLabel`, nhập `quantity > 0` và `warrantyInfo`).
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
- **RBAC:** `super_admin`, `license_operator` (CRUD); `sales_viewer` (Chỉ xem trong phạm vi dữ liệu được gán).
- **Checklist E2E bắt buộc Mốc 2.5:** Tạo HĐ thử không có dòng sản phẩm bị chặn → Thử trùng Số HĐ bị chặn → Chọn Khách hàng kiểm tra tự điền Sale → Thêm 2 dòng sản phẩm + xóa 1 dòng + lưu thành công → Sửa trạng thái HĐ & số lượng → Kiểm tra Mobile `390px` & 0 lỗi Console.

---

## 3. Đặc Tả Nghiệp Vụ Chi Tiết Phase 3 (Kho Keys, Cấp Key, Wizard 1 Chạm & Văn Bản NĐ 30)

### 3.1. Màn 1 Phase 3 — Kho dữ liệu Keys (`/admin/key-pool`) — *Mốc 3.1*
- **Bảng DB:** `cic_license.key_pool` *(khớp 100% Mục 4.6 trong `docs/02-data-model.md`)*
- **Luồng chính:**
  1. Bảng hiển thị: *Mã License Key*, *Sản phẩm / Phiên bản*, *Trạng thái Kho* (`Trong kho` / `Đã xuất cấp` / `Đã hủy`), *Người nhập & Ngày nhập*, *Thông tin xuất cấp* (nếu đã cấp), *Thao tác* (Xuất cấp nhanh, Sửa ghi chú, Hủy khỏi kho `retired`).
  2. Dải KPI nhỏ gọn (`Trong kho sẵn sàng`, `Đã xuất cấp`, `Tổng theo sản phẩm` giúp nhân viên nhìn phát biết còn bao nhiêu Key GstarCAD/enjiCAD để cấp!).
  3. Ngăn trượt **`Smart Paste` / Nhập lô Key vào kho (2 bước)**:
     - *Bước 1 (Dán & Kiểm tra — Dry-Run Preview)*: Chọn Sản phẩm, Phiên bản, Kiểu License, dán danh sách Key từ Excel/Zalo/PDF (`Ctrl+V`). Hệ thống gọi `POST /api/admin/key-pool/preview` trả về bảng phân loại từng dòng: **Hợp lệ** / **Trùng nội bộ trong lô (`in-batch duplicate`)** / **Đã tồn tại trong Kho hoặc Key KH** / **Cảnh báo dính dấu tiếng Việt hoặc ký tự lạ**.
     - *Bước 2 (Ghi nguyên tử — Atomic Commit)*: Chỉ cho bấm **Nhập X Key hợp lệ vào kho** khi có $\ge 1$ dòng hợp lệ; ghi toàn bộ trong 1 Transaction.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.1.1`: Mọi `key_code` đi qua `sanitizeLicenseKey()` (khử `[\u200B-\u200D\uFEFF\u00A0]`, cắt khoảng trắng & dấu ngoặc kép thừa, bỏ qua dòng trống).
  - `BR-3.1.2`: **Cấm trùng toàn cục**: `key_code` trong `key_pool` không được trùng với bất kỳ bản ghi nào trong `key_pool` **và** không được trùng với bất kỳ bản ghi `license_keys (is_cic_provided = true)` nào đang hoạt động.
  - `BR-3.1.3`: **Xuất cấp `FIFO` chống tranh chấp (`BD-08`)**: Khi rút `N` Key cho sản phẩm `P`, lấy theo `created_at ASC` với `pool_status = 'in_stock'` (dưới PostgreSQL dùng `FOR UPDATE SKIP LOCKED`). Nếu số Key tồn kho `< N`, báo rõ còn bao nhiêu Key sẵn sàng, không xuất thiếu âm thầm.
  - `BR-3.1.4`: Key đã `allocated` không cho xóa/sửa `key_code` từ Kho; chỉ quay lại `in_stock` qua luồng Thu hồi & Trả lại Kho có điều kiện (`BD-10`).
- **RBAC:** `super_admin`, `license_operator` (Toàn quyền nhập/xuất/hủy); `sales_viewer` (Chỉ xem số lượng tồn kho, che chuỗi `key_code` thật).
- **Checklist E2E Mốc 3.1:** Dán lô có dòng trống + trùng nội bộ + trùng DB → kiểm tra Preview báo đúng từng lỗi → Commit dòng hợp lệ → lọc theo sản phẩm & trạng thái → Hủy mềm (`retired`) 1 Key chưa cấp qua `<ConfirmDialog />` → Kiểm tra Desktop & Mobile.

---

### 3.2. Màn 2 Phase 3 — Danh sách Key Khách hàng (`/admin/customer-keys`) — *Mốc 3.2*
- **Bảng DB:** `cic_license.license_keys` *(chỉ quản lý nhóm `is_cic_provided = true` trên Admin; khớp Mục 4.7)*
- **Luồng chính:**
  1. Bộ lọc đa chiều: Tìm theo Mã Key / Tên công ty / MST / Tên máy / MAC / Người dùng cuối, lọc Sản phẩm, lọc Trạng thái bản quyền (`initialized`, `activated`, `expiring_soon`, `expired`, `revoked`), lọc Hợp đồng.
  2. Nút **`⚡ Bàn giao Key nhanh`** (mở Wizard Mốc 3.3), nút **`+ Cấp Key lẻ / Nhập lô`** (hỗ trợ dán tay hoặc rút `FIFO` từ Kho), nút **`Xuất Excel`**.
  3. Ngăn trượt **Chi tiết Key (2 Tab)**:
     - *Tab 1 — Thông tin bản quyền & Phân bổ máy*: Sửa ghi chú, ngày hết hạn, trạng thái, xem phân bổ máy do IT khách điền (`pcName`, `macAddress`, `endUserName`, `department`) và nút **Thu hồi Key** (kèm checkbox *"Trả về lại Kho Keys"* chỉ bật khi Key xuất từ Kho và `vendorStatus === 'initialized' && activatedAt === null` theo `BD-10`).
     - *Tab 2 — Lịch sử kiểm tra OpenAPI hãng*: Sẵn khung kết nối Phase 5.
- **Quy tắc Nghiệp vụ & Ngoại lệ:**
  - `BR-3.2.1`: **Tính hạn tự động (`BD-11`)**: Với sản phẩm `fixed_months`, mặc định tính `expiredAt = addMonthsClamped(issuedAt, defaultDurationMonths)` (VD `31/01 + 1 tháng = 28/02`); với `perpetual` mặc định `expiredAt = null`. Nhân viên luôn được sửa tay `expiredAt` trước khi lưu.
  - `BR-3.2.2`: **Cảnh báo vượt số lượng theo từng dòng SKU (`BD-02`)**: Nếu cấp gắn vào Hợp đồng mà `issuedCount + newCount > item.quantity` của SKU đó, UI hiện banner cảnh báo cam và **bắt buộc nhập lý do vào `adminNote`** mới cho lưu.
  - `BR-3.2.3`: **Cập nhật đồng bộ `contract_items.issuedCount`**: Khi cấp mới thành công thì tăng `issuedCount`; khi Thu hồi (`revoked`) thì giảm `issuedCount` của dòng hợp đồng tương ứng.
  - `BR-3.2.4`: **Chống trùng `key_code`**: Cấm cấp 2 bản ghi `is_cic_provided = true` cùng `key_code` (trừ trường hợp bản ghi cũ đã `revoked` và trả lại kho để cấp cho khách mới).
- **RBAC:** `super_admin`, `license_operator` (CRUD & Thu hồi); `sales_viewer` (Chỉ xem trong phạm vi Data Scope).
- **Checklist E2E Mốc 3.2:** Cấp Key mới từ Kho `FIFO` → Kiểm tra số lượng tồn kho giảm & tiến độ Hợp đồng tăng → Thử cấp vượt số lượng HĐ xác nhận bắt buộc nhập lý do `adminNote` → Mở Ngăn trượt Chi tiết → Thu hồi & Trả lại Kho Key chưa kích hoạt → Kiểm tra Kho tăng lại +1 & HĐ giảm -1 → Kiểm tra Desktop & Mobile.

---

### 3.3. Tiện ích Trọng tâm — `⚡ Bàn giao Key nhanh` (1-Click Smart Handover Wizard) — *Mốc 3.3*
- **Mục tiêu:** Thay vì mở 4–5 màn hình rời rạc, nhân viên CIC hoàn tất toàn bộ quy trình bàn giao trong **01 Ngăn trượt duy nhất (< 60 giây)**:
  1. **Chọn / Tạo nhanh Khách hàng**: Chọn khách sẵn có hoặc gõ MST → bấm `Tra cứu MST tự động` tạo nhanh.
  2. **Chọn / Tạo nhanh Hợp đồng**: Chọn HĐ sẵn có hoặc gõ Số HĐ mới (tự điền Sale từ khách).
  3. **Chọn Sản phẩm & Nguồn Key**: Chọn *Rút `FIFO` từ Kho (nhập số lượng)* hoặc *Dán `Smart Paste` Key trực tiếp*; tự tính `expiredAt` theo `BD-11`.
  4. **Tùy chọn Cổng Portal & Biên bản NĐ30**:
     - Checkbox *Bật/Cấp tài khoản Portal* (nhập Email IT): **Tuyệt đối không reset mật khẩu** nếu email đã có tài khoản đang hoạt động (`BR-3.3.2`).
     - Checkbox *Tự động phát hành Biên bản bàn giao (`BBBG-CIC`) ngay* (chọn chế độ hiện Key `masked` / `full`).
- **Quy tắc Transaction & Ngoại lệ (`BD-08`):**
  - `BR-3.3.1`: DB Transaction chỉ thực hiện các thao tác dữ liệu nguyên tử *(Khách + HĐ + Rút/Ghi Key + Contact Portal + Sinh `handover_documents` + Ghi `email_logs pending`)*.
  - `BR-3.3.2`: **Bảo vệ tài khoản khách cũ**: Nếu email IT đã tồn tại trên đơn vị đó, chỉ đảm bảo `canLogin = true, isActive = true`, **cấm ghi đè `password_hash`**.
  - `BR-3.3.3`: Gửi Email thông báo chạy **sau khi Commit thành công** (lỗi SMTP không bao giờ làm rollback Key vừa cấp).
- **Checklist E2E Mốc 3.3:** Bấm nút `⚡ Bàn giao Key nhanh` trên Header → Chọn Khách + HĐ + Rút 2 Key FIFO từ Kho + Tích phát hành Biên bản NĐ30 → Lưu thành công → Xác nhận Key xuất hiện ở `/admin/customer-keys`, Kho giảm 2, Biên bản xuất hiện ở `/admin/handover-docs`.

---

### 3.4. Màn 3 Phase 3 — Biên bản & Giấy xác nhận NĐ 30 (`/admin/handover-docs`) & QR Công khai (`/verify/[code]`) — *Mốc 3.4*
- **Bảng DB:** `cic_license.handover_documents` *(khớp Mục 4.8 & đặc tả đầy đủ tại `docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`)*
- **Luồng chính:**
  1. Danh sách toàn bộ văn bản đã phát hành (`BBBG-CIC` & `GXN-CIC`), lọc theo Loại văn bản, Trạng thái (`Đã phát hành` / `Đã thu hồi`), tìm theo Số văn bản / Khách hàng / Hợp đồng.
  2. Ngăn trượt **Lập Văn bản mới**:
     - Chọn Loại (`Biên bản bàn giao 2 bên` hoặc `Giấy xác nhận bản quyền đấu thầu`).
     - Chọn Khách hàng & Hợp đồng → **Tick chọn đích danh các Key thuộc đợt bàn giao** (`BD-12`).
     - Chọn chế độ hiện Key: `BBBG-CIC` cho phép `masked` (mặc định) hoặc `full`; **`GXN-CIC` ép cứng `summary_only` (cấm in mã Key thật)**.
     - Tự động sinh `docNumber` chuẩn NĐ30 (`01/2026/BBBG-CIC` hoặc `01/2026/GXN-CIC` qua `src/lib/nd30-format.ts`) và `verificationCode` ngẫu nhiên độ entropy cao (`CIC-2026-XXXXXXXX`).
  3. **Xem trước chuẩn A4 NĐ 30, In/Lưu PDF & Tải Word `.docx` (`BD-13`)**:
     - Bản xem trước đúng lề A4 (`Trên 20mm, Dưới 20mm, Trái 30mm, Phải 15mm`), font `Times New Roman`, mực đen `#000000`, Quốc hiệu – Tiêu ngữ 2 cột `42%–58%`, đánh số trang từ trang 2, khối chữ ký chống đứt trang, gắn mã QR trỏ tới `/verify/[code]`.
     - Nút **Tải Word (`.docx`)** & nút **In / Lưu PDF (`window.print()` chuẩn `@page A4`)**.
  4. **Thu hồi văn bản (`BD-09`)**: Bấm Thu hồi → `<ConfirmDialog />` bắt buộc nhập lý do (`revokedReason`) → chuyển `docStatus = 'revoked'` (giữ nguyên Snapshot lịch sử).
  5. **Trang Xác thực QR Công khai (`/verify/[code]` & `GET /api/public/verify/[code]`)**:
     - Không cần đăng nhập; gắn Rate Limit theo IP (`20–30 req/phút`).
     - Nếu `issued`: hiện thẻ xác thực xanh lá (*Đơn vị thụ hưởng, MST, Số HĐ, Chủng loại phần mềm, Số lượng, Thời hạn*).
     - Nếu `revoked`: **không trả 404**, hiện băng rôn cảnh báo đỏ *"Văn bản này đã bị thu hồi / hủy bỏ hiệu lực"* kèm lý do & thời điểm thu hồi.
     - **Tuyệt đối không trả về** `keyCode`, `macAddress`, `pcName`, `endUserEmail`, `endUserPhone` hay giá trị tiền.
- **Checklist E2E Mốc 3.4:** Lập `BBBG-CIC` chọn đích danh 2 Key → Mở bản xem trước A4 kiểm tra thể thức NĐ30 → Tải `.docx` thành công → Mở `/verify/[code]` xác nhận hiện xanh & **0 lộ `keyCode`** → Quay lại bấm Thu hồi kèm lý do → Mở lại `/verify/[code]` xác nhận hiện băng rôn đỏ *"Đã thu hồi"* → Lập `GXN-CIC` xác nhận ép `summary_only` không hiện mã Key → Kiểm tra Desktop & Mobile.

---

## 4. Đặc Tả Khung Nghiệp Vụ Phase 4 (Cổng IT Khách Hàng `qlkh.cic.com.vn`)
- **Chuyển đổi đơn vị (`Tenant Switcher`)**: Với tài khoản IT quản trị đa công ty (`BD-07`), Header Portal hiển thị nút chuyển nhanh đơn vị đang làm việc và cấp lại cookie session gắn `activeCustomerId` mới.
- **`/portal` (Tổng quan Khách hàng — 4 khối thực dụng)**:
  1. Dải 4 KPI bấm lọc thẳng (*Tổng bản quyền*, *Chưa phân bổ / Thiếu thông tin máy*, *Sắp hết hạn ≤ 30 ngày*, *Yêu cầu hỗ trợ đang mở*).
  2. 2 bảng gọn *"Cần xử lý ngay"*: *Bản quyền sắp hết hạn* (nút Yêu cầu gia hạn) & *Key trống chưa khai báo máy* (nút Gán máy / Copy link tự khai báo).
  3. **Download Hub Mini**: Chỉ hiển thị đúng phần mềm đơn vị đang sở hữu kèm nút *Tải bộ cài* & *HDSD*.
  4. **Hồ sơ pháp lý & Đầu mối CIC**: Tải lại Biên bản/Giấy xác nhận gần nhất + thông tin Sale/Kỹ thuật CIC phụ trách.
- **`/portal/cic-keys`**: Khóa cứng toàn bộ trường gốc (`is_cic_provided = true`), cho phép sửa nhanh tại chỗ (`Inline Edit`) nhóm trường phân bổ (`usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote`), tạo link Self-Checkin và **Xuất/Nhập Excel phân bổ máy**:
  - Giới hạn tối đa `2.000 dòng/lần`; khớp dòng theo **`key_code` trong phạm vi `session.customerId`**, **tự động bỏ qua** mọi cột gốc do CIC cấp và **chặn báo lỗi ngay ở bước `Dry-Run Preview`** nếu file chứa `key_code` lạ không thuộc công ty đang đăng nhập hoặc có 2 dòng trùng `key_code` trong cùng file.
- **`/checkin/[token]`**: Phạm vi đúng 01 Key, hạn 7 ngày, SHA-256 token hash, gắn Rate Limit theo IP (`20–30 req/phút`) và **đốt token nguyên tử bằng 1 câu SQL** (`UPDATE ... SET checkin_token_hash = NULL WHERE checkin_token_hash = $1 AND checkin_expires_at > NOW() AND vendor_status <> 'revoked' RETURNING id`; `rowCount = 0` báo lịch sự *"Link khai báo đã được sử dụng hoặc hết hiệu lực"*). Nếu kỹ sư lỡ gõ nhầm sau khi gửi, IT sửa bằng `Inline Edit` trên `/portal/cic-keys` hoặc tạo link Check-in mới.
- **`/portal/internal-keys` & `/portal/support`**: Toàn quyền CRUD phần mềm mua ngoài (`is_cic_provided = false`); tạo & theo dõi ticket đổi máy/gia hạn gắn trực tiếp với từng Key.

---

## 5. Đặc Tả Khung Nghiệp Vụ Phase 5 (Dashboard, OpenAPI, Email Tự Động & PostgreSQL)
- **`/admin` (Dashboard điều hành)**: 5 KPI + dải trạng thái Vòng đời Key + biểu đồ `Recharts` (cột cam `#f97316`, đường cyan/hồng) + top Key sắp hạn.
- **OpenAPI GstarCAD/enjiCAD**: Check trực tiếp từng Key & Worker quét định kỳ, lưu full payload vào `key_check_logs`. **Chỉ cập nhật `expired_at` từ API hãng khi hãng trả về ngày hạn hợp lệ (khác `null`)** — không lấy `null` đè mất ngày hạn hợp đồng dự kiến đối với Key chưa kích hoạt trên máy trạm.
- **Email tự động (`/admin/email-templates`, `/admin/alert-rules`, `/admin/email-logs`)**: Digest gom theo khách hàng + tự gửi thông báo cho `sale_owner_email`, cho phép `Resend` khi lỗi SMTP.
- **PostgreSQL (`cic_license`) & Migrate `:8080`**: Triển khai đầy đủ `db.repo.ts` cô lập 100% trong `cic_license.*` và script chuyển đổi dữ liệu cũ không mất mát.
