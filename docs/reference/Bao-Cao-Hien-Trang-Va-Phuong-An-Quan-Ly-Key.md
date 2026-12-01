# BÁO CÁO HIỆN TRẠNG HỆ THỐNG QUẢN LÝ KEY & ĐỀ XUẤT PHƯƠNG ÁN XÂY DỰNG MỚI

## 1. Hiện trạng hệ thống và luồng vận hành hiện tại

Hệ thống hiện tại được xây dựng từ giai đoạn công ty sử dụng Bitrix, bao gồm **02 trang web** hoạt động trên cùng một cơ sở dữ liệu: **Trang Quản trị nội bộ** (`103.237.145.100:8080/app` dành cho nhân viên CIC) và **Cổng Khách hàng** (`qlkh.cic.com.vn` dành cho bộ phận IT của khách hàng).

### Luồng vận hành thực tế gồm 05 bước:

```mermaid
flowchart LR
    B1["1. Tạo Khách hàng\n& Sản phẩm\n(Từ Bitrix / Nhập tay)"] --> B2["2. Mở tài khoản\ncho Khách hàng\n& Gửi email"]
    B2 --> B3["3. Cấp Key cho Khách\n(Qua Đơn hàng hoặc\nImport Excel trực tiếp)"]
    B3 --> B4["4. Khách quản lý Key\ntrên qlkh.cic.com.vn\n(Gán Máy/MAC/Phòng ban)"]
    B4 --> B5["5. Tự động Check hạn\nqua API hãng &\nGửi Email nhắc hạn"]
```

1. **Bước 1 — Chuẩn bị dữ liệu Khách hàng & Sản phẩm (Trên Trang Quản trị):**
   - *Khách hàng & Liên hệ:* Hệ thống đồng bộ thông tin khách hàng và người liên hệ từ Bitrix về (hoặc nhân viên tự nhập tay thông tin công ty, mã số thuế, địa chỉ, người liên hệ).
   - *Sản phẩm:* Nhân viên tự khai báo danh mục loại phần mềm, kiểu bản quyền, thời hạn và tên sản phẩm trên trang quản trị.
2. **Bước 2 — Mở tài khoản đăng nhập cho Khách hàng (Trên Trang Quản trị):**
   - Trong chi tiết mỗi Khách hàng có danh sách *Tài khoản quản lý* (chứa các người liên hệ của công ty đó).
   - Nếu chỉ lưu thông tin thì để trống; nếu muốn cấp quyền vào web quản lý key thì nhân viên **tích chọn "Đăng nhập hệ thống"**, đặt tên tài khoản/mật khẩu và bấm **Gửi email** thông báo cho khách hàng.
3. **Bước 3 — Cấp danh sách mã Key cho Khách hàng (Trên Trang Quản trị):**
   - *Theo thiết kế ban đầu:* Nhập mã key vào *Kho dữ liệu Keys* $\rightarrow$ lập *Đơn hàng* (chọn khách, chọn sản phẩm, dán mã key) $\rightarrow$ *Duyệt đơn* $\rightarrow$ *Xuất hàng* để key tự đồng bộ sang danh sách của khách.
   - *Theo thực tế vận hành:* Để nhanh gọn, nhân viên vào thẳng mục **Danh sách key khách hàng quản lý** và bấm **Kết nhập Excel** (hoặc thêm mới) để đẩy trực tiếp lô mã Key gắn cho công ty khách hàng.
4. **Bước 4 — Khách hàng quản lý phân bổ nội bộ (Trên `qlkh.cic.com.vn`):**
   - IT của khách hàng đăng nhập vào xem toàn bộ danh sách Key do CIC cung cấp, sau đó bấm vào từng dòng Key để tự ghi chú người dùng trong nội bộ công ty họ: *Trạng thái (Đang sử dụng / Chưa sử dụng), Tên máy / Mã tài sản, Mã MAC, Họ tên người dùng, Email/SĐT, Phòng ban, Ghi chú*.
   - Ngoài ra, khách hàng có nút dấu **`+`** để tự nhập thêm các key phần mềm mua từ nhà cung cấp khác nhằm gom toàn bộ bản quyền của đơn vị về quản lý chung một nơi. Mọi thông tin khách cập nhật đều hiển thị chung trên trang Quản trị của CIC.
