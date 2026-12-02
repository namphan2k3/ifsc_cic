# Đặc Tả Nghiệp Vụ Phase 4 — Cổng IT Khách Hàng (`qlkh.cic.com.vn`)

> [!IMPORTANT]
> - **Trạng thái:** 🟢 **ĐÃ CHỐT ĐẶC TẢ BA CHI TIẾT** — Bao quát đủ 4 mốc (`4.1 → 4.4`), mọi ngoại lệ bảo mật đa khách hàng (`Tenant Isolation`), phân quyền động theo capability (`BD-04`), và đồng bộ Mock $\leftrightarrow$ PostgreSQL (`BD-15`). Sẵn sàng dựng HTML Prototype duyệt giao diện trước khi lập trình tuần tự từng mốc.
> - **Tài liệu gốc dùng chung:** Xem Sổ Quyết Định Nghiệp Vụ (`BD-04`, `BD-06`, `BD-07`, `BD-14`, `BD-15`) tại [`docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`](../10-dac-ta-nghiep-vu-tung-man-hinh.md).
> - **Ánh xạ dữ liệu 1–1 (`4.7 license_keys`, `4.9 support_requests`):** [`docs/02-data-model.md`](../02-data-model.md).
> - **Quy chuẩn 8 Tiện ích vận hành:** [`docs/09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md`](../09-dac-ta-tien-ich-va-bieu-mau-nha-nuoc.md).
> - **Phạm vi đã cắt bỏ (`DROP-01` / `BD-14`):** Không làm phân hệ Báo cáo PDF kiểm kê riêng; mọi nhu cầu xuất dữ liệu dùng nút **Xuất Excel/CSV 1 chạm** ngay trên từng bảng danh sách.

---

## 1. Mốc 4.1 — Middleware Tách Domain, Tenant Switcher, Tổng Quan (`/portal`) & Hồ Sơ (`/portal/profile`)

### 1.1. Middleware ánh xạ tên miền (`src/middleware.ts`)
- Đọc biến môi trường tùy chọn `PORTAL_HOSTNAME` (ví dụ `qlkh.cic.com.vn` khi deploy Production; để trống ở môi trường dev localhost để truy cập cả `/admin` và `/portal` bình thường).
- Chuẩn hóa host từ `x-forwarded-host ?? host` (chạy ổn định sau Nginx/Cloudflare) và **bỏ hậu tố `:port`** trước khi so khớp không phân biệt hoa/thường với `PORTAL_HOSTNAME`.
- Khi request khớp `PORTAL_HOSTNAME`:
  - **Allowlist chặt cho nhánh API (`Zero Admin Leak`)**: chỉ cho phép đi qua `/api/portal/**` và `/api/public/**`; **mọi đường dẫn `/api/**` khác** (kể cả `/api/admin/**`, `/api/auth/**` nếu có) trả cứng **`404 JSON`** (`{ "error": "Not Found" }`), tuyệt đối không redirect HTML.
  - **Chặn cứng giao diện Admin**: mọi `/admin` và `/admin/**` trả `404` hoặc chuyển hướng về `/`.
  - **Chuẩn hóa URL sạch 100% (chống lệch `/portal/...` trên thanh địa chỉ)**: nếu người dùng truy cập trực tiếp `/portal` hoặc `/portal/**` trên `PORTAL_HOSTNAME` $\rightarrow$ `308 Permanent Redirect` về đường dẫn ngắn tương ứng (`/`, `/cic-keys`, `/internal-keys`, `/support`, `/profile`, `/login`). Dùng chung helper `portalHref(path)` cho các thẻ `<Link>` để thanh địa chỉ đồng nhất.
  - Rewrite nội bộ các đường dẫn ngắn (`/` $\rightarrow$ `/portal`, `/login` $\rightarrow$ `/portal/login`, `/cic-keys` $\rightarrow$ `/portal/cic-keys`, `/internal-keys` $\rightarrow$ `/portal/internal-keys`, `/support` $\rightarrow$ `/portal/support`, `/profile` $\rightarrow$ `/portal/profile`); giữ nguyên `/_next/**`, `/images/**`, `/verify/**`, `/checkin/**`.

### 1.2. Phiên Đăng nhập, Thu hồi Tức thì & Chuyển Đơn vị (`Tenant Switcher` — `BD-07`, `BR-2.4.4`)
- **`BR-4.1.1` — Mở rộng `PortalSessionPayload` & Kiểm tra trạng thái sống (`Live Revocation Check`)**:
  - Bổ sung `email` vào `PortalSessionPayload` *(tương thích ngược: nếu cookie cũ chưa có `email`, tự tra từ `sub` trong `customer_contacts`)*.
  - Trong `requirePortalSession(request)` và `ProtectedPortalLayout`: sau khi xác thực chữ ký HMAC, **kiểm tra live cả bản ghi `customer_contacts` (`sub`) VÀ hồ sơ `customers` (`customerId`)** phải tồn tại và thỏa `contact.isActive === true && contact.canLogin === true`. Nếu Admin CIC vừa khóa tài khoản hoặc tắt đơn vị đó $\rightarrow$ xóa cookie `cic_lms_portal_session` và trả `401` / chuyển về `/portal/login?reason=locked` ngay lập tức (không chờ cookie 7 ngày hết hạn).
