# 10. Tổng Hợp Quyết Định Nghiệp Vụ (BA Master Hub) & Mục Lục Đặc Tả Từng Phase

> [!IMPORTANT]
> **Mục đích tài liệu:** Đây là tài liệu BA gốc lưu trữ **Sổ Quyết Định Nghiệp Vụ dùng chung (`BD-01` → `BD-19`)**, **Sổ Hạng Mục Đã Bỏ (tránh hiểu nhầm/làm lại)** và **điều hướng sang tài liệu đặc tả riêng của từng Phase**. Mọi tên trường tham chiếu 1–1 theo `docs/02-data-model.md` và `supabase/migrations/0001_init_cic_license_schema.sql`.

---

## 1. Bản Đồ Tài Liệu Đặc Tả BA Riêng Theo Từng Phase (`docs/phases/`)

| Phase | Tài liệu đặc tả riêng | Phạm vi màn hình | Trạng thái |
| :---: | :--- | :--- | :--- |
| **Phase 2** | [`docs/phases/phase-2-quan-tri-loi.md`](./phases/phase-2-quan-tri-loi.md) | `/admin/catalogs`, `/admin/products`, `/admin/customers`, `/admin/portal-accounts`, `/admin/contracts` | ✅ Hoàn thành 5/5 |
| **Phase 3** | [`docs/phases/phase-3-kho-key-va-bieu-mau-nd30.md`](./phases/phase-3-kho-key-va-bieu-mau-nd30.md) | `/admin/key-pool`, `/admin/customer-keys`, `⚡ Bàn giao Key nhanh`, `/admin/handover-docs`, `/verify/[code]` | ✅ Hoàn thành 100% |
| **Phase 4** | [`docs/phases/phase-4-cong-khach-hang-portal.md`](./phases/phase-4-cong-khach-hang-portal.md) | `/portal`, `/portal/profile`, `/portal/cic-keys`, `/checkin/[token]`, `/portal/internal-keys`, `/portal/support`, `/admin/support-requests` | ✅ Hoàn thành 100% |
| **Phase 5** | [`docs/phases/phase-5-dashboard-openapi-email-db.md`](./phases/phase-5-dashboard-openapi-email-db.md) | `/admin` Dashboard, Worker Quét Hạn & Cổng OpenAPI Tùy chọn, Email Tự động, `/admin/integrations`, `/admin/audit-logs`, PostgreSQL `cic_license` & Migrate `:8080` | ✅ Hoàn thành Mock (`T5.1→T5.4A`), chờ chuyển DB thật (`T5.4B`) |

---

## 2. Sổ Quyết Định Nghiệp Vụ Cốt Lõi (Business Decisions Register)