5. **Bước 5 — Tự động kiểm tra hạn từ Hãng & Gửi Email nhắc hạn (Chạy ngầm):**
   - *Kiểm tra trạng thái Key:* Hệ thống định kỳ gọi API sang máy chủ hãng GstarCAD (hoặc nhân viên bấm nút *Kiểm tra key*) để cập nhật trạng thái thực tế (*Chưa kích hoạt / Đã kích hoạt / Hết hạn*, ngày kích hoạt, ngày hết hạn) và lưu lịch sử chi tiết.
   - *Gửi email tự động:* Hàng tối hệ thống tự quét và gửi email cảnh báo cho khách hàng theo các mốc cấu hình sẵn (trước khi hết hạn 30 ngày, đúng ngày hết hạn, quá hạn 30–60 ngày; hoặc chăm sóc sau kích hoạt 1 năm, 2 năm).

### Các điểm cần nâng cấp khi xây dựng Web mới:
- Công ty hiện đã chuyển từ Bitrix sang vận hành tập trung trên **`CIC ERP`**.
- Cần chuẩn hóa bảo mật cho cổng `qlkh.cic.com.vn` (bổ sung HTTPS, mã hóa mật khẩu, thêm chức năng *Quên mật khẩu*) và **khóa không cho khách hàng sửa/xóa nhầm thông tin gốc của Key do CIC cấp** (chỉ cho sửa thông tin máy tính/người dùng nội bộ).
- Mở rộng cơ chế theo dõi hạn bản quyền cho **nhiều hãng phần mềm khác** mà công ty đang cung cấp (*SketchUp, Plaxis, HTRI...*) bên cạnh việc gọi API của GstarCAD/enjiCAD.
- Bổ sung cơ chế tự động thông báo cho nhân viên Sale phụ trách khi key của khách hàng sắp hết hạn để chủ động chào gia hạn.

---

## 2. Đề xuất 02 Phương án xây dựng Hệ thống Mới

Hệ thống mới gồm **Web Quản trị nội bộ** và **Cổng Khách hàng `qlkh.cic.com.vn`** với giao diện hiện đại, Dashboard thống kê trực quan, bảo mật chuẩn và hỗ trợ quản lý hạn đa hãng phần mềm.

> **Khả năng mở rộng linh hoạt:** Cấu trúc dữ liệu của hệ thống mới được thiết kế tương thích sẵn, do đó **hoàn toàn có thể vận hành độc lập trước (Phương án 1) và bật kết nối với `CIC ERP` bổ sung bất kỳ lúc nào về sau (Phương án 2)** mà không phải sửa lại luồng nghiệp vụ cốt lõi.

---

### Phương án 1: Vận hành Độc lập hoàn toàn *(Giữ nguyên mô hình luồng hiện tại)*

#### Luồng hoạt động cụ thể:
1. **Trên Web Quản trị:**
   - Nhân viên CIC tự khai báo danh mục *Sản phẩm* và *Khách hàng* (hỗ trợ Import Excel danh sách khách hàng để thao tác nhanh).
   - Mở tài khoản đăng nhập Portal cho người liên hệ của khách và bấm gửi email kích hoạt tự động (có chức năng *Quên mật khẩu*).
   - Khi cấp bản quyền: Chọn Khách hàng + Sản phẩm (nhập số hợp đồng và email Sale tham chiếu nếu có) $\rightarrow$ **Kết nhập Excel / Dán danh sách mã Key** (hoặc xuất từ Kho Keys) để giao vào tài khoản khách hàng.
2. **Trên Cổng Khách hàng (`qlkh.cic.com.vn`):**
   - IT Khách hàng đăng nhập xem Dashboard tổng quan (Tổng số key, Đang dùng, Chưa kích hoạt, Sắp hết hạn).
   - Với Key do CIC cấp: Các thông tin gốc (*Mã Key, Tên phần mềm, Thời hạn*) được khóa cố định tránh xóa nhầm; khách hàng thoải mái cập nhật *Tên máy, Mã MAC, Người dùng, Phòng ban, Ghi chú* và xuất/nhập Excel nội bộ.
   - Với phần mềm khách mua ngoài CIC: Giữ nguyên nút **`+`** để khách tự thêm mới, sửa, xóa độc lập.
3. **Chạy ngầm tự động:**
   - Sản phẩm hãng GstarCAD/enjiCAD tự động đồng bộ trạng thái & hạn qua API hãng; các hãng phần mềm khác tự động tính ngày hết hạn theo thời hạn gói (VD: 12/24/36 tháng kể từ ngày cấp).
   - Tự động gửi email nhắc hạn cho khách hàng và gửi CC cho email nội bộ/Sale đã khai báo.

- **Đánh giá:** Chủ động và đơn giản nhất vì tách biệt hoàn toàn, không cần phối hợp kỹ thuật liên hệ thống; tuy nhiên nhân viên vẫn phải nhập lại thông tin Khách hàng, Sản phẩm và Hợp đồng đã có bên `CIC ERP`.

---

