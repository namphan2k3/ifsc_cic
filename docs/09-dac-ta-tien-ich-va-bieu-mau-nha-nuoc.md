# 09. Đặc Tả Chi Tiết 8 Tiện Ích "Chống Lười" & Hệ Thống Biểu Mẫu Bàn Giao Chuẩn Hành Chính Nhà Nước (`Nghị định 30/2020/NĐ-CP`)

> [!IMPORTANT]
> **MỤC ĐÍCH CỦA TÀI LIỆU NÀY:**
> Từ bài học thực tế trên hệ thống cũ (`:8080` và `qlkh.cic.com.vn`) — nơi nhân viên bỏ trống `Đơn hàng` / `Kho Key` vì thao tác rườm rà, còn IT Khách hàng bỏ trắng 99% cột `Tên máy / Mã MAC / Phòng ban` vì ngại nhập tay từng dòng và quên mật khẩu — tài liệu này khóa chặt **logic nghiệp vụ, quy chuẩn pháp lý hành chính Nhà nước, luồng dữ liệu, xử lý ngoại lệ (Edge Cases) và rào chắn bảo mật** cho **08 tiện ích trọng tâm**.
> Khi triển khai code ở các Phase 1 $\rightarrow$ 5, mọi AI Agent và lập trình viên **bắt buộc đọc và cài đặt đúng 100%** các quy tắc dưới đây.

---

## MỤC 1. Hệ Thống Văn Bản Bàn Giao & Xác Nhận Bản Quyền Chuẩn Hành Chính Nhà Nước (`Nghị định 30/2020/NĐ-CP`)

### 1.1. Tại sao phải tách bạch 02 loại văn bản pháp lý?
Khách hàng trọng yếu của **CIC** bao gồm nhiều Cơ quan Nhà nước, Tập đoàn/Tổng công ty Nhà nước (*EVN, các Công ty Điện lực tỉnh, Ban Quản lý Dự án Đầu tư Xây dựng, Sở/Viện, Trường Đại học công lập*) và các Doanh nghiệp Tư vấn – Xây dựng lớn. Trong thực tế nghiệm thu và đấu thầu, khách hàng cần **02 loại văn bản có mục đích pháp lý hoàn toàn khác nhau**:

| Tiêu chí | Loại 1: **Biên bản Bàn giao Bản quyền Phần mềm** (`handover_minute`) | Loại 2: **Giấy Xác nhận Quyền Sử dụng Phần mềm** (`usage_certificate`) |
| :--- | :--- | :--- |
| **Mục đích sử dụng** | Đóng vào **Hồ sơ nghiệm thu – thanh quyết toán** gửi Phòng Kế toán, Phòng Kế hoạch Vật tư, Kho bạc Nhà nước hoặc Kiểm toán nội bộ. | Đính kèm vào **Hồ sơ dự thầu (`E-HSDT` trên `muasamcong`)** để chứng minh năng lực phần mềm hợp pháp, hoặc trình Đoàn kiểm tra bản quyền mà **không làm lộ giá hợp đồng và không lộ mã Key thật**. |
| **Chủ thể ký** | **Song phương (02 bên)**: Đại diện Bên Giao (CIC) và Đại diện Bên Nhận (Chủ đầu tư / Khách hàng) cùng ký tên, đóng dấu đỏ hoặc ký số USB Token (`CA`). | **Đơn phương (01 bên)**: Công ty CP Công nghệ và Tư vấn CIC phát hành với tư cách Nhà phân phối / Đối tác ủy quyền chính thức. |
| **Số & Ký hiệu chuẩn** | `Số: [02+ chữ số]/[Năm]/BBBG-CIC` *(VD: `Số: 05/2026/BBBG-CIC`)* | `Số: [02+ chữ số]/[Năm]/GXN-CIC` *(VD: `Số: 05/2026/GXN-CIC`)* |
| **Hiển thị Mã Key** | Cho phép chọn **Hiện đầy đủ (`full`)** (lô ít key, lưu tủ hồ sơ mật) hoặc **Che bảo mật (`masked`: `XXXX-••••-9A2F`)** kèm dẫn chiếu bàn giao điện tử qua `qlkh.cic.com.vn`. | **Bắt buộc ẩn chuỗi Mã Key (`summary_only`)**: Chỉ xác nhận Chủng loại phần mềm, Phiên bản, Hãng SX, Số lượng bản quyền hợp pháp và Thời hạn hiệu lực. |
| **Ngôn ngữ** | Tiếng Việt hành chính chuẩn `Nghị định 30/2020/NĐ-CP`. | Tiếng Việt chuẩn `NĐ30` hoặc tùy chọn **Song ngữ Việt – Anh** (phục vụ gói thầu vốn ODA / liên danh quốc tế). |
| **Mã QR Xác thực** | Có — dẫn tới trang xác thực tính hợp lệ của Biên bản (`/verify/[code]`). | Có — dẫn tới trang xác thực trực tuyến để Tổ chuyên gia chấm thầu / Kiểm toán quét đối chiếu ngay. |

---