| Mã | Chủ đề | Quyết định đã chốt với Chủ sản phẩm |
| :--- | :--- | :--- |
| **`BD-01`** | **Khách hàng trên Hợp đồng** | Mỗi Hợp đồng / Đợt cấp chỉ gắn **01 trường Khách hàng chính (`customer_id`)** là đơn vị thụ hưởng & quản lý Key trên Portal. Không làm rối form bằng trường Đại lý mua riêng *(cột `buyer_customer_id` trong SQL giữ `NULL` làm khớp nối dự phòng cho ERP sau này)*. |
| **`BD-02`** | **Cấp Key vượt số lượng Hợp đồng** | **Không chặn cứng**. Kiểm tra theo **từng dòng sản phẩm (`contract_item` / `product_id`)** (VD: HĐ mua 5 bộ Phần mềm A + 2 bộ Phần mềm B, cấp bộ Phần mềm A thứ 6 là cảnh báo ngay). Khi đạt/vượt số lượng, hiện **cảnh báo nổi bật màu cam** và **bắt buộc nhập lý do vào `admin_note`**, vẫn cho phép cấp để không kẹt vận hành. |
| **`BD-03`** | **Phân loại Khách hàng & Tra cứu MST** | Chia 3 loại `entity_type`: **`enterprise`** (Doanh nghiệp — bật nút *Tra cứu MST tự động*, timeout `3 giây`, lỗi/timeout tự rơi về nhập tay an toàn), **`state_agency`** (Cơ quan Nhà nước — nhập tay mã ĐVQHNS 7 số), **`individual`** (Cá nhân — nhập tay CCCD/SĐT). Cả 3 đều định danh duy nhất bằng `tax_code` đã chuẩn hóa (riêng MST chi nhánh 13 số ép 1 chuẩn duy nhất **`XXXXXXXXXX-XXX`**). |
| **`BD-04`** | **Phân quyền RBAC & Phạm vi dữ liệu** | Vai trò có thể tự định nghĩa tên & ma trận quyền về sau. Trước mắt trên mock & DB áp dụng chuẩn **3 cấp Phạm vi dữ liệu (Data Scope)** trên mọi màn liên quan Khách hàng/Hợp đồng/Portal/Key: `all` (*Toàn công ty*), `unit` (*Theo đơn vị `lead_unit`*), `own` (*Chỉ HĐ/Khách do mình phụ trách theo `sale_owner_email`*). |
| **`BD-05`** | **Không xóa cứng dữ liệu đã phát sinh** | Danh mục (`is_active`), Sản phẩm (`status: active/inactive`), Tài khoản Portal (`is_active`) chỉ dùng **ẩn/khóa mềm** để bảo toàn lịch sử bản quyền, hợp đồng và biên bản NĐ30 đã phát hành. |
| **`BD-06`** | **Cô lập tuyệt đối dữ liệu Khách hàng (Tenant Isolation)** | Mọi thao tác trên `/portal/**` và `/api/portal/**` chỉ lấy `customerId` từ phiên đăng nhập đã ký HMAC. Với Key có `is_cic_provided = true`, khách chỉ được sửa nhóm trường phân bổ nội bộ; tuyệt đối không xóa hoặc sửa thông tin gốc do CIC cấp. |
| **`BD-07`** | **Đa công ty Portal & Đồng bộ Mật khẩu** | Khi 1 `email` gắn với $\ge 2$ `customer_id` đang hoạt động, sau khi xác thực OTP/Mật khẩu hệ thống hiện màn **Chọn đơn vị làm việc** rồi ký `activeCustomerId` vào session (kèm nút **Chuyển đổi đơn vị** trên Header Portal). Mỗi khi đặt/đổi/reset mật khẩu, hệ thống **đồng bộ `password_hash` cho toàn bộ dòng `customer_contacts` cùng `lower(email)`** để tránh 1 email có 2 mật khẩu lệch nhau. |
| **`BD-08`** | **Chống tranh chấp `FIFO` & Tách SMTP khỏi Transaction** | Rút Key `FIFO` từ `cic_license.key_pool` dưới PostgreSQL bắt buộc khóa dòng bằng `FOR UPDATE SKIP LOCKED` (`WHERE product_id = $1 AND pool_status = 'in_stock' ORDER BY created_at ASC LIMIT $n`). Trong Wizard 1 chạm, DB Transaction chỉ ghi dữ liệu nghiệp vụ + `email_logs (status='pending')`; **gửi SMTP chạy sau khi Commit thành công** (lỗi mạng thì ghi `failed` để `Resend`, tuyệt đối không giữ lock DB hoặc rollback Key đã cấp). |
| **`BD-09`** | **Bất biến Pháp lý Văn bản NĐ 30** | Mọi `BBBG-CIC` / `GXN-CIC` khi phát hành đều **đóng băng toàn bộ JSON Snapshot** (tên pháp nhân, địa chỉ, đại diện ký, danh sách sản phẩm/Key tại thời điểm ký), không live-join. Nếu cần sửa sau phát hành, bắt buộc **Thu hồi (`doc_status = 'revoked'` + `revoked_reason` nội bộ)** văn bản cũ và phát hành bản thay thế; trang công khai `/verify/[code]` chỉ hiện trạng thái + thời điểm thu hồi + số văn bản thay thế, **cấm lộ `revoked_reason` nội bộ**. |
| **`BD-10`** | **Thu hồi Key có điều kiện trả Kho** | Khi thu hồi Key cấp nhầm cho khách (`vendor_status = 'revoked'`): nếu Key có nguồn từ `key_pool` và **chưa từng kích hoạt (`vendor_status === 'initialized' && activated_at === null`)**, cho phép tùy chọn **Thu hồi & Trả lại Kho** (cập nhật lại đúng dòng `key_pool` gốc về `in_stock`, xóa `allocated_license_key_id`); dùng **Partial Unique Index** (`pool_status <> 'retired'` & `vendor_status <> 'revoked'`) để cấp lại cho khách mới không văng lỗi trùng DB. |
| **`BD-11`** | **Mốc tính ngày hết hạn (`fixed_months`)** | Mặc định cộng số tháng từ **Ngày bàn giao (`issued_at`)** theo thuật toán **kẹp ngày cuối tháng chuẩn lịch** (VD: `31/01 + 1 tháng = 28/02`), đồng thời luôn cho phép nhân viên sửa tay `expired_at` trước khi lưu. |
| **`BD-12`** | **Lập Biên bản theo từng đợt giao** | 1 Hợp đồng có thể bàn giao làm nhiều đợt; khi lập `BBBG-CIC` hoặc `GXN-CIC`, nhân viên **tick chọn đích danh các Key thuộc đợt bàn giao đó** (không ép gom toàn bộ Key của Hợp đồng vào 1 biên bản). |
| **`BD-13`** | **Định dạng xuất Văn bản NĐ 30** | Ưu tiên xuất **file Word `.docx` chuẩn A4 Nghị định 30** (để nhân sự dễ chỉnh câu chữ nếu chủ đầu tư yêu cầu sửa nhỏ trước khi đóng dấu) kết hợp **bản xem trước & In/Lưu PDF trực tiếp từ trình duyệt (`@page` chuẩn lề NĐ30, `Times New Roman`, đen tuyền)** — gọn, nhanh, không vỡ font tiếng Việt. |
| **`BD-14`** | **Bỏ phân hệ Báo cáo thừa** | Không làm phân hệ Báo cáo tổng hợp PDF riêng (web cũ không dùng); mọi nhu cầu trích xuất số liệu dùng nút **Xuất Excel/CSV 1 chạm** ngay trên từng màn hình danh sách. |
| **`BD-17`** | **Chuyển Font UI thống nhất sang `Roboto` (`02/12/2026`)** | Toàn bộ giao diện Web (Admin, Portal, Login, `/verify`, `/checkin`, bảng `.cic-grid-*`, KPI, mã Key/MST/MAC/HĐ) sử dụng **duy nhất 01 font `Roboto` (`--font-roboto`, `weight: 400/500/700`, `subsets: latin + vietnamese`, kèm `tabular-nums`)** thay cho `Inter`; cấm `font-mono`/`font-display`. Riêng biểu mẫu hành chính A4 chuẩn Nghị định 30/2020/NĐ-CP (`.nd30-sheet` & xuất `.docx`) vẫn giữ nguyên `Times New Roman`. |
| **`BD-18`** | **Vận hành Độc lập Không Cần API Hãng & Chốt Hạn Lúc Bàn Giao (Công tắc Bật/Tắt OpenAPI mặc định Tắt)** | Do thực tế phần lớn phần mềm thương mại B2B không cung cấp OpenAPI tra cứu serial (và không gắn cứng tên bất kỳ phần mềm/hãng cụ thể nào trong đặc tả & giao diện): **(1)** Trên Hợp đồng lúc ký chỉ ghi thời lượng gói (VD: *12 tháng*), còn **Web License là nơi chốt lịch hạn thực tế tại thời điểm bàn giao Key & phát hành Biên bản bàn giao (`Ngày bàn giao + số tháng gói = Ngày hết hạn`)**, in rõ `Từ DD/MM/YYYY đến DD/MM/YYYY` kèm chú thích pháp lý; **(2)** Cổng OpenAPI hãng (`vendor_api_config.enabled`) **tắt mặc định (`false`)**, quản trị viên có thể Bật/Tắt tập trung tại `/admin/integrations` (`GET/PATCH /api/admin/integrations/vendor-api`). Khi tắt: ẩn nút kiểm tra hãng ở `/admin/key-pool`, khóa gọn nút ở `/admin/customer-keys`, Dashboard hiển thị *Tính hạn nội bộ (OpenAPI hãng: Tắt)*, và Worker định kỳ bỏ qua Pha A nhưng **vẫn chạy trọn vẹn Pha B** cập nhật hạn & gửi Email nhắc gia hạn. |
| **`BD-19`** | **Luồng Nhập & Cấp Key 2 Nhánh (`Back-to-Back Thuê bao` vs `Kho dự trữ Vĩnh viễn / Demo`)** | Phản ánh đúng thực tế thương mại B2B (không bao giờ ôm sẵn key thuê bao vào kho vì nằm không ngày nào trôi hạn ngày đó): **(1) Nhánh 1 — Mua nối lưng (`Back-to-Back`) cho gói Thuê bao có hạn (`fixed_months`)**: không đi qua `/admin/key-pool`; nhân viên bấm 1-click **`Nhập & Gán Key`** ngay trên dòng Hợp đồng (`/admin/contracts`) hoặc mở `⚡ Bàn giao Key nhanh`, hệ thống **tự động chọn `Nhập thẳng Key hãng (Theo đơn)`** (`manual_paste`) và tự tính ngày hết hạn để gắn thẳng vào Hợp đồng & phát hành Biên bản NĐ30 ngay; **(2) Nhánh 2 — Kho dự trữ (`Key Pool` FIFO)** chỉ dùng cho bản quyền **không bị trôi hạn** (Bản quyền Vĩnh viễn `perpetual`, USB Dongle, phần mềm In-house, Voucher/Redeem chưa kích hoạt hạn, Key Demo/Trial hoặc Key thu hồi chưa kích hoạt): khi chọn sản phẩm phi thuê bao có tồn kho phù hợp $> 0$, hệ thống **tự động gợi ý `Rút FIFO từ Kho dự trữ`** (`fifo_pool`). Riêng màn `/admin/key-pool` mặc định chọn sản phẩm phi thuê bao và hiện **cảnh báo mềm màu hổ phách** (không chặn cứng) nếu nhân viên chọn gói thuê bao để nhập kho *(quy chuẩn tập trung tại `src/lib/key-source-policy.ts`)*. |

