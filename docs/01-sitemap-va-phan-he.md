# 01. Sitemap, Phân Tách Màn Hình & Ma Trận Phân Quyền

> **Nguyên tắc thiết kế màn hình (Không nhồi nhét):**
> Học từ hệ thống cũ và quy chuẩn của `robot-web` / `CIC ERP`: **Không gộp quá nhiều chức năng khác nhau vào chung 1 màn hình nhiều tab phức tạp**. Mỗi nghiệp vụ được tách thành **một trang riêng biệt, rõ trách nhiệm** nằm trong nhóm menu logic trên Sidebar `208px`, đồng thời hỗ trợ nút điều phối nhanh **`⚡ Bàn giao Key nhanh`** trên thanh công cụ để thao tác hàng ngày chỉ mất 60 giây.

---

## 1. Khu vực 1: Web Quản trị Nội bộ CIC (`/admin/**` – 6 Nhóm, 15 Màn hình chuyên biệt)

### Nhóm 1 – ĐIỀU HÀNH
| Màn hình | Đường dẫn | Chức năng chuyên biệt |
| :--- | :--- | :--- |
| **1. Tổng quan** | `/admin` | 5 thẻ KPI chính, nút nổi bật **`⚡ Bàn giao Key nhanh`**, dải thẻ trạng thái Vòng đời Key nền pastel, biểu đồ `Recharts` biến động kích hoạt/hết hạn theo tháng, tỷ trọng Key theo Hãng, danh sách Key sắp hết hạn cần chú ý. |

### Nhóm 2 – QUẢN LÝ BẢN QUYỀN *(Tách rõ từng khâu nghiệp vụ & văn bản pháp lý)*
| Màn hình | Đường dẫn | Đối chiếu Hệ thống Cũ & Chức năng |
| :--- | :--- | :--- |
| **2. Danh sách Key Khách hàng** | `/admin/customer-keys` | *(Kế thừa `Danh sách key KH quản lý`)*: Quản lý toàn bộ Key đang thuộc khách hàng; lọc sâu theo Key/MST/Sản phẩm/Trạng thái/MAC; **Kết nhập Excel & `Smart Paste` (`Ctrl+V`) 2 bước** (Preview kiểm lỗi $\rightarrow$ Lưu), nút **`⚡ Bàn giao Key nhanh`**, Xuất Excel, bấm **Kiểm tra Key ngay** qua API hãng; mở ngăn trượt xem chi tiết & tab **Lịch sử Key** (>20 thông số hãng). |
| **3. Kho dữ liệu Keys** | `/admin/key-pool` | *(Kế thừa `Kho dữ liệu Keys`)*: Quản lý riêng các lô mã Key nhập dự trữ từ hãng về nhưng **chưa gán cho khách hàng** (`Trong kho` / `Đã xuất cấp` / `Thu hồi`). Hỗ trợ `Smart Paste` / Import Excel vào kho và xuất cấp `FIFO` sang Hợp đồng/Khách hàng. |
| **4. Hợp đồng / Đợt cấp Key** | `/admin/contracts` | *(Nâng cấp gọn từ mục `Đơn hàng` cũ – bỏ phần tính thuế/kế toán rườm rà)*: Quản lý Hợp đồng / Đợt cấp bản quyền (Số HĐ, Ngày ký, Khách hàng, Đại lý nếu có, Sale phụ trách + Email Sale, số lượng mua vs. số lượng Key đã cấp). **Giai đoạn đầu tự nhập/import độc lập; sau này nối `CIC ERP` sẽ đổ thẳng vào đây.** |
| **5. Biên bản & Giấy xác nhận** | `/admin/handover-docs` | **Màn hình chuyên biệt quản lý Văn bản pháp lý chuẩn `Nghị định 30/2020/NĐ-CP`**: Lập, xem trước, tải xuống **`.pdf` chuẩn in A4 / `.docx` Word** cho *Biên bản bàn giao bản quyền (`BBBG-CIC`)* và *Giấy xác nhận quyền sử dụng (`GXN-CIC` phục vụ hồ sơ thầu)* kèm QR xác thực; tra cứu lịch sử văn bản đã phát hành hoặc thu hồi văn bản ghi sai. |
| **6. Yêu cầu Hỗ trợ / Đổi máy** | `/admin/support-requests` | Tiếp nhận các yêu cầu do IT Khách hàng gửi từ Cổng `qlkh.cic.com.vn` (xin hủy kích hoạt máy cũ hỏng ổ cứng, xin chuyển máy mới, hỏi gia hạn...) gắn trực tiếp với từng mã Key để Kỹ thuật xử lý. |