### Phương án 2: Kết nối Hợp đồng từ `CIC ERP` kết hợp Luồng hiện tại *(Hybrid)*

#### Luồng hoạt động cụ thể:
1. **Trên Web Quản trị (Kết hợp song song 2 luồng cấp Key):**
   - *Danh mục Sản phẩm:* Do số lượng đầu mục phần mềm không nhiều và cần gắn cấu hình kỹ thuật riêng của bản quyền (kiểu license, thời hạn, cơ chế check API hãng), nhân viên chủ động khai báo trực tiếp trên Web Key (hoặc hệ thống tự gợi ý tạo nhanh nếu gặp tên phần mềm mới từ hợp đồng chuyển sang).
   - *Kết nối Hợp đồng & Khách hàng từ `CIC ERP`:* Hệ thống chỉ cần gọi **01 API duy nhất** lấy các **Hợp đồng bán Phần mềm** (đã kèm sẵn thông tin Khách hàng, Người liên hệ và các dòng phần mềm mua trong hợp đồng đó).
   - *Luồng 1 — Cấp Key theo Hợp đồng từ `CIC ERP`:* Khi có hợp đồng mới trên ERP, hồ sơ Khách hàng tự động được tạo/cập nhật trên Web Key. Nhân viên chỉ cần chọn Hợp đồng (đã hiện sẵn Khách hàng, phần mềm & số lượng mua, tên & email Sale chủ trì) $\rightarrow$ **Kết nhập Excel / Dán lô mã Key** và tích gửi email tài khoản cho người liên hệ của khách.
   - *Luồng 2 — Cấp Key trực tiếp như luồng cũ (Không bắt buộc qua Hợp đồng ERP):* Nhân viên vẫn có toàn quyền tự thêm mới Khách hàng, chọn Sản phẩm và **Kết nhập Excel / Thêm mới Key trực tiếp** như Phương án 1 (dùng cho key dùng thử Trial, key bảo hành/đổi máy, khách lẻ hoặc dữ liệu lịch sử cũ).
2. **Trên Cổng Khách hàng (`qlkh.cic.com.vn`):**
   - Giống hệt Phương án 1 (Dashboard thống kê, cập nhật *Tên máy / Mã MAC / Người dùng / Phòng ban*, khóa xóa nhầm key CIC cấp, giữ nút **`+`** cho khách tự quản lý thêm phần mềm mua ngoài).
3. **Chạy ngầm tự động:**
   - Kiểm tra hạn qua API hãng (GstarCAD/enjiCAD) kết hợp tự động tính hạn theo gói cho các hãng khác.
   - Khi key sắp hết hạn, ngoài việc gửi email cho khách hàng, hệ thống **tự động gửi email cảnh báo về đúng địa chỉ email của nhân viên Sale chủ trì hợp đồng đó** (lấy sẵn từ `CIC ERP`) để chủ động chăm sóc gia hạn.

- **Đánh giá:** Tối giản việc tích hợp (chỉ cần 01 API lấy Hợp đồng phần mềm từ `CIC ERP`), giảm nhập liệu lại thông tin khách hàng/hợp đồng, chuẩn hóa đồng nhất Mã số thuế với `CIC ERP`, vừa bám sát hợp đồng kinh doanh vừa giữ trọn sự linh hoạt của luồng nhập trực tiếp cũ và hỗ trợ tốt cho Sale tái ký gia hạn.

---

### Bảng so sánh tổng hợp

| Tiêu chí so sánh | Hệ thống Hiện tại | Phương án 1: Độc lập hoàn toàn | Phương án 2: Kết nối `CIC ERP` + Luồng cũ |
| :--- | :--- | :--- | :--- |
| **Danh mục Sản phẩm** | Tự khai báo trên Web Key | Tự khai báo trên Web Key (số lượng ít, gắn cấu hình license) | Tự khai báo trên Web Key (+ gợi ý thêm nhanh từ dòng SP trên HĐ) |
| **Nguồn dữ liệu Khách hàng** | Đồng bộ từ Bitrix + Nhập tay | Tự nhập tay / Import Excel trên Web Key | **Tự động lấy kèm theo Hợp đồng từ `CIC ERP`** (+ vẫn cho thêm tay) |
| **Thao tác cấp Key cho khách** | Lập Đơn hàng riêng hoặc Import Excel thẳng | Chọn KH/SP + Import Excel lô mã Key | **Chọn Hợp đồng từ ERP rồi nạp Key** + **Giữ nguyên Import trực tiếp** |
| **Mở tài khoản cho khách** | Tích mở trong hồ sơ KH & gửi mail (lộ mật khẩu thô) | Tích mở & gửi mail bảo mật, có *Quên mật khẩu* | Tích mở từ liên hệ HĐ/KH & gửi mail bảo mật, có *Quên mật khẩu* |
| **Cổng Khách hàng (`qlkh.cic.com.vn`)** | Giao diện cũ, lỗi HTTPS, dễ xóa nhầm key CIC | Giao diện mới, HTTPS, Dashboard, khóa xóa nhầm, giữ nút `+` | Giao diện mới, HTTPS, Dashboard, khóa xóa nhầm, giữ nút `+` |
| **Theo dõi hạn phần mềm** | Chỉ qua API hãng GstarCAD | API GstarCAD + Tự tính hạn theo gói cho các hãng khác | API GstarCAD + Tự tính hạn theo gói cho các hãng khác |
| **Báo Sale khi sắp hết hạn** | Chỉ gửi mail KH & CC `info@cic.com.vn` | Cần nhập tay email Sale nếu muốn báo riêng | **Tự động gửi đúng Email Sale chủ trì lấy từ Hợp đồng ERP** |
| **Khả năng chuyển đổi** | Đang vận hành | Có thể nâng cấp nối `CIC ERP` bất kỳ lúc nào về sau | Vận hành đầy đủ cả tự động và thủ công |