### 1.2. Quy chuẩn Thể thức & Kỹ thuật Trình bày Bắt buộc theo Phụ lục I – Nghị định 30/2020/NĐ-CP
> [!WARNING]
> **QUY TẮC TÁCH BIỆT GIAO DIỆN WEB VÀ BẢN IN HÀNH CHÍNH:**
> - Giao diện ứng dụng Web tuân thủ Design System `CIC ERP` (duy nhất 01 font `Roboto` `font-sans tabular-nums`, nền `slate-50`, điểm nhấn cam).
> - Tuy nhiên, **Engine xuất Văn bản hành chính (`PDF` & `.docx`) BẮT BUỘC tuân thủ tuyệt đối Phụ lục I – Nghị định 30/2020/NĐ-CP ngày 05/3/2020 của Chính phủ**: chỉ dùng mực đen `#000000` trên nền trắng tinh `#FFFFFF` và phông chữ **`Times New Roman`** (Unicode `TCVN 6909:2001`). Tuyệt đối không đem màu xám nhạt `slate-400` hay khung bo tròn kiểu Web vào văn bản hành chính Nhà nước (vì khi in laser đen trắng hoặc photocopy đóng dấu giáp lai sẽ bị mờ nét).

#### Bảng thông số kỹ thuật trang in A4 bất biến:
1. **Khổ giấy**: A4 đứng (`210 mm × 297 mm`).
2. **Định lề trang (Margins)**:
   - **Lề trên (Top)**: `20 mm` (`2,0 cm` cách mép trên).
   - **Lề dưới (Bottom)**: `20 mm` (`2,0 cm` cách mép dưới).
   - **Lề trái (Left)**: **`30 mm` (`3,0 cm` cách mép trái)** — *Bắt buộc chừa đủ 3cm để đóng ghim / khâu gáy hồ sơ nghiệm thu và đóng dấu giáp lai mà không mất chữ*.
   - **Lề phải (Right)**: `15 mm` (`1,5 cm` cách mép phải).
3. **Phần Quốc hiệu – Tiêu ngữ & Tên đơn vị ban hành (Bảng ẩn viền 2 cột tỷ lệ `42% - 58%` ở đầu trang 1)**:
   - **Cột trái (`42%`, căn giữa)**:
     - Tên đơn vị ban hành: **`CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ TƯ VẤN CIC`** (`Times New Roman`, **IN HOA, đứng, đậm, cỡ `12pt`**, có thể ngắt thành 2 dòng cân đối: dòng 1 `CÔNG TY CỔ PHẦN`, dòng 2 `CÔNG NGHỆ VÀ TƯ VẤN CIC`).
     - Đường kẻ ngang bên dưới: Nét liền mảnh (`0.5pt`), độ dài bằng **`1/3` đến `1/2`** độ dài dòng chữ phía trên và đặt chính giữa.
     - Số, ký hiệu văn bản (cách dưới đường kẻ `6pt`): `Số: 05/2026/BBBG-CIC` (`Times New Roman`, đứng, thường, cỡ `13pt`; **số nhỏ hơn 10 bắt buộc ghi số `0` phía trước**).
   - **Cột phải (`58%`, căn giữa)**:
     - Quốc hiệu: **`CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM`** (`Times New Roman`, **IN HOA, đứng, đậm, cỡ `12.5pt`**).
     - Tiêu ngữ: **`Độc lập - Tự do - Hạnh phúc`** (`Times New Roman`, **in thường, đứng, đậm, cỡ `13.5pt`**; chữ cái đầu mỗi cụm viết hoa, giữa các cụm có gạch nối kèm khoảng trắng ` - `).
     - Đường kẻ ngang dưới Tiêu ngữ: Nét liền mảnh (`0.5pt`), **có độ dài bằng chính xác 100% độ dài dòng chữ `Độc lập - Tự do - Hạnh phúc`**.
     - Địa danh và ngày tháng năm (cách dưới đường kẻ `6pt`): *`Hà Nội, ngày 05 tháng 02 năm 2026`* (`Times New Roman`, **in nghiêng, thường, cỡ `13pt`**; **quy tắc sắt NĐ30**: các ngày `< 10` và các tháng `1, 2` bắt buộc có chữ số `0` đứng trước, ví dụ `ngày 05 tháng 01`, `tháng 02`, còn từ tháng 3 đến tháng 12 viết `tháng 3`..`tháng 12`).
4. **Tên loại văn bản & Trích yếu**:
   - Tên loại: **`BIÊN BẢN BÀN GIAO BẢN QUYỀN PHẦN MỀM`** (hoặc **`GIẤY XÁC NHẬN QUYỀN SỬ DỤNG PHẦN MỀM`**) — `IN HOA, đứng, đậm, cỡ 14pt`, căn giữa, cách trên `12pt`.
   - Dòng trích yếu phụ bên dưới: **`(Theo Hợp đồng kinh tế số: .../... ký ngày .../.../......)`** — `Đứng, đậm, cỡ 13pt`, căn giữa.