---

## 3. Sổ Hạng Mục Đã Bỏ / Không Triển Khai (Dropped Scope Register)

> [!WARNING]
> **Mục đích:** Ghi nhận tường minh mọi hạng mục đã chủ động cắt bỏ theo quyết định của Chủ sản phẩm để **không bị vẽ lại nhầm trong các phiên sau** và xác nhận rõ ảnh hưởng kỹ thuật.

| Mã | Hạng mục đã bỏ | Lý do cắt bỏ | Giải pháp thay thế thực dụng | Ảnh hưởng hệ thống |
| :--- | :--- | :--- | :--- | :--- |
| **`DROP-01`** | ~~**T6.2 — Phân hệ Báo cáo & Xuất Báo cáo Kiểm kê Tài sản Phần mềm PDF (`IT Asset Audit Report`)**~~ *(từng nêu ở mục `2.7` của `docs/09` và `T6.2` của `docs/07`)* | Web CUBA cũ không có phân hệ Báo cáo riêng; nhân sự CIC và IT khách hàng không dùng báo cáo cứng mà chỉ cần lọc nhanh rồi xuất Excel tự tổng hợp theo mẫu riêng. | Nút **Xuất Excel/CSV 1 chạm** theo bộ lọc hiện tại đặt trực tiếp trên các bảng danh sách (`/admin/customers`, `/admin/customer-keys`, `/portal/cic-keys`, `/portal/internal-keys`). | **0 ảnh hưởng code/DB:** Không có route, không có bảng SQL, không có menu Sidebar hay quyền RBAC nào phụ thuộc. Đã cập nhật đồng bộ trên `docs/05`, `docs/07`, `docs/09`. |
| **`DROP-02`** | ~~**Trường Đại lý mua riêng (`buyer_customer_id`) trên Form Hợp đồng**~~ *(tham chiếu `BD-01`)* | Làm rối form nhập Hợp đồng hàng ngày khi 95%+ đơn vị chỉ cần 01 khách hàng thụ hưởng chính. | Form chỉ hiển thị 01 trường Khách hàng chính (`customer_id`). | **0 ảnh hưởng code/DB:** Cột `buyer_customer_id` trong SQL vẫn giữ `NULL` làm khớp nối dự phòng nếu sau này đồng bộ `CIC ERP`. |