### Nhóm 3 – KHÁCH HÀNG & CỔNG PORTAL *(Tách riêng Hồ sơ Công ty và Tài khoản Đăng nhập)*
| Màn hình | Đường dẫn | Đối chiếu Hệ thống Cũ & Chức năng |
| :--- | :--- | :--- |
| **7. Danh sách Khách hàng** | `/admin/customers` | *(Kế thừa `Khách hàng`)*: Hồ sơ Doanh nghiệp / Cơ quan Nhà nước / Cá nhân; hỗ trợ **Tra cứu tự động tên & địa chỉ theo Mã số thuế (`Auto-lookup MST`)**, Import/Export Excel, xem 360° toàn bộ Hợp đồng, Biên bản & Key của đơn vị. |
| **8. Tài khoản Cổng Khách hàng** | `/admin/portal-accounts` | *(Kế thừa Mục 2.3 & tách quản lý tập trung)*: Quản lý tập trung toàn bộ người liên hệ có quyền đăng nhập `qlkh.cic.com.vn`; theo dõi trạng thái *Đang hoạt động / Khóa*, lần đăng nhập cuối, gửi email kích hoạt / đặt lại mật khẩu. |

### Nhóm 4 – SẢN PHẨM & DANH MỤC *(Tách riêng Sản phẩm và Danh mục thuộc tính động)*
| Màn hình | Đường dẫn | Đối chiếu Hệ thống Cũ & Chức năng |
| :--- | :--- | :--- |
| **9. Sản phẩm Phần mềm** | `/admin/products` | *(Kế thừa `Sản phẩm`)*: Khai báo phần mềm đa hãng, cơ chế tính hạn (*Theo gói hợp đồng* / *Vĩnh viễn* / *OpenAPI hãng tùy chọn*) và cấu hình **`Download & Setup Hub`** (*Link bộ cài `https://`, tài liệu hướng dẫn, lưu ý nhả key khi đổi máy*). |
| **10. Danh mục Thuộc tính** | `/admin/catalogs` | *(Kế thừa `Loại phần mềm`, `Kiểu license`, `Thời hạn license`, `Hình thức chuyển giao`)*: Quản trị động các danh mục chuẩn mà không cần sửa code. |

### Nhóm 5 – EMAIL & CẢNH BÁO TỰ ĐỘNG *(Tách rõ Mẫu mail, Luật nhắc hạn và Lịch sử gửi)*
| Màn hình | Đường dẫn | Đối chiếu Hệ thống Cũ & Chức năng |
| :--- | :--- | :--- |
| **11. Mẫu Email thông báo** | `/admin/email-templates` | *(Kế thừa `Mẫu email`)*: Soạn thảo & Preview các mẫu email (*Cấp tài khoản, Mã OTP đăng nhập, Quên mật khẩu, Bàn giao Key, Cảnh báo hết hạn, Chăm sóc sau kích hoạt*). |
| **12. Cấu hình Lịch nhắc hạn** | `/admin/alert-rules` | Giao diện trực quan bật/tắt và chọn mẫu email cho từng mốc ngày (`-60, -30, 0, +30` ngày hết hạn; `365, 730` ngày sau kích hoạt), tự động báo cho Email Sale phụ trách. |
| **13. Lịch sử & Hàng đợi Email**| `/admin/email-logs` | *(Kế thừa `Trao đổi KH` & `Lịch sử Email`)*: Xem danh sách email chờ gửi / đã gửi / lỗi gửi, xem lại nội dung và bấm **`Gửi lại (Resend)`**. |

### Nhóm 6 – QUẢN TRỊ HỆ THỐNG
| Màn hình | Đường dẫn | Chức năng chuyên biệt |
| :--- | :--- | :--- |
| **14. Tài khoản & Phân quyền** | `/admin/users` | Gồm **2 Tab chuyên sâu**: (1) *Danh sách Nhân sự* (quản lý tài khoản, phạm vi dữ liệu *Toàn công ty / Theo Đơn vị / Theo HĐ phụ trách*, lịch sử đăng nhập, khóa/reset mật khẩu, ghi đè quyền riêng) và (2) *Vai trò & Ma trận Phân quyền* (bảng công tắc gạt `Xem / Tạo-Sửa / Xóa / Xuất Biên bản NĐ30 / Check API hãng` chi tiết theo từng phân hệ, hỗ trợ tạo thêm vai trò tùy chỉnh). |
| **15. Kết nối & Nhật ký Audit**| `/admin/integrations`<br/>`/admin/audit-logs` | Cấu hình SMTP, công tắc Bật/Tắt OpenAPI hãng (tắt mặc định), thông tin pháp nhân người ký mặc định CIC cho Biên bản NĐ30, **cổng chờ kết nối `CIC ERP`**, và tra cứu `Audit Logs`. |

---

## 2. Khu vực 2: Cổng IT Khách hàng (`/portal/**` – `qlkh.cic.com.vn` – 5 Màn hình tách biệt)