5. **Định dạng Nội dung, Bảng biểu & Đánh số trang**:
   - Đoạn văn chính: `Times New Roman`, đứng, thường, cỡ `13pt` (hoặc `13.5pt`), giãn dòng `1.15 – 1.25`, khoảng cách đoạn `6pt`, lùi đầu dòng `10 mm` (`1,0 cm`). Phần *"Căn cứ..."* trình bày chữ *in nghiêng*, kết thúc mỗi căn cứ bằng dấu chấm phẩy (`;`), dòng căn cứ cuối cùng kết thúc bằng dấu chấm (`.`).
   - Bảng danh mục phần mềm bàn giao: Viền bảng nét liền mảnh `0.5pt` màu đen `#000000`, tiêu đề cột in đậm cỡ `11.5pt` lặp lại tự động khi sang trang mới (`thead { display: table-header-group }`), nội dung bảng cỡ `11.5pt`. **Riêng cột Mã kích hoạt (`License Key`)**: dùng phông đơn cách rõ nét (`Consolas` / `Courier New` cỡ `10.5pt`) để phân biệt tuyệt đối số `0` với chữ `O`, số `1` với chữ `I`/`l` khi in ra giấy.
   - **Quy tắc chống đứt trang khối Chữ ký (`Signature Orphan Prevention`)**: Khối điều khoản cuối + Bảng chữ ký 2 bên + Khoảng trống đóng dấu (`chiều cao tối thiểu 38 mm`) phải bọc trong khối `page-break-inside: avoid` (kèm tối thiểu 1 dòng điều khoản đi cùng để không bao giờ xảy ra lỗi trang cuối chỉ trơ trọi mỗi 2 chữ ký!).
   - **Quy tắc đánh số trang chuẩn Điều 12 Phụ lục I NĐ30**: Đánh bằng chữ số Ả Rập (`2`, `3`...), cỡ `13pt`, kiểu chữ đứng, căn giữa ở phần **lề trên** của văn bản; **TUYỆT ĐỐI KHÔNG hiển thị số trang trên trang thứ nhất**.

---

### 1.3. Khung Bố Cục Mẫu Chuẩn "Biên Bản Bàn Giao Bản Quyền Phần Mềm"

```text
   CÔNG TY CỔ PHẦN                   CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
CÔNG NGHỆ VÀ TƯ VẤN CIC                  Độc lập - Tự do - Hạnh phúc
     ───────────                         ───────────────────────────
Số: 05/2026/BBBG-CIC                     Hà Nội, ngày 05 tháng 12 năm 2026

                 BIÊN BẢN BÀN GIAO BẢN QUYỀN PHẦN MỀM
        (Theo Hợp đồng kinh tế số: 128/2026/HĐKT-CIC ngày 01/12/2026)

    Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015 và Luật Sở
hữu trí tuệ hiện hành;
    Căn cứ Hợp đồng kinh tế số 128/2026/HĐKT-CIC ký ngày 01 tháng 12 năm 2026
giữa Công ty Cổ phần Công nghệ và Tư vấn CIC và Công ty Điện lực Tiền Giang về
việc cung cấp bản quyền phần mềm thiết kế kỹ thuật;
    Hôm nay, ngày 05 tháng 12 năm 2026, chúng tôi gồm có:

I. ĐẠI DIỆN BÊN GIAO (BÊN B): CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ TƯ VẤN CIC
- Địa chỉ: Số 37 Lê Đại Hành, Phường Lê Đại Hành, Quận Hai Bà Trưng, TP. Hà Nội
- Mã số doanh nghiệp: 0100106169          Điện thoại: (024) 3974 6798
- Đại diện: Ông/Bà [Họ và tên]            Chức vụ: [Chức vụ / Theo GUQ số...]
- Cán bộ phụ trách bàn giao: [Họ tên] – ĐT: [SĐT] – Email: [Email]

II. ĐẠI DIỆN BÊN NHẬN (BÊN A): [TÊN PHÁP NHÂN ĐẦY ĐỦ CỦA KHÁCH HÀNG]
- Địa chỉ: [Địa chỉ trụ sở theo ĐKKD / Quyết định thành lập]
- Mã số thuế / Mã ĐVQHNS: [MST]           Điện thoại: [SĐT]
- Đại diện: Ông/Bà [Họ và tên]            Chức vụ: [Chức vụ]
- Đầu mối tiếp nhận quản trị CNTT: [Họ tên] – Email: [Email nhận tài khoản]

III. NỘI DUNG BÀN GIAO VÀ NGHIỆM THU BẢN QUYỀN
Hai bên thống nhất bàn giao và nghiệm thu danh mục bản quyền phần mềm chính hãng
với chi tiết như sau:
┌────┬──────────────────────┬─────────────┬─────┬────┬──────────────────┬──────────────┐
│ TT │ Tên phần mềm & PB    │ Hãng / Kiểu │ ĐVT │ SL │ Mã License / TK  │ Thời hạn BQ  │
├────┼──────────────────────┼─────────────┼─────┼────┼──────────────────┼──────────────┤
│ 01 │ Phần mềm bản quyền   │ Hãng SX     │ Bộ  │ 05 │ [Full hoặc Che   │ Vĩnh viễn    │
│    │ chuyên ngành v2026   │ BQ Đơn      │     │    │  theo tùy chọn]  │ (BH 12 tháng)│
└────┴──────────────────────┴─────────────┴─────┴────┴──────────────────┴──────────────┘

IV. THÔNG TIN CỔNG QUẢN LÝ TÀI SẢN BẢN QUYỀN & BỘ CÀI ĐẶT CHÍNH HÃNG
1. Toàn bộ mã bản quyền, đường dẫn tải bộ cài đặt gốc và tài liệu hướng dẫn kích
   hoạt đã được kích hoạt đồng bộ trên Cổng Quản lý Bản quyền của CIC tại địa chỉ:
   https://qlkh.cic.com.vn (Tài khoản quản trị bàn giao cho: [email_it@donvi.vn]).
2. Mã tra cứu xác thực điện tử của Biên bản: CIC-2026-8F4K9M2P  [Khung QR 22x22mm]

V. CAM KẾT VÀ HIỆU LỰC
1. Bên Giao cam kết bản quyền phần mềm bàn giao là hợp pháp, chính hãng 100%, mới
   chưa qua sử dụng, đáp ứng đầy đủ tiêu chuẩn kỹ thuật và quy định của Hợp đồng.
2. Kể từ thời điểm ký nhận, Bên Nhận chịu trách nhiệm quản lý, phân bổ và bảo mật
   thông tin mã kích hoạt trong phạm vi nội bộ đơn vị.
3. Biên bản được lập thành 04 (bốn) bản có giá trị pháp lý như nhau, mỗi bên giữ
   02 (hai) bản làm căn cứ nghiệm thu, thanh quyết toán và lưu trữ hồ sơ.

         ĐẠI DIỆN BÊN NHẬN                              ĐẠI DIỆN BÊN GIAO
  (Ký, ghi rõ họ tên và đóng dấu)                (Ký, ghi rõ họ tên và đóng dấu)

       [Khoảng trống 40mm]                            [Khoảng trống 40mm]

         [HỌ VÀ TÊN BÊN A]                              [HỌ VÀ TÊN BÊN B]
```