---

## 4. Quy Chuẩn Toàn Vẹn Liên Kết Mock Data Phục Vụ Demo Khách Hàng (`BD-15`)

> [!IMPORTANT]
> **Mục tiêu:** Trong giai đoạn hoàn thiện giao diện & nghiệp vụ trước khi nối PostgreSQL thật (Phase 5), toàn bộ dữ liệu mẫu (`src/mocks/data/*.json` và các `globalThis` Mock Store) **BẮT BUỘC liên kết chéo chuẩn quan hệ như Database thật** để Chủ sản phẩm có thể đem đi **demo trọn luồng cho khách hàng chốt chức năng** mà không có số liệu lệch hay màn hình giả tĩnh.

1. **Toàn vẹn khóa ngoại 100% (0 ID mồ côi):** Mọi `customerId`, `contractId`, `contractItemId`, `productId`, `allocatedLicenseKeyId`, `licenseKeyIds`, `replacesDocId` trong mọi file JSON mẫu bắt buộc tồn tại thực sự ở bảng đích tương ứng.
2. **Số lượng khớp thực tế 1–1:** `contract_items.issuedCount` trong seed bắt buộc bằng đúng số lượng bản ghi `license_keys` còn hiệu lực (`vendorStatus !== "revoked"`) gắn với `contractItemId` đó; `key_pool.allocatedLicenseKeyId` bắt buộc khớp đúng mã `keyCode` và `productId` ở `license_keys`.
3. **Tính toán liên bảng động (Live Join, cấm hardcode tĩnh):**
   - `licenseKeysService` tự động tính `linkedIssuedDocs` trực tiếp từ `handover_documents` (`docStatus === "issued"`).
   - `contractsService` tự động tính `docsCount` trực tiếp từ `handover_documents`.
   - Ngăn trượt 360° Khách hàng (`/admin/customers`) hiển thị trực tiếp danh sách Key, Hợp đồng & Tài khoản Portal thật đang liên kết với đơn vị đó.