| STT | Menu trên Portal | Đường dẫn | Chức năng dành cho IT Khách hàng |
| :---: | :--- | :--- | :--- |
| **0** | Xác thực Kép | `/portal/login`, `/portal/forgot-password`, `/portal/reset-password` | Đăng nhập nhanh không cần nhớ mật khẩu bằng **`Email OTP 6 chữ số`** hoặc bằng Mật khẩu truyền thống. |
| **1** | **Tổng quan Bản quyền** | `/portal` | Thẻ KPI thống kê nhanh bản quyền của đơn vị (Tổng số key, Đang gán máy, Dự phòng trống, Sắp hết hạn) & danh sách cảnh báo sắp hết hạn *(không làm phân hệ Báo cáo rườm rà; trích xuất số liệu dùng ngay Xuất Excel trên bảng Key)*. |
| **2** | **Bản quyền CIC cung cấp**| `/portal/cic-keys` | Khóa cứng thông tin gốc do CIC cấp; tích hợp nút **`⬇ Tải bộ cài & Hướng dẫn`** theo sản phẩm; hỗ trợ **Sửa nhanh tại chỗ như Excel (`Inline Grid Editing`)**, tạo **`🔗 Link Kỹ sư tự khai báo máy`** (dùng 1 lần), tải lại Giấy xác nhận bản quyền và Xuất/Nhập Excel phân bổ máy. |
| **3** | **Phần mềm Tự quản lý** | `/portal/internal-keys` | Nơi IT khách hàng toàn quyền *Thêm mới / Chỉnh sửa / Xóa / Xuất-Nhập Excel* các phần mềm mua ngoài CIC để quản lý tập trung toàn bộ tài sản phần mềm của doanh nghiệp. |
| **4** | **Yêu cầu Hỗ trợ Kỹ thuật**| `/portal/support` | Tạo phiếu yêu cầu hỗ trợ gắn với mã Key cụ thể (*Xin reset kích hoạt đổi máy, hỏi gia hạn*) và theo dõi phản hồi từ CIC. |
| **5** | **Hồ sơ Tài khoản** | `/portal/profile` | Cập nhật thông tin người liên hệ và Đổi mật khẩu. |

---

## 3. Khu vực 3: Liên Kết Xác Thực Công Khai & Giao Máy Phạm Vi Hẹp (Không Cần Tài Khoản)

| Đường dẫn | Đối tượng sử dụng | Phạm vi hiển thị & Chốt chặn bảo mật |
| :--- | :--- | :--- |
| `/verify/[code]` | Chủ đầu tư chấm thầu, Kiểm toán viên, Kế toán quét mã QR trên Biên bản / Giấy xác nhận | Chỉ hiển thị trạng thái xác thực văn bản hợp pháp (*Đơn vị thụ hưởng, MST, Hợp đồng, Chủng loại phần mềm, Số lượng, Thời hạn*). **CẤM TUYỆT ĐỐI hiển thị chuỗi Mã Key kích hoạt hoặc thông tin máy tính nội bộ.** |
| `/checkin/[token]` | Kỹ sư / Nhân viên của khách hàng nhận link giao 1 bộ phần mềm từ phòng IT nội bộ | Chỉ hiển thị đúng **01 bản quyền được giao** (kèm link tải bộ cài + hướng dẫn lệnh `hostname & getmac`) để điền *Họ tên, Phòng ban, Tên máy, Mã MAC*. **Tự động hủy hiệu lực link ngay sau 01 lần gửi thành công.** |

---

## 4. Ma Trận Phân Quyền (RBAC)

| Quyền thao tác | `super_admin` | `license_operator` | `sales_viewer` | `portal_customer` |
| :--- | :---: | :---: | :---: | :---: |
| Xem Dashboard, Tra cứu Khách hàng, Hợp đồng, Biên bản, Danh sách Key | ✅ Toàn bộ | ✅ Toàn bộ | ✅ Xem & Tải GXN | ✅ Chỉ công ty mình |
| Quản lý Sản phẩm (+ Download Hub), Danh mục, Khách hàng, Hợp đồng | ✅ | ✅ | ❌ | ❌ |
| `⚡ Bàn giao nhanh`, Nhập Kho Keys, Import/`Smart Paste`, Phát hành Biên bản NĐ30 | ✅ | ✅ | ❌ | ❌ |
| Mở / Khóa tài khoản Portal Khách hàng & Xử lý Yêu cầu Hỗ trợ | ✅ | ✅ | ❌ | ❌ |
| Sửa nhanh (`Inline Edit`), Tạo link `Self-Checkin` & Xuất Excel danh sách Key | ✅ | ✅ | ❌ | ✅ (`/portal/cic-keys`) |
| Thêm / Sửa / Xóa Phần mềm nội bộ mua ngoài (`isCicProvided=false`) | ✅ (Xem hỗ trợ) | ✅ (Xem hỗ trợ) | ❌ | ✅ (`/portal/internal-keys`) |
| Quản lý Mẫu Email, Quy tắc Nhắc hạn, Cấu hình SMTP / API / ERP | ✅ | ❌ | ❌ | ❌ |
| Quản lý Nhân sự nội bộ & Xem Nhật ký Audit toàn hệ thống | ✅ | ❌ | ❌ | ❌ |