---

### 1.4. Logic Xuất Kép (`PDF` + `Word .docx`), Lưu Snapshot Pháp Lý & Bảo Mật QR Công Khai
1. **Xem trước & Tinh chỉnh trước khi phát hành (`Live Legal Preview Drawer`)**:
   - Trước khi bấm phát hành, nhân viên được phép kiểm tra và sửa nhanh: *Số văn bản* (hệ thống tự gợi ý số tăng dần trong năm `01/2026/BBBG-CIC`, cho phép sửa tay theo yêu cầu gói thầu), *Địa danh & Ngày lập*, *Danh sách dòng Căn cứ* (thêm dòng căn cứ Quyết định phê duyệt thầu nếu là dự án đầu tư công), *Đại diện 2 bên*, *Số bản lập (`02` / `04` bản)*, và *Chế độ hiển thị Mã Key (`Hiện đầy đủ` / `Che bảo mật` / `Chỉ ghi tổng số lượng`)*.
2. **Hỗ trợ tải xuống cả `PDF chuẩn in A4` VÀ `Word (.docx)`**:
   - **File `.pdf`**: Dùng cho 90% trường hợp gửi khách hàng ký số USB Token (`VNPT-CA`, `Viettel-CA`) hoặc in ký đóng dấu ngay lập tức.
   - **File `.docx`**: Phục vụ 10% gói thầu Nhà nước đặc thù khi Chủ đầu tư muốn chèn thêm thành phần Tổ chuyên gia nghiệm thu 3–4 chữ ký mà vẫn giữ nguyên 100% bảng dữ liệu phần mềm đã kết xuất tự động, không lo gõ nhầm mã số.
3. **Bất biến hóa dữ liệu lịch sử (`Immutable Legal Snapshot`) & Quy chuẩn ghi Thời hạn theo 3 Cơ chế (`BD-16`)**:
   - Nhằm bảo vệ CIC và khách hàng tránh hiểu nhầm thời điểm tính hạn (đặc biệt với các hãng thuê bao B2B như AutoCAD, SketchUp, Revit tính hạn liên tục ngay từ ngày phát hành không chờ khách cài máy), bảng danh mục trên **Biên bản bàn giao (`BBBG-CIC`)**, **Giấy xác nhận (`GXN-CIC`)** và **Trang QR công khai (`/verify/[code]`)** bắt buộc ghi rõ:
     - **Thuê bao chạy hạn ngay (`fixed_months`)**: Ghi đầy đủ mốc **`Từ DD/MM/YYYY đến DD/MM/YYYY`** kèm chú thích pháp lý dưới bảng: *"Thời hạn thuê bao tính liên tục từ ngày phát hành bản quyền trên hệ thống hãng, không phụ thuộc thời điểm cài đặt thực tế."*
     - **Key chờ kích hoạt lần đầu (`vendor_api` chưa có `expiredAt`)**: Ghi **`[X] tháng kể từ ngày kích hoạt (Chờ kích hoạt)`** kèm chú thích: *"Khi khách hàng kích hoạt máy lần đầu, hệ thống hãng sẽ tự động xác lập ngày hết hạn cụ thể."*
     - **Bản quyền mua đứt vĩnh viễn (`perpetual`)**: Ghi **`Vĩnh viễn`** (kèm thông tin gói bảo trì/cập nhật nếu có) và chú thích: *"Bản quyền vĩnh viễn; sau thời hạn bảo trì và cập nhật, phần mềm vẫn sử dụng bình thường ở phiên bản hiện tại."*
   - Mỗi biên bản/giấy xác nhận đã phát hành được lưu vào bảng `cic_license.handover_documents` kèm `items_snapshot` (`JSONB`). Nếu 2 năm sau danh mục sản phẩm đổi tên hoặc khách hàng đổi nhân sự IT, biên bản cũ đã đóng dấu vẫn giữ nguyên trạng nội dung pháp lý tại ngày ký.
   - Nếu biên bản ghi sai cần hủy, không xóa vật lý mà chuyển `doc_status = 'revoked'` kèm `revoked_reason` để lưu vết kiểm toán.