4. **Kiểm tra tự động qua `ci:gate`:** File kiểm thử `tests/unit/mock-integrity.test.ts` chạy tự động trong `npm run ci:gate` và **chặn ngay** nếu bất kỳ chỉnh sửa mock data nào làm gãy khóa ngoại hoặc lệch số liệu giữa các màn hình.

### Quy Chuẩn `BD-16`: 3 Cơ Chế Tính Hạn Sản Phẩm (`expiryMode`) & Tách Bạch Trạng Thái Pháp Lý vs Phân Bổ Máy
Để tránh tuyệt đối tình trạng *"mâu thuẫn tự thân"* (đã chốt ngày hết hạn nhưng gắn nhãn *"Chưa kích hoạt"*) hoặc *"trạng thái chết"* (Dead state khi phần mềm không có OpenAPI hãng), toàn hệ thống áp dụng thống nhất quy chuẩn sau:

1. **Phân loại bắt buộc theo 3 cơ chế tính hạn (`products.expiryMode`)**:

| `expiryMode` | Loại phần mềm thực tế | Trạng thái khởi tạo lúc xuất Key | Cách ghi trên Biên bản bàn giao (`BBBG-CIC`) / Trang QR `/verify/[code]` | Chú thích pháp lý chống tranh chấp |
| :--- | :--- | :--- | :--- | :--- |
| **`fixed_months`** | **Thuê bao chạy hạn ngay** *(Phần mềm thuê bao định kỳ theo năm/tháng — đồng hồ chạy liên tục từ ngày phát hành/bàn giao bản quyền, không phụ thuộc thời điểm khách cài máy)* | **`activated` (`Đang hiệu lực`)** ngay khi bàn giao + tự chốt `expiredAt = issuedAt + defaultDurationMonths` | **`Từ DD/MM/YYYY đến DD/MM/YYYY`** | *Thời hạn thuê bao tính liên tục từ ngày phát hành bản quyền trên hệ thống hãng, không phụ thuộc thời điểm cài đặt thực tế.* |
| **`vendor_api`** | **Key chờ kích hoạt lần đầu / Cổng OpenAPI đối tác (Tùy chọn, tắt mặc định)** *(Chỉ áp dụng khi đối tác hoặc phần mềm tự phát triển có API kiểm tra trạng thái kích hoạt)* | Nếu chưa có `expiredAt` → **`initialized` (`Chờ kích hoạt hãng`)**; khi nhận ngày hết hạn hoặc đã kích hoạt → **`activated` (`Đang hiệu lực`)** | Khi `expiredAt = NULL`: **`X tháng kể từ ngày kích hoạt (Chờ kích hoạt)`** (hoặc `Vĩnh viễn` nếu đã kích hoạt không thời hạn) | *Khi khách kích hoạt máy lần đầu, hệ thống tự động cập nhật ngày hết hạn cụ thể.* |
| **`perpetual`** | **Bản quyền mua đứt vĩnh viễn** *(Phần mềm mua đứt 1 lần / khóa cứng USB Dongle — dùng không giới hạn thời gian, chỉ có hạn bảo trì/nâng cấp theo năm nếu áp dụng)* | **`activated` (`Đang hiệu lực`)** ngay khi bàn giao (`expiredAt = NULL`) | **`Vĩnh viễn`** *(kèm dòng bảo trì/cập nhật nếu có)* | *Bản quyền vĩnh viễn; sau ngày hết hạn bảo trì/cập nhật, phần mềm vẫn sử dụng bình thường ở phiên bản hiện tại.* |