- **`BR-4.1.2` — Chuyển đổi đơn vị & Chống ghi nhầm đa Tab (`Multi-Tab Tenant Guard`)**:
  - Với email đầu mối IT được cấp quyền ở $\ge 2$ pháp nhân đang hoạt động (VD: `it.group@evnspc.vn` quản trị cả PC Tiền Giang & PC Bình Thuận), Sidebar & Header của `PortalAppShell` hiển thị menu **Chuyển đổi đơn vị**.
  - `POST /api/portal/auth/switch-company` nhận `{ customerId }`, xác minh `lower(email)` hiện tại có bản ghi `customer_contacts` đang `isActive && canLogin` gắn với `customerId` đó $\rightarrow$ ký cấp lại cookie session mới với `sub`, `customerId`, `companyName`, `taxCode` mới. Cấm chuyển sang bất kỳ `customerId` nào không thuộc email đó.
  - **Chống ghi nhầm Công ty khi mở 2 Tab cùng lúc**: Mọi thao tác ghi (`POST`, `PATCH`, `DELETE`) trên `/api/portal/**` (trừ `/api/portal/auth/**`) **bắt buộc gửi kèm header `x-portal-customer-id`** lấy từ `session.customerId` đang hiển thị trên tab đó. Server đối chiếu `headerCustomerId === session.customerId`; nếu lệch $\rightarrow$ chặn ngay **`409 Conflict`** (*"Đơn vị làm việc vừa được chuyển đổi ở tab khác, trang sẽ tự tải lại"*). Đồng thời khi đổi đơn vị thành công, client phát sự kiện qua **`BroadcastChannel("cic-portal-tenant")`** để mọi tab Portal khác tự động tải lại đúng đơn vị mới.

### 1.3. Trang Tổng quan Bản quyền (`/portal`) — 4 khối thực dụng
1. **Dải 4 thẻ KPI bấm lọc thẳng** (nền sáng chuẩn `CIC ERP`, font `Roboto` `tabular-nums`):
   - *Bản quyền CIC đang hiệu lực* (`effectiveStatus !== 'revoked'`) $\rightarrow$ bấm mở `/portal/cic-keys`.
   - *Chưa khai báo máy trạm* (`!pcName && effectiveStatus !== 'revoked'`) $\rightarrow$ bấm mở `/portal/cic-keys?unassigned=1`.
   - *Sắp hết hạn ($\le 30$ ngày)* (`effectiveStatus === 'expiring_soon'`) $\rightarrow$ bấm mở `/portal/cic-keys?status=expiring_soon`.
   - *Yêu cầu hỗ trợ đang mở* (`status IN ('open', 'processing')`) $\rightarrow$ bấm mở `/portal/support`.
   - **`BR-4.1.5` — Đồng nhất trạng thái hiển thị thực tế (`computeEffectiveVendorStatus`)**: Dùng chung duy nhất 01 hàm thuần `computeEffectiveVendorStatus(vendorStatus, expiredAt, now)` cho cả 4 thẻ KPI lẫn bộ lọc bảng trên `/portal/cic-keys` và `/admin/customer-keys` (nếu `vendorStatus !== 'revoked'` và `expiredAt < now` $\rightarrow$ `'expired'`; nếu `0 <= expiredAt - now <= siteConfig.defaults.expiringSoonThresholdDays` (`30 ngày`) $\rightarrow$ `'expiring_soon'`). Tuyệt đối không để xảy ra lệch số giữa thẻ KPI và danh sách khi bấm lọc!
2. **2 bảng ngắn "Cần xử lý ngay" (mỗi bảng tối đa 5 dòng ưu tiên)**:
   - *Bản quyền sắp hết hạn / Đã hết hạn*: kèm nút 1 chạm **`Yêu cầu gia hạn`** (chuyển thẳng `/portal/support?new=1&type=renewal_quote&keyId=...`).
   - *Key trống chưa gán máy*: kèm nút 1 chạm **`Gán máy`** và **`Tạo link giao máy`**.
3. **Download & Setup Hub Mini**:
   - Chỉ hiển thị đúng tập **Sản phẩm duy nhất (`DISTINCT productId`)** mà đơn vị đang sở hữu từ CIC (chỉ tính Key chưa bị thu hồi).
   - Mỗi sản phẩm có nút **`Tải bộ cài`** (`installerUrl`), **`Hướng dẫn kích hoạt`** (`guideUrl`) và tooltip `ⓘ` hiển thị **`deactivationNote`** (lưu ý nhả bản quyền trước khi cài lại Windows / đổi máy).