4. **Rào chắn Bảo mật Tuyệt đối trên Trang Tra cứu QR Công khai (`/verify/[code]`)**:
   - Mã `verification_code` là chuỗi ngẫu nhiên mật mã học độ entropy cao (`>= 10` ký tự chữ-số không nhầm lẫn, ví dụ `CIC-2026-8F4K9M2P`), **cấm dùng số thứ tự tăng dần `1, 2, 3`** để chặn bot quét hàng loạt khách hàng của CIC.
   - **LUẬT CẤM RÒ RỈ (`ZERO SECRET LEAK`)**: API `/api/public/verify/[code]` và giao diện `/verify/[code]` **CHỈ ĐƯỢC PHÉP** trả về: *Trạng thái văn bản (`Hợp lệ` / `Đã thu hồi`), Loại văn bản, Số hiệu, Ngày ban hành, Tên pháp nhân đơn vị thụ hưởng, Mã số thuế, Số Hợp đồng tham chiếu (KHÔNG có giá tiền!), Danh sách Tên phần mềm – Hãng – Phiên bản – Số lượng – Thời hạn hiệu lực*.
   - **CẤM TUYỆT ĐỐI** trả về chuỗi `key_code` thật, `mac_address`, `pc_name`, `end_user_email`, `end_user_phone` trên trang QR công khai! Trên trang có nút *"Đăng nhập Cổng Quản trị IT (`qlkh.cic.com.vn`) để xem chi tiết mã kích hoạt"* yêu cầu xác thực phiên đăng nhập hợp lệ của đúng đơn vị đó.

---

## MỤC 2. Đặc Tả Logic Chặt Chẽ Cho 7 Tiện Ích Tăng Tốc Vận Hành ("Chống Lười")

### 2.1. Tiện ích 2 – Tra cứu Tự động Doanh nghiệp theo Mã Số Thuế (`Auto-lookup MST`)
- **Điểm đặt**: Form Thêm mới Khách hàng (`/admin/customers`) và Bước 1 của Ngăn trượt `⚡ Bàn giao Key nhanh`.
- **Luồng xử lý 4 bước không điểm nghẽn**:
  1. **Chuẩn hóa tức thì**: Áp dụng `normalizeTaxCode(raw)` loại bỏ khoảng trắng thừa, giữ đúng định dạng MST 10 số (`0100106169`) hoặc MST Chi nhánh 13 số (`0300942001-020`). Hỗ trợ nút gạt `Loại chủ thể`: *Doanh nghiệp (`enterprise`)* \| *Cơ quan Nhà nước / Đơn vị sự nghiệp (`state_agency` – hỗ trợ Mã ĐVQHNS 7 số hoặc MST)* \| *Cá nhân (`individual` – hỗ trợ CCCD 12 số)*.
  2. **Kiểm tra trùng nội bộ trước tiên (`Local DB First`)**: Gọi kiểm tra ngay trong `cic_license.customers`. Nếu MST đã tồn tại:
     - Ở màn *Thêm mới KH*: Cảnh báo rõ *"Mã số thuế này đã tồn tại: [Tên công ty]"* kèm nút mở hồ sơ đó ngay, chặn tạo trùng.
     - Ở màn *Bàn giao nhanh*: Tự động chọn luôn khách hàng đó và nạp sẵn danh sách Người liên hệ hiện có!
  3. **Tra cứu nguồn ĐKKD qua Backend Proxy (`/api/admin/customers/tax-lookup`)**:
     - Chỉ gọi qua Server Route có `requireAdminSession`, kèm `AbortController` **timeout cứng `3.000ms`** và bộ nhớ đệm `LRU Cache 24h`.
     - **Xử lý thông minh MST Chi nhánh 13 số (`XXXXXXXXXX-XXX`)**: Tra 13 số trước; nếu nguồn ngoài chỉ trả về pháp nhân công ty mẹ 10 số, điền gợi ý tên công ty mẹ kèm nhãn nhắc nhân viên bổ sung tên Chi nhánh để không nhầm pháp nhân trên Biên bản bàn giao.
  4. **Không bao giờ chặn nhập tay (`Graceful Fallback`)**: Nếu nguồn tra cứu bên ngoài hết hạn mức hoặc quá 3 giây không phản hồi, hiện thông báo nhỏ *"Không tra cứu tự động được lúc này, vui lòng nhập tay tên đơn vị"* — mọi ô nhập liệu luôn mở sẵn 100%.

---