2. **Luật bất biến chống mâu thuẫn trạng thái (`computeEffectiveVendorStatus`)**:
   - **CẤM hiển thị `Chưa kích hoạt` đối với bất kỳ Key nào đã chốt ngày `expiredAt` cụ thể** (hoặc thuộc loại `fixed_months` / `perpetual`). Khi còn `> 30` ngày → `Đang hiệu lực`; `0..30` ngày → `Sắp hết hạn`; `< 0` ngày → `Đã hết hạn`; đã thu hồi → `Đã thu hồi`.
   - **Trên Cổng Khách hàng (`/portal/cic-keys`)**: cột **`Hạn dùng`** và bộ lọc trạng thái bản quyền **chỉ hiển thị đúng 4 trạng thái pháp lý rõ nghĩa**: **`Đang hiệu lực`** *(xanh lá)*, **`Sắp hết hạn`** *(vàng)*, **`Đã hết hạn`** *(xám)*, **`Đã thu hồi`** *(đỏ)* — xóa bỏ hoàn toàn khái niệm `Chưa kích hoạt` / `Đang hoạt động` trên bảng chính để không chồng chéo với cột máy trạm.
   - **Cột `Trạng thái máy`** (`usageStatus`) của IT Khách hàng dùng nhãn **`Chưa gán máy`** / **`Đã gán máy`** / **`Bảo trì / Đổi máy`** kèm **tự động hóa 2 chiều**: điền `Tên máy PC` hoặc `Người dùng` (khi đang `Chưa gán máy`) → tự chuyển **`Đã gán máy`**; xóa trắng toàn bộ thông tin máy & người dùng (khi đang `Đã gán máy`, không chọn `Bảo trì`) → tự trả về **`Chưa gán máy`**.
   - Điều kiện **trả Key về Kho khi thu hồi (`BD-10`, `canReturnToPool`)**: dựa trên **`sourcePoolId !== null && vendorStatus !== 'revoked' && activatedAt === null && usageStatus === 'unused'`** (cho phép thu hồi trả kho khi xuất nhầm hợp đồng dù Key `fixed_months` mang trạng thái pháp lý `Đang hiệu lực`).

---

## 5. Quy Trình & Sơ Đồ Luồng Vận Hành Nhập – Cấp Key 2 Nhánh (`BD-19`)

Để bám sát thực tế thương mại B2B (không bao giờ nhập sẵn key thuê bao vào kho vì nằm không sẽ tự trôi hạn), hệ thống vận hành song song **02 nhánh nhập & bàn giao Key** thống nhất trên cùng bộ dữ liệu Hợp đồng, Biên bản NĐ 30 và Cổng Khách hàng:

```mermaid
flowchart TD
    A["1. Ký Hợp đồng / Đợt cấp (/admin/contracts)"] --> B{"Loại phần mềm trên dòng Hợp đồng"}

    B -->|"Thuê bao có hạn (fixed_months)"| C1["Nhánh 1: Mua nối lưng Back-to-Back"]
    C1 --> C2["Đặt đơn hãng đích danh theo HĐ → nhận mã Key + hạn cứng"]
    C2 --> C3["Bấm 1-click 'Nhập & Gán Key' trên dòng HĐ"]
    C3 --> C4["Tự mở Bàn giao nhanh: chọn sẵn 'Nhập thẳng Key hãng (Theo đơn)' + tự chốt ngày hết hạn"]

    B -->|"Vĩnh viễn / In-house / Demo / Voucher chưa nạp"| D1["Nhánh 2: Kho dự trữ Key Pool"]
    D1 --> D2["Nhập sỉ lô Key vào /admin/key-pool (Smart Paste 2 bước)"]
    D2 --> D3["Bấm 'Nhập & Gán Key' trên HĐ hoặc '⚡ Bàn giao Key nhanh'"]
    D3 --> D4["Tự chọn 'Rút FIFO từ Kho dự trữ' khi tồn kho khớp > 0 (hết kho tự rơi về nhập thẳng)"]

    C4 --> E["2. Ghi nhận nguyên tử (license_keys + tiến độ contract_items)"]
    D4 --> E
    E --> F["3. Mở/Giữ nguyên tài khoản Portal (qlkh.cic.com.vn) & Phát hành BBBG-CIC chuẩn NĐ 30"]
    F --> G["4. Gửi Email thông báo bàn giao (hậu kỳ ngoài Transaction)"]
    G --> H["5. IT Khách hàng phân bổ máy / tạo Link Kỹ sư Tự khai báo (/checkin/[token])"]
    H --> I["6. Worker quét hạn & gửi Email Digest nhắc gia hạn (-30, 0, +30, +60 ngày)"]
```

### Bảng đối chiếu quy tắc tự chọn nguồn cấp (`src/lib/key-source-policy.ts`)

| Loại sản phẩm (`expiryMode`) | Màn hình `/admin/key-pool` (Nhập Kho) | Màn hình `⚡ Bàn giao Key nhanh` & `Cấp Key / Rút kho` | Ghi chú vận hành |
| :--- | :--- | :--- | :--- |
| **Thuê bao có hạn (`fixed_months`)** | Không chọn làm mặc định; nếu nhân viên tự chọn sẽ hiện **cảnh báo mềm màu hổ phách** nhắc ưu tiên nhập thẳng theo HĐ *(vẫn cho phép nhập nếu là Voucher/Redeem chưa kích hoạt)*. | **Luôn tự chọn `Nhập thẳng Key hãng (Theo đơn)`** (`manual_paste`), tự tính `expiredAt = issuedAt + defaultDurationMonths` (kẹp ngày cuối tháng `BD-11`). | Không cần qua Kho Key; bấm thẳng **`Nhập & Gán Key`** từ `/admin/contracts` để điền sẵn Khách hàng + HĐ + SKU còn thiếu. |
| **Vĩnh viễn (`perpetual`) / OpenAPI (`vendor_api`)** | Được chọn làm sản phẩm mặc định khi nhập lô dự trữ. | Tự đếm tồn kho khớp `(productId, version, licenseTypeLabel)`: nếu **tồn `> 0` → tự chọn `Rút FIFO từ Kho dự trữ`** (`fifo_pool`); nếu **tồn `= 0` → tự chuyển về `Nhập thẳng Key hãng`**. | Khi thu hồi Key xuất nhầm chưa kích hoạt/chưa gán máy (`BD-10`), cho phép trả lại đúng bản ghi `key_pool` về `in_stock`. |

### Trình tự thao tác chuẩn cho nhân viên vận hành (1 phút / đơn)
1. **Nhánh Thuê bao (Back-to-Back)**: Vào `/admin/contracts` → tìm Hợp đồng vừa nhận Key từ hãng → bấm **`Nhập & Gán Key`** → kiểm tra thông tin đã điền sẵn (Khách hàng, Hợp đồng, dòng sản phẩm, chế độ **`Nhập thẳng Key hãng (Theo đơn)`**, ngày hết hạn) → dán danh sách mã Key (`Ctrl+V`) → bấm **Xác nhận bàn giao** → tải ngay Biên bản `BBBG-CIC` (`.docx`/PDF) và hệ thống tự đẩy Key lên Cổng khách hàng.
2. **Nhánh Vĩnh viễn / Demo (Kho dự trữ)**: Khi nhập lô sỉ từ hãng, vào `/admin/key-pool` → bấm **Dán lô Key (Smart Paste)** → Kiểm tra & Xem trước → Nhập Kho. Khi có Hợp đồng bán ra, vào `/admin/contracts` bấm **`Nhập & Gán Key`** (hoặc bấm **`⚡ Bàn giao Key nhanh`** trên Header) → hệ thống tự chọn **`Rút FIFO từ Kho dự trữ`** → nhập số lượng cần xuất → bấm **Xác nhận bàn giao** (tự trừ tồn kho FIFO, tăng tiến độ Hợp đồng và phát hành Biên bản NĐ 30).