4. **Hồ sơ Pháp lý NĐ 30 & Đầu mối CIC**:
   - Danh sách các văn bản `BBBG-CIC` / `GXN-CIC` có **`docStatus === 'issued'`** thuộc đúng `session.customerId`, kèm nút **`Tải Word (.docx)`** qua endpoint riêng **`GET /api/portal/handover-docs/[id]/docx`** và link **`Xác thực QR`** (`/verify/[code]`).
   - **`BR-4.1.3` — Cô lập tuyệt đối tải Biên bản trên Portal**: `GET /api/portal/handover-docs/[id]/docx` bắt buộc gọi `requirePortalSession` và kiểm tra cứng `doc.customerId === session.customerId && doc.docStatus === 'issued'` (trả `404` với văn bản của đơn vị khác, bản nháp hoặc bản đã thu hồi).
   - Hiển thị thông tin Sale/Kỹ thuật CIC phụ trách (`customer.saleOwnerName`, `saleOwnerEmail`, hotline từ `siteConfig.contact.hotline`).

### 1.4. Trang Hồ sơ Tài khoản (`/portal/profile`)
- **Khối 1 — Thông tin Pháp nhân Đơn vị (chỉ đọc)**: Tên đơn vị, MST/ĐVQHNS, Địa chỉ trụ sở, Đại diện ký NĐ 30 (kèm gợi ý gửi yêu cầu hỗ trợ CIC nếu đơn vị thay đổi thông tin pháp nhân).
- **Khối 2 — Thông tin Đầu mối Đăng nhập**: Cho phép sửa `Họ tên`, `Chức vụ`, `Số điện thoại` qua `PATCH /api/portal/profile` (khóa chỉ đọc trường `email` đăng nhập).
- **Khối 3 — Đổi mật khẩu (`POST /api/portal/profile/change-password`)**:
  - **`BR-4.1.4`**: Nếu tài khoản đã có `passwordHash`, bắt buộc xác minh đúng *Mật khẩu hiện tại*; nếu tài khoản mới chỉ đăng nhập bằng OTP 6 số và chưa từng đặt mật khẩu (`passwordHash === null`), cho phép đặt mật khẩu mới ($\ge 8$ ký tự) trực tiếp.
  - Sau khi băm `scrypt`, tự động gọi `syncPasswordHashByEmail()` để đồng bộ mật khẩu trên toàn bộ `customer_contacts` cùng `lower(email)` (`BD-07`).

---

## 2. Mốc 4.2 — Bản Quyền CIC Cung Cấp (`/portal/cic-keys`)

### 2.1. Luồng chính & Tiện ích thực chiến
- **Bộ lọc đa chiều**: Tìm theo Mã Key / Sản phẩm / Hợp đồng / Tên máy / MAC / Người dùng / Phòng ban; lọc Sản phẩm, lọc Trạng thái bản quyền chuẩn **`BD-16`** (chỉ gồm đúng 4 trạng thái pháp lý tự tính theo ngày: **`Đang hiệu lực`** *(xanh lá)*, **`Sắp hết hạn`** *(vàng)*, **`Đã hết hạn`** *(xám)*, **`Đã thu hồi`** *(đỏ — ẩn khỏi chế độ mặc định)* — xóa hẳn `Chưa kích hoạt` / `Đang hoạt động` tránh mâu thuẫn ngày hạn & trùng lặp cột máy), lọc Trạng thái phân bổ (`Mọi phân bổ máy`, `Chưa gán máy`, `Đã gán máy`, `Bảo trì / Đổi máy`).
- **Tiện ích trên thanh công cụ**:
  - Công tắc **`Sửa nhanh trên bảng (Inline Edit)`** trên Desktop (`>= 768px`): 8 cột phân bổ nội bộ chuyển sang chế độ nhập trực tiếp, hỗ trợ `Tab` chuyển cột, `Enter` lưu dòng (`PATCH /api/portal/cic-keys/[id]`), phản hồi dấu lưu gọn nhẹ mà không nhảy trang. Trên Mobile `< 768px`, mỗi thẻ Key có nút **`Cập nhật máy`** mở `<SlideOverPanel />`.
  - Nút **`Xuất Excel/CSV`** (xuất đúng tập đang lọc với UTF-8 BOM — khách có thể tải về điền hàng loạt cột Tên máy/MAC/Người dùng rồi nhập ngược lên!).
  - Nút **`Nhập Excel phân bổ máy`** (mở `<SlideOverPanel />` 2 bước `Dry-Run Preview → Atomic Commit`, hỗ trợ tải file `.csv`/`.xlsx` hoặc dán trực tiếp vùng bảng từ Excel).
  - Nút **`Tạo link hàng loạt`** (khi tick chọn $\ge 1$ Key chưa thu hồi) để sinh nhanh bảng danh sách link Self-Checkin riêng cho từng kỹ sư.