### 2.2. Tiện ích 3 – Luồng `⚡ Bàn Giao Key Nhanh` 1 Màn Hình (`1-Click Smart Handover Wizard`)
- **Nguyên tắc kiến trúc**: Giữ nguyên toàn bộ các màn hình quản lý độc lập (`/admin/customers`, `/admin/contracts`, `/admin/key-pool`, `/admin/customer-keys`, `/admin/portal-accounts`), đồng thời cung cấp nút hành động nổi bật **`⚡ Bàn giao Key nhanh`** trên Header và nút 1-click **`Nhập & Gán Key`** ngay trên từng dòng Hợp đồng (`/admin/contracts` → `/admin/customer-keys?quickHandover=1&contractId=<id>`) để mở `<SlideOverPanel size="xl" />` điều phối trọn gói trong 60 giây.
- **Luồng dữ liệu & Transaction Nguyên tử**:
  1. **Bước chọn Khách hàng & Đầu mối IT**: Chọn khách cũ hoặc gõ MST tạo khách mới ngay tại chỗ; chọn/thêm 1 người liên hệ nhận bản quyền (`fullName`, `email`, `phone`). Nếu mở từ nút **`Nhập & Gán Key`** trên `/admin/contracts`, tự động điền sẵn Khách hàng, Hợp đồng và dòng sản phẩm còn thiếu Key đầu tiên.
  2. **Bước chọn Hợp đồng / Đợt cấp**: Chọn hợp đồng hiện có của khách đó hoặc nhập Số Hợp đồng mới + Ngày ký + Email Sale phụ trách.
  3. **Bước nạp Key (2 nhánh thông minh theo `BD-19` — `src/lib/key-source-policy.ts`)**:
     - *Chế độ A – Nhập thẳng Key hãng theo đơn (`manual_paste`, Back-to-Back)*: **Tự động chọn mặc định** cho mọi sản phẩm **Thuê bao có hạn (`fixed_months`)** hoặc khi Kho không có tồn phù hợp. Nhân viên dán trực tiếp danh sách mã Key hãng trả về theo đơn hàng $\rightarrow$ hệ thống tự làm sạch (`Smart Paste`) và tự chốt `expired_at` (VD: `+12 tháng`), hoàn toàn **không phải nhập vòng qua Kho Key**.
     - *Chế độ B – Rút FIFO từ Kho dự trữ (`fifo_pool`)*: **Tự động gợi ý** cho sản phẩm **Vĩnh viễn (`perpetual`) / OpenAPI (`vendor_api`)** đang có tồn kho khớp `(product_id, version, license_type_label)` $> 0$. Nhân viên chỉ cần nhập số lượng `N` $\rightarrow$ hệ thống tự rút `N` key đang `in_stock` theo `FIFO` và chuyển sang `pool_status = 'allocated'`.
  4. **Quy tắc Bảo vệ Tài khoản Khách Hàng Cũ (`Zero Password Disruption`)**:
     - Nếu email đầu mối IT **chưa có tài khoản đăng nhập** (`can_login = FALSE` hoặc bản ghi mới): Bật `can_login = TRUE`, sinh token kích hoạt 24h và gửi mẫu email *Chào mừng + Bàn giao bản quyền*.
     - Nếu email đầu mối IT **đã có tài khoản đang hoạt động**: **TUYỆT ĐỐI KHÔNG sinh lại hay xóa mật khẩu cũ của khách!** Chỉ gắn lô Key mới vào `customer_id` và gửi mẫu email *Thông báo bàn giao bổ sung bản quyền mới*.
  5. **Atomic Commit & Hậu xử lý**: Toàn bộ thao tác ghi vào `customers`, `customer_contacts`, `contracts`, `contract_items`, `license_keys` (cùng `key_pool`), `handover_documents` và `audit_logs` thực thi trong **01 Database Transaction duy nhất**. Sau khi `COMMIT` thành công, màn hình hiển thị ngay nút **`🖨 Tải Biên bản Bàn giao (PDF / Word)`** và đẩy tác vụ gửi Email vào `email_logs`.

---

### 2.3. Tiện ích 4 – `Smart Paste` Trực Tiếp Từ Excel / Clipboard (`Ctrl+V` Không Cần Lưu File Tạm)
- **Điểm đặt**: Màn hình `Danh sách Key Khách hàng` (`/admin/customer-keys`), `Kho dữ liệu Keys` (`/admin/key-pool`), `Bàn giao nhanh`, và cả màn hình cập nhật phân bổ máy trên Cổng Khách hàng (`/portal/cic-keys`).
- **Bộ lọc Làm sạch Ký tự Ẩn & Bóc tách Cột (`TSV Sanitizer`)**:
  1. **Khử ký tự rác gây lỗi kích hoạt**: Khi copy từ email/PDF/Excel, chuỗi mã Key rất hay dính ký tự khoảng trắng ẩn độ rộng bằng 0 (`\u200B`, `\u200C`, `\u200D`, `\uFEFF`), khoảng trắng cứng (`\u00A0`) hoặc dấu nháy kép bao ngoài. Hàm `sanitizeKeyCode()` tự động tước sạch các ký tự này trước khi kiểm tra.
  2. **Cảnh báo gõ nhầm dấu Tiếng Việt**: Nếu phát hiện ký tự có dấu tiếng Việt bên trong chuỗi mã Key (ví dụ gõ nhầm Telex `PRO` $\rightarrow$ `PRÔ`, `CADS` $\rightarrow$ `CÁD`), bộ kiểm tra `Dry-run Preview` tô vàng cảnh báo ngay dòng đó để nhân viên kiểm tra lại.
  3. **Dùng chung Engine Kiểm lỗi 2 Bước**: Dù người dùng **Kéo thả file `.xlsx`** hay **Nhấn `Ctrl+V` dán vùng bảng**, dữ liệu đều đi qua cùng một API `import-preview` (báo rõ số dòng hợp lệ, dòng trùng lặp ngay trong danh sách vừa dán, dòng đã tồn tại trong DB) rồi mới cho phép bấm `import-commit`.