---

## 3. Đặc tả API và Trường dữ liệu cần lấy từ `CIC ERP` *(Áp dụng cho Phương án 2)*

Do danh mục Sản phẩm phần mềm có số lượng ít nên tự quản lý trực tiếp trên Web Key, đồng thời không cần đồng bộ hàng chục nghìn công ty không mua phần mềm trên ERP, Web Quản lý Key **chỉ cần kết nối đúng 01 API duy nhất** dưới đây:

### API duy nhất: Lấy danh sách Hợp đồng có sản phẩm thuộc nhóm `Phần mềm`
*Mục đích:* Lấy các hợp đồng bán phần mềm để nhân viên chọn nạp Key nhanh, đồng thời **tự động tạo/cập nhật hồ sơ Khách hàng mua phần mềm** và đối chiếu phần mềm/số lượng cần cấp ngay từ dữ liệu của Hợp đồng.

| Nhóm thông tin trong API | Trường dữ liệu cần lấy | Mục đích sử dụng trên Web Quản lý Key |
| :--- | :--- | :--- |
| **1. Thông tin chung Hợp đồng** | - `ID Hợp đồng` & `Số hợp đồng` *(VD: HĐ_424/DCS_CIC_2026)*<br/>- `Ngày ký` & `Trạng thái hợp đồng / Tiến trình CLM`<br/>- `Đơn vị chủ trì` *(VD: Trung tâm DCS, CSS, HCM)*<br/>- `Họ tên Sale chủ trì` & **`Email Sale chủ trì`**<br/>- `Ghi chú hợp đồng` | Hiển thị danh sách hợp đồng chờ cấp key; gắn mã hợp đồng vào lô Key; lưu Email của Sale chủ trì để tự động gửi cảnh báo khi lô key này sắp hết hạn. |
| **2. Thông tin Khách hàng & Liên hệ (Đính kèm theo HĐ)** | - `ID Công ty` & **`Mã số doanh nghiệp (MST)`**<br/>- `Tên công ty` & `Tên viết tắt`<br/>- `Vai trò` *(Khách hàng / Đại lý phân phối)*<br/>- `Địa chỉ`, `Tỉnh/TP`, `SĐT / Email công ty`<br/>- `Khách hàng sử dụng cuối` *(nếu HĐ ký qua Đại lý, gồm MST & Tên)*<br/>- `Danh sách người liên hệ` gắn với KH/HĐ *(Họ tên, Chức vụ, **Email**, SĐT)* | Tự động tạo mới hoặc cập nhật hồ sơ Khách hàng trên Web Key theo đúng Mã số thuế; hiển thị sẵn danh sách người liên hệ để Admin tích cấp tài khoản đăng nhập `qlkh.cic.com.vn`. |
| **3. Danh sách Phần mềm trong Hợp đồng** | Mảng các dòng hàng có `Danh mục = Phần mềm` trong HĐ:<br/>- `Mã sản phẩm` & `Tên phần mềm` *(VD: Phần mềm SketchUp Studio – 12 tháng)*<br/>- `Đơn vị tính` *(Bộ / Gói)* & `Hãng / Nhà cung cấp` *(VD: Trimble / Techdata)*<br/>- **`Số lượng (SL)`** *(VD: 8)* | Xác định hợp đồng mua phần mềm nào (để khớp với danh mục Sản phẩm trên Web Key hoặc gợi ý thêm nhanh nếu là phần mềm mới) và đối chiếu đủ/thiếu số lượng khi Import danh sách mã Key. |