- **Thao tác trên từng dòng Key**: Copy mã Key, Tải bộ cài & HDSD (từ `products`), Tạo/Thu hồi **Link giao máy (`/checkin/[token]`)**, Gửi **Yêu cầu Đổi máy / Gia hạn**, Xem chi tiết 360° Key.

### 2.2. Quy tắc Nghiệp vụ & Bảo mật (`BR-4.2.*`)
- **`BR-4.2.1` — Xử lý Key đã bị CIC thu hồi (`vendorStatus === 'revoked'`)**:
  - **Ẩn khỏi danh sách mặc định** (mặc định bộ lọc chỉ hiển thị các Key còn hiệu lực `vendorStatus !== 'revoked'`).
  - Khi IT chủ động chọn bộ lọc **`Đã thu hồi`** để tra cứu lịch sử: **bắt buộc che chuỗi `keyCode` (`maskLicenseKeyForDocument`, VD `ENJI-••••-1001`)** ngay từ tầng `service.ts` và **khóa cứng toàn bộ nút Copy, Sửa inline, Nhập Excel, Tạo link Check-in, Tạo Ticket hỗ trợ** — tránh hoàn toàn rủi ro Key đã thu hồi trả Kho cấp cho đơn vị khác (`BD-10`) bị khách cũ kích hoạt lại.
- **`BR-4.2.2` — Field-Level Write Lock tuyệt đối (`BD-06`)**:
  - `PATCH /api/portal/cic-keys/[id]` chỉ nhận 8 trường phân bổ nội bộ: `usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote` (+ tùy chọn `clearMachineInfo: boolean` khi chuyển `usageStatus` về `unused` để xóa sạch thông tin máy & nhân viên cũ).
  - Kiểm tra cứng tại `service.ts`: `existing.customerId === session.customerId && existing.isCicProvided === true && existing.vendorStatus !== 'revoked'`. **CẤM tuyệt đối** xóa hoặc ghi đè `keyCode`, `productId`, `contractId`, `issuedAt`, `expiredAt`, `vendorStatus`, `adminNote`.
  - **Chuẩn hóa địa chỉ MAC thông minh**: Chuỗi 12 ký tự hex (dù viết liền hay phân tách bằng `:`, `-`, `.`) tự động chuẩn hóa về dạng `XX-XX-XX-XX-XX-XX` in hoa; nếu là chuỗi `HostID / Disk Serial` đặc thù thì giữ nguyên không chặn cứng.
  - **Tự suy diễn trạng thái `usageStatus` 2 chiều (`Auto-Infer 2-Way`, `BD-16`)**:
    - Chiều gán máy: Khi IT cập nhật qua Inline Edit hoặc Import Excel, nếu bản ghi đang ở `unused` mà có điền `pcName` hoặc `endUserName` khác rỗng $\rightarrow$ tự động chuyển sang `in_use` (**`Đã gán máy`**).
    - Chiều gỡ máy: Khi IT xóa trắng cả `pcName`, `macAddress` lẫn `endUserName` (mà không chủ động chuyển sang `maintenance`) $\rightarrow$ tự động trả về `unused` (**`Chưa gán máy`**) để KPI *"Chưa khai báo máy"* và bảng phân bổ luôn khớp 100%.