---

### 2.4. Tiện ích 5 – `Download & Setup Hub` Theo Từng Sản Phẩm Ngay Trên Cổng Khách Hàng
- **Cấu trúc lưu trữ trên `cic_license.products`**:
  - `installer_url` (`TEXT NULL`): Link tải bộ cài đặt gốc chính hãng.
  - `guide_url` (`TEXT NULL`): Link tài liệu PDF / Video hướng dẫn cài đặt & kích hoạt chi tiết.
  - `deactivation_note` (`TEXT NULL`): Ghi chú kỹ thuật ngắn nhắc khách hàng cách nhả/chuyển bản quyền trước khi cài lại hệ điều hành hoặc đổi máy tính.
- **Rào chắn Bảo mật URL**: Trong `ProductSchema` (`Zod`), cả `installerUrl` và `guideUrl` bắt buộc kiểm tra giao thức chỉ cho phép `https://` (chặn tuyệt đối `javascript:`, `data:` hoặc `http://` không an toàn).
- **Trải nghiệm trên `/portal/cic-keys` và `/checkin/[token]`**: Ngay cạnh tên phần mềm của mỗi dòng bản quyền hiển thị cụm nút thao tác nhanh `[⬇ Tải bộ cài]` và `[📖 Hướng dẫn kích hoạt / Đổi máy]` giúp IT khách hàng và kỹ sư tự cài đặt được ngay mà không cần gọi điện xin lại link.

---

### 2.5. Tiện ích 6 – Sửa Nhanh Trên Bảng (`Inline Grid Editing`) & Link Kỹ Sư Tự Khai Báo Máy (`Self-Checkin Link`)
Giải quyết triệt để tình trạng bỏ trống thông tin máy tính trên `qlkh.cic.com.vn`:

#### A. Chế độ Sửa nhanh như Bảng tính (`Inline Grid Editing` trên `/portal/cic-keys`)
- Bật chế độ **`Sửa nhanh phân bổ máy`** ngay trên thanh công cụ bảng `/portal/cic-keys`:
  - Các cột gốc do CIC cấp (`Mã Key`, `Sản phẩm`, `Hợp đồng`, `Hạn dùng`, `Trạng thái hãng`) khóa cứng `read-only` tuyệt đối.
  - Các cột nội bộ (`Trạng thái dùng`, `Tên máy`, `Mã MAC`, `Người dùng`, `Phòng ban`, `Ghi chú`) biến thành ô nhập trực tiếp: hỗ trợ phím `Tab` chuyển cột, `Enter` lưu và xuống dòng kế tiếp.
  - Tự động chuẩn hóa hiển thị địa chỉ MAC chuẩn 12 ký tự hex sang dạng `XX-XX-XX-XX-XX-XX` (`font-mono`), nhưng **không chặn cứng** nếu khách nhập mã `HostID / Disk Serial` đặc thù của phần mềm kỹ thuật khác.
  - Gọi `PATCH /api/portal/keys/[id]` cập nhật từng phần (`Partial Update`), giữ nguyên `Field-Level Write Lock` tại tầng `service.ts`.

#### B. Cơ chế `Link Kỹ sư Tự khai báo máy` (`/checkin/[token]` – Bảo mật tự hủy sau 1 lần điền!)
> [!CAUTION]
> **NGUYÊN TẮC BẢO MẬT SỐNG CÒN CỦA SELF-CHECKIN LINK:**
> Tuyệt đối **KHÔNG** tạo 1 đường link dùng chung cho cả công ty nhìn thấy toàn bộ danh sách Key của công ty! Mỗi đường link tự khai báo chỉ được gắn phạm vi đúng **01 bản ghi `license_keys` duy nhất** và **tự động hủy hiệu lực ngay sau khi kỹ sư gửi thông tin thành công (`One-Time Use`)**.

- **Vòng đời chặt chẽ 4 bước**:
  1. **Khởi tạo Token**: Trên `/portal/cic-keys`, IT Khách hàng bấm **`🔗 Tạo link giao máy`** ở dòng Key muốn cấp cho kỹ sư (hoặc chọn nhiều dòng để xuất bảng danh sách link riêng cho từng người). Server sinh `rawToken` ngẫu nhiên 32 bytes (`base64url`), lưu `SHA-256(rawToken)` vào `license_keys.checkin_token_hash` kèm `checkin_expires_at = NOW() + 7 days`.
  2. **Mở trang Giao bản quyền (`/checkin/[token]`)**:
     - Kiểm tra token hợp lệ và `checkin_expires_at > NOW()`. Nếu token không tồn tại, đã hết hạn 7 ngày, đã bị IT thu hồi hoặc đã khai báo xong trước đó $\rightarrow$ trả về màn hình thông báo lịch sự *"Liên kết giao bản quyền này đã hoàn tất khai báo hoặc hết thời hạn hiệu lực. Vui lòng liên hệ bộ phận CNTT của đơn vị."* (không lộ bất kỳ thông tin gì!).
     - Khi còn hiệu lực: Hiển thị Tên đơn vị, Tên phần mềm + Phiên bản, Mã Key kích hoạt (kèm nút Copy), nút tải Bộ cài & Hướng dẫn kích hoạt, và hộp hướng dẫn 1 chạm copy lệnh Windows `hostname & getmac` để lấy nhanh Tên máy + Địa chỉ MAC.
  3. **Gửi khai báo (`POST /api/public/checkin/[token]`)**:
     - Kỹ sư điền: *Họ và tên*, *Phòng ban*, *Email / SĐT*, *Tên máy tính*, *Địa chỉ MAC* $\rightarrow$ bấm **Xác nhận**.
     - Trong **01 câu lệnh SQL nguyên tử (`UPDATE ... WHERE checkin_token_hash = $1 AND checkin_expires_at > NOW()`)**:
       - Ghi nhận 7 trường nội bộ (`usage_status = 'in_use'`, `pc_name`, `mac_address`, `end_user_name`, `end_user_email`, `end_user_phone`, `department`).
       - Đặt **`checkin_token_hash = NULL`**, `checkin_expires_at = NULL`, `checkin_completed_at = NOW()`, `updated_by_actor = 'self_checkin'`.
  4. **Thu hồi / Cấp lại quyền chủ động cho IT**: IT Khách hàng có thể bấm **`Thu hồi link`** bất cứ lúc nào nếu gửi nhầm người, hoặc bấm **`Tạo link mới`** khi điều chuyển bản quyền sang máy tính của nhân sự khác.

---

### 2.6. Tiện ích 7 – Đăng Nhập Không Mật Khẩu Bằng `Email OTP 6 Chữ Số` Trên Cổng Khách Hàng
- **Điểm đặt**: Trang `/portal/login` cung cấp song song 2 phương thức: **Tab 1: Mã xác thực Email (OTP 6 số)** và **Tab 2: Mật khẩu truyền thống**.
- **Quy tắc Chống Dò Quét & Chống Vét Cạn (`Anti-Enumeration & Anti-Brute-Force`)**:
  1. **Chống lộ danh sách Email (`Constant Response`)**: Khi gọi `POST /api/portal/auth/otp-request`, dù email có nằm trong `customer_contacts` (`can_login = TRUE` & `is_active = TRUE`) hay không, API luôn trả cùng mã `200 OK` và cùng thông điệp chung để kẻ tấn công không dò được email khách hàng của CIC.
  2. **Băm mã & Hạn ngắn**: Sinh mã 6 chữ số bằng `crypto.randomInt(100000, 1000000)`, lưu bản băm SHA-256 vào `otp_code_hash`, hiệu lực đúng **5 phút** (`otp_expires_at`), thời gian chờ giữa 2 lần gửi lại tối thiểu **60 giây** (`otp_cooldown_until`), giới hạn tối đa **5 yêu cầu / 15 phút / IP**.
  3. **Khóa hủy sau 5 lần nhập sai**: Khi gọi `POST /api/portal/auth/otp-verify`, nếu nhập sai tăng `otp_attempts + 1`. Ngay khi `otp_attempts >= 5`, xóa trắng `otp_code_hash = NULL` bắt buộc xin lại mã mới (vô hiệu hóa hoàn toàn tấn công thử vét cạn `000000..999999`).
  4. **Xử lý trường hợp 1 Email quản trị nhiều Công ty con**: Nếu 1 email liên hệ được cấp quyền `can_login = TRUE` ở `>= 2` pháp nhân khác nhau (ví dụ Trưởng ban CNTT Tập đoàn quản lý cho 2 công ty thành viên), bước xác thực OTP trả về danh sách tên các công ty hợp lệ để người dùng chọn 1 đơn vị muốn truy cập, sau đó mới ký cookie `cic_lms_portal_session` gắn chặt với `customerId` đã chọn (**đảm bảo Tenant Isolation 100%**).

---

### 2.7. ~~Báo Cáo Kiểm Kê Tài Sản Phần Mềm PDF Trình Lãnh Đạo (`IT Asset Audit Report`)~~ — `[ĐÃ BỎ — KHÔNG TRIỂN KHAI]`
> [!WARNING]
> **ĐÃ CẮT BỎ VĨNH VIỄN (`DROP-01` / `BD-14` trong `docs/10-dac-ta-nghiep-vu-tung-man-hinh.md`):**
> Đối chiếu thực tế sử dụng hệ thống CUBA cũ: cả nhân sự nội bộ CIC lẫn IT Khách hàng **đều không dùng phân hệ Báo cáo riêng**, mà chỉ cần **Lọc trực tiếp trên bảng danh sách Key + bấm `Xuất Excel (.xlsx/.csv)` gọn sạch** để tự tổng hợp theo mẫu riêng của từng đơn vị.
> Do đó, **KHÔNG xây dựng tính năng xuất Báo cáo Kiểm kê PDF hay phân hệ Báo cáo riêng** ở bất kỳ Phase nào (chỉ giữ nguyên dòng đánh dấu này để tránh sau này nhầm lẫn và vẽ lại).