- **`BR-4.2.3` — Nhập Excel / Dán bảng phân bổ máy 2 bước (`Dry-Run Preview → Commit`) & Chống CSV Formula Injection**:
  - Giới hạn cứng tối đa **`2.000 dòng / lần`**.
  - Khớp dòng theo `UPPER(key_code)` **chỉ trong phạm vi `(customerId = session.customerId AND isCicProvided = true AND vendorStatus <> 'revoked')`**.
  - Tự động **bỏ qua toàn bộ cột gốc của CIC** (dù khách vô tình sửa tên phần mềm hay hạn dùng trong file Excel).
  - Bước `Preview` (`POST /api/portal/cic-keys/import-preview`) báo chi tiết 3 trạng thái: **Hợp lệ sẽ cập nhật** / **Trùng `key_code` trong cùng file** / **Mã Key không thuộc đơn vị hoặc đã thu hồi**. Bước `Commit` (`POST /api/portal/cic-keys/import-commit`) chỉ ghi các dòng hợp lệ trong 1 đợt nguyên tử và ghi nhận `updatedByActor = session.fullName`.
  - **Chống CSV Formula Injection (bắt buộc cho mọi hàm Xuất Excel/CSV trên cả Admin & Portal)**: Dùng chung helper `escapeCsvCell(value)` tự động thêm dấu nháy đơn `'` phía trước mọi ô bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` để mở bằng Microsoft Excel an toàn tuyệt đối.

---

## 3. Mốc 4.3 — Link Kỹ Sư Tự Khai Báo Máy (`/checkin/[token]`)

- **`BR-4.3.1` — Khởi tạo, Tạo hàng loạt & Thu hồi Link phạm vi đúng 01 Key**:
  - `POST /api/portal/cic-keys/[id]/checkin-link`: chỉ áp dụng cho Key thuộc `session.customerId`, `isCicProvided === true`, `vendorStatus !== 'revoked'`.
  - Sinh `rawToken = generateOpaqueToken(32)`, lưu `checkinTokenHash = sha256Hex(rawToken)` và `checkinExpiresAt = NOW() + 7 days`. **Nếu Key đang có link cũ chưa dùng, link mới tự động ghi đè hủy link cũ ngay lập tức.** Server chỉ trả `rawToken` đúng 1 lần lúc tạo để IT copy gửi cho kỹ sư.
  - **Tạo link hàng loạt (Batch)**: Trước khi sinh hàng loạt, hiển thị cảnh báo rõ nếu trong các Key được tick có Key đang tồn tại link chờ khai báo (để IT biết link cũ sẽ bị thay thế). Kết quả trả về hiển thị bảng rõ ràng kèm nút **Copy bảng** và **Tải CSV 1 chạm (`Mã Key | Sản phẩm | Hạn dùng | Link giao máy`)** trước khi đóng hộp thoại để không bao giờ bị thất lạc link.
  - `DELETE /api/portal/cic-keys/[id]/checkin-link`: IT chủ động thu hồi link (`checkinTokenHash = NULL, checkinExpiresAt = NULL`) bất cứ lúc nào nếu gửi nhầm người.
- **`BR-4.3.2` — Bảo mật Trang Công khai `/checkin/[token]` (`ZERO LEAK`)**:
  - Không yêu cầu đăng nhập; gắn **Rate Limit `25 req/phút/IP`** (dùng `src/lib/rate-limit.ts`).
  - Nếu token sai, đã dùng, đã hết hạn 7 ngày, bị IT thu hồi hoặc Key bị Admin CIC thu hồi (`revoked`) $\rightarrow$ hiển thị thông báo lịch sự *"Liên kết giao bản quyền này đã hoàn tất khai báo hoặc hết thời hạn hiệu lực. Vui lòng liên hệ bộ phận CNTT của đơn vị."* (**tuyệt đối không lộ tên công ty, mã Key hay bất kỳ thông tin gì!**).
  - Khi hợp lệ: chỉ hiển thị Tên đơn vị, Tên phần mềm + Phiên bản, Mã Key (kèm nút Copy), nút tải **Bộ cài & Hướng dẫn**, khung **1 chạm Copy lệnh Windows `hostname & getmac`**, và Form khai báo **trống sạch (TUYỆT ĐỐI KHÔNG điền sẵn Email/SĐT/Tên của nhân viên cũ trong trường hợp điều chuyển máy!)**.
- **`BR-4.3.3` — Xác thực, Ghi đè sạch & Đốt Token Nguyên tử (`One-Time Burn`)**:
  - Trường bắt buộc tối thiểu: **`Họ tên người dùng` ($\ge 2$ ký tự)** + **`Tên máy tính / PC Name` ($\ge 2$ ký tự)**; các trường `Địa chỉ MAC` (tự chuẩn hóa 12 hex), `Phòng ban`, `Email`, `SĐT` tùy chọn.
  - **CẤM dùng `COALESCE` giữ giá trị cũ khi rỗng**: Trong câu lệnh cập nhật, **ghi đè trực tiếp toàn bộ 7 trường phân bổ** theo đúng dữ liệu form mới — bất kỳ trường tùy chọn nào kỹ sư để trống bắt buộc set **`NULL`** để xóa sạch hoàn toàn dấu vết Email/SĐT/MAC của nhân viên cũ trước đó.
  - `POST /api/public/checkin/[token]` thực thi **01 thao tác nguyên tử**:
    `UPDATE cic_license.license_keys SET usage_status = 'in_use', pc_name = $2, mac_address = $3, end_user_name = $4, end_user_email = $5, end_user_phone = $6, department = $7, checkin_token_hash = NULL, checkin_expires_at = NULL, checkin_completed_at = NOW(), updated_by_actor = 'self_checkin' WHERE checkin_token_hash = $1 AND checkin_expires_at > NOW() AND vendor_status <> 'revoked' RETURNING id`.
  - Nếu `rowCount = 0` (đã có người gửi trước đó 1 mili-giây hoặc vừa hết hạn) $\rightarrow$ trả `410 Gone` kèm thông báo lịch sự. Sau khi gửi thành công, kỹ sư tải lại trang sẽ thấy trạng thái đã hoàn tất, không cho sửa lại (nếu gõ nhầm, IT sửa trên `/portal/cic-keys` hoặc tạo link mới).

---

## 4. Mốc 4.4 — Phần Mềm Tự Quản Lý (`/portal/internal-keys`) & Yêu Cầu Hỗ Trợ (`/portal/support` ↔ `/admin/support-requests`)

### 4.1. Phần mềm Tự quản lý (`/portal/internal-keys`)
- Lưu trên cùng bảng `cic_license.license_keys` với **`isCicProvided = false`**, `customerId = session.customerId`, `productId = null`, `contractId = null`; sử dụng `customProductName` (*Tên phần mềm*, bắt buộc), `customVendorName` (*Nhà cung cấp*), `customVendorContact` (*Đầu mối liên hệ NCC*), `keyCode` (*Mã Key / Tài khoản*), `version`, `licenseTypeLabel`, `issuedAt`, `expiredAt`, `usageStatus`, `pcName`, `macAddress`, `endUserName`, `endUserEmail`, `endUserPhone`, `department`, `customerNote`.
- **`BR-4.4.1` — Chống trùng mềm hỗ trợ Volume Key / MAK**:
  - **KHÔNG chặn trùng cứng `keyCode`** (cho phép doanh nghiệp nhập 1 mã Volume Key / MAK / Tài khoản dùng chung cho nhiều máy tính khác nhau).
  - Hệ thống chỉ hiển thị **cảnh báo vàng nhẹ** khi thêm/sửa/import nếu phát hiện trùng cả cặp **`(UPPER(keyCode), UPPER(pcName))`** trong cùng đơn vị.
- **`BR-4.4.2` — Toàn quyền CRUD, Inline Edit, Import/Export & Hạn mức bảo vệ bảng (`Quota 3.000`)**:
  - Khách hàng được Thêm, Sửa, Xóa (xác nhận qua `<ConfirmDialog />`), Sửa nhanh Inline, Xuất Excel/CSV (qua `escapeCsvCell` chống Formula Injection) và Nhập Excel / `Smart Paste` 2 bước.
  - **Hạn mức bảo vệ bảng dùng chung**: Giới hạn tối đa **`3.000 bản ghi`** phần mềm tự quản lý (`isCicProvided = false`) trên mỗi `customerId` (kiểm tra trước cả khi Thêm lẻ lẫn Import lô) để tránh 1 tài khoản khách import rác làm phình bảng lõi `cic_license.license_keys`.
  - Mọi API `/api/portal/internal-keys/**` bắt buộc khóa cứng **`existing.customerId === session.customerId && existing.isCicProvided === false`** — tuyệt đối chặn mọi nỗ lực xóa/sửa Key CIC qua endpoint này.

### 4.2. Yêu cầu Hỗ trợ Kỹ thuật 2 Chiều (`/portal/support` ↔ `/admin/support-requests`)
- Bảng DB: `cic_license.support_requests` *(khớp 100% Mục 4.9 `docs/02-data-model.md` và `0001_init_cic_license_schema.sql`)*.
- Mã ticket tự tăng nguyên tử theo năm: **`YC-YYYY-0001`** (`YC-2026-0001`, `YC-2026-0002`...).
- 4 nhóm yêu cầu:
  1. `deactivate_transfer` — *Đổi máy / Hủy kích hoạt máy cũ*
  2. `activation_error` — *Lỗi kích hoạt / Cài đặt*
  3. `renewal_quote` — *Yêu cầu báo giá gia hạn / Mua thêm*
  4. `other` — *Yêu cầu hỗ trợ khác*
- 4 trạng thái vòng đời: `open` (*Mới tiếp nhận*) $\rightarrow$ `processing` (*Đang xử lý*) $\rightarrow$ `resolved` (*Đã xử lý*) $\rightarrow$ `closed` (*Đã đóng*).
- **`BR-4.4.3` — Tự điền ngữ cảnh Key, nhắc `deactivationNote` & Chống tạo Ticket trùng lặp**:
  - Dropdown chọn Key liên quan chỉ liệt kê các Key `isCicProvided === true && vendorStatus !== 'revoked'` thuộc `session.customerId`.
  - **Chống spam trùng Ticket từ nhiều đầu mối IT**: Khi tạo mới ticket có gắn `licenseKeyId`, nếu Key đó đã tồn tại ticket cùng `requestType` đang ở trạng thái `open` hoặc `processing` $\rightarrow$ **chặn tạo trùng (`409 Conflict`)** kèm mã ticket `YC-YYYY-XXXX` đang mở và nút mở xem thẳng ticket đó.
  - Khi chọn loại `deactivate_transfer` kèm Key: tự động điền `oldPcInfo` từ `pcName` + `macAddress` hiện tại của Key đó, **hiển thị ngay thẻ hướng dẫn nhả bản quyền (`deactivationNote`)** của sản phẩm để khách chủ động xử lý trước nếu máy cũ vẫn hoạt động, đồng thời hiển thị ô *Thông tin máy mới / Nguyên nhân đổi máy*.
  - Phía Portal: khách chỉ được **Tạo mới**, **Xem phản hồi từ CIC**, và **Đóng / Hủy yêu cầu (`closed`)** qua `<ConfirmDialog />` khi ticket đang `open` hoặc `resolved`.
- **`BR-4.4.4` — Phân quyền động theo Capability trên `/admin/support-requests` (`BD-04`)**:
  - **Không hardcode tên vai trò cố định ngoài `super_admin`** (quản trị viên có thể tự đặt tên vai trò tùy ý về sau).
  - Kiểm tra quyền theo tập **Capability** kết hợp **Phạm vi dữ liệu (`Data Scope`: `all` / `unit` / `own`)**:
    - `support.view`: xem danh sách ticket thuộc phạm vi dữ liệu của mình.
    - `support.handle_technical`: tiếp nhận, phản hồi và chuyển trạng thái nhóm `deactivate_transfer`, `activation_error`, `other`.
    - `support.handle_renewal`: tiếp nhận, phản hồi và chuyển trạng thái nhóm `renewal_quote`.
  - Trong mô hình phân quyền mặc định khởi tạo ban đầu: `super_admin` có toàn quyền (`*`), nhóm Vận hành bản quyền có đủ 3 quyền trên, nhóm Kinh doanh có `support.view` + `support.handle_renewal` (có thể tùy chỉnh linh hoạt bất cứ lúc nào trong Ma trận phân quyền).
- **`BR-4.4.5` — Liên thông 1 chạm với Key & Dọn máy cũ khi xử lý Ticket Đổi máy**:
  - Trên Ngăn trượt xử lý Ticket tại `/admin/support-requests`, hiển thị đầy đủ ngữ cảnh Khách hàng (MST, Sale phụ trách), thông tin Key liên quan, phản hồi gửi khách (`adminReply`), và tự ghi `handledBy = session.fullName`, `resolvedAt = NOW()` khi chuyển sang `resolved`.
  - Riêng với ticket `deactivate_transfer` gắn Key CIC: hỗ trợ tùy chọn đồng bộ trạng thái Key ngay trong 1 lần bấm Lưu (vì thông tin máy cũ đã được lưu vĩnh viễn trong `support_requests.old_pc_info`):
    - *Giữ nguyên thông tin máy hiện tại*; HOẶC
    - *Chuyển Key sang `Bảo trì / Đổi máy` (`maintenance`)*; HOẶC
    - *Xóa thông tin máy cũ về `Chưa gán máy` (`unused`, làm trống `pcName`, `macAddress`, `endUser*`)* để Key lập tức hiện trong danh sách *"Key trống chưa gán máy"* trên `/portal` cho IT khách gán máy mới hoặc tạo link `/checkin` mới luôn.

---

## 5. Quy Chuẩn Mock Data Liên Kết Phase 4 (`BD-15`) & Chuyển Đổi DB Phase 5
- Bổ sung thực thể 5 file `src/features/support-requests/` (`schema.ts`, `repository.ts`, `mock.repo.ts`, `db.repo.ts`, `service.ts`) + seed [support-requests.json](../../src/mocks/data/support-requests.json) gồm 3–4 ticket thực tế nối khóa ngoại 1–1 tới `customers.json`, `customer-contacts.json` và `license-keys.json`.
- Bổ sung 2–3 bản ghi phần mềm tự quản lý (`isCicProvided: false`: AutoCAD LT, Microsoft 365, Adobe Acrobat Pro) trong [license-keys.json](../../src/mocks/data/license-keys.json) gắn `PC Tiền Giang` để demo `/portal/internal-keys` ngay lập tức.
- Mở rộng [tests/unit/mock-integrity.test.ts](../../tests/unit/mock-integrity.test.ts) kiểm tra tự động mọi khóa ngoại của `support_requests` và `isCicProvided: false` keys trong `npm run ci:gate`.
- Mọi tính năng mới đều đi qua `repo-factory.ts` kèm sẵn `db.repo.ts` khớp 100% SQL `cic_license.*` để Phase 5 chỉ cần bật `DATA_SOURCE=db` là chạy mượt trên PostgreSQL.

---

## 6. Checklist E2E Từng Mốc Phase 4 (Desktop `1440px` & Mobile `390px`)
- **Mốc 4.1:** Đăng nhập Portal bằng tài khoản đa công ty (`it.group@evnspc.vn`) $\rightarrow$ Chuyển qua lại giữa `PC Tiền Giang` và `PC Bình Thuận` xác nhận dữ liệu đổi tức thì $\rightarrow$ Kiểm tra 4 KPI bấm lọc thẳng, Download Hub Mini, tải `.docx` Biên bản NĐ 30 từ `/portal` $\rightarrow$ Đổi mật khẩu trên `/portal/profile` xác nhận đồng bộ 2 công ty $\rightarrow$ Khóa 1 công ty ở Admin xác nhận phiên công ty đó bị thu hồi ngay.
- **Mốc 4.2:** Mở `/portal/cic-keys` $\rightarrow$ Xác nhận Key `revoked` ẩn mặc định & bị che `••••` khi lọc xem $\rightarrow$ Bật `Inline Edit` sửa Tên máy/MAC (12 hex tự format `XX-XX-XX-XX-XX-XX`) $\rightarrow$ Xuất CSV, sửa thêm 2 dòng + cố tình sửa cột tên sản phẩm CIC + chèn 1 mã lạ $\rightarrow$ Nhập Preview xác nhận báo đúng dòng lỗi & bỏ qua cột gốc $\rightarrow$ Commit thành công.
- **Mốc 4.3:** Tạo Link giao máy từ `/portal/cic-keys` $\rightarrow$ Mở `/checkin/[token]` ở trình duyệt ẩn danh (không login) $\rightarrow$ Kiểm tra không lộ dữ liệu người cũ, copy lệnh `hostname & getmac`, gửi khai báo $\rightarrow$ Tải lại link xác nhận đã bị đốt (`410`/thông báo hoàn tất) $\rightarrow$ Quay lại `/portal/cic-keys` & `/admin/customer-keys` thấy ngay tên máy & người dùng vừa khai báo.
- **Mốc 4.4:** Thêm/Sửa/Xóa phần mềm tự quản lý trên `/portal/internal-keys` (thử nhập 2 máy cùng Volume Key xác nhận cho lưu + cảnh báo nhẹ nếu trùng Tên máy) $\rightarrow$ Gửi ticket `Đổi máy` từ `/portal/support` thấy sẵn `oldPcInfo` + `deactivationNote` $\rightarrow$ Qua `/admin/support-requests` phản hồi & đổi sang `Đã xử lý` $\rightarrow$ Quay lại `/portal/support` thấy phản hồi & bấm `Đóng yêu cầu`.

---

## 7. Lưu Ý Kỹ Thuật Bắt Buộc Ở Tầng Runtime (Next.js App Router, Reverse Proxy & SQL)
1. **Reverse Proxy đa lớp & RSC Prefetch (`src/middleware.ts`):** Khi đọc `x-forwarded-host`, bắt buộc lấy phần tử đầu tiên **`.split(",")[0].trim()`** trước khi cắt `:port` (xử lý cấu hình Cloudflare $\rightarrow$ Nginx $\rightarrow$ Next.js). Mọi thẻ `<Link>` nội bộ Portal bắt buộc dùng helper `portalHref()` ngay lúc render để Next.js RSC Prefetch không bị dính `308 Redirect`.
2. **Xóa Cookie an toàn từ Server Layout (`BR-4.1.1`):** Next.js App Router cấm `cookies().delete()` trong Server Component/Layout. Khi `ProtectedPortalLayout` phát hiện tài khoản vừa bị khóa (`!contact.isActive || !contact.canLogin`), bắt buộc `redirect("/api/portal/auth/logout?reason=locked")` (Route Handler hỗ trợ `GET` xóa sạch cookie `cic_lms_portal_session` rồi redirect về trang đăng nhập kèm `?reason=locked`, tránh vòng lặp redirect vô tận).
3. **Làm sạch toàn bộ 8 cột phân bổ trên `/checkin/[token]` (`BR-4.3.3`):** Câu `UPDATE` nguyên tử khi kỹ sư khai báo thành công set **`customer_note = NULL`** cùng với 6 cột máy/người dùng để không rò rỉ ghi chú cũ sang người mới; sau `POST 200 OK`, client giữ trạng thái *"Hoàn tất khai báo"* ngay tại tab hiện tại (nếu bấm `F5` tải lại thì server trả màn hình hết hiệu lực chung chuẩn `ZERO LEAK`).
4. **Chống race-condition trùng Ticket ở tầng PostgreSQL (`BR-4.4.3`):** Bổ sung Partial Unique Index trong migration SQL Phase 4 (`cic_license.support_requests`):
   ```sql
   CREATE UNIQUE INDEX IF NOT EXISTS uq_active_key_ticket
   ON cic_license.support_requests (license_key_id, request_type)
   WHERE license_key_id IS NOT NULL AND status IN ('open', 'processing');
   ```
5. **Đối xứng `escapeCsvCell` / `unescapeCsvCell` khi Xuất – Nhập CSV (`BR-4.2.3`):** Khi Xuất CSV thêm `'` trước ô bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r`; khi Nhập ngược file CSV lên lại (`Import Preview`), tự động cắt đúng 01 dấu `'` dẫn đầu khớp `/^'(?=[=+\-@\t\r])/` để dữ liệu không bị tích lũy dấu `'` (`'+84...` $\rightarrow$ `''+84...`).
