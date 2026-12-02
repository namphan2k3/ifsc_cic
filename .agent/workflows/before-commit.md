---
description: Quy trình kiểm định chất lượng bắt buộc trước khi báo cáo hoàn thành bất kỳ task nào
---
# /before-commit

1. Chạy cổng kiểm định tự động toàn diện:
   ```bash
   npm run ci:gate
   ```
   *(Lệnh này thực thi tuần tự: `security:secrets` $\rightarrow$ `typecheck` $\rightarrow$ `lint --max-warnings=0` $\rightarrow$ `vitest run` bao gồm toàn bộ bài kiểm tra kỷ luật `guardrails.test.ts`).*
2. Rà soát nhanh thủ công:
   - Có file nào vượt `500 dòng` hoặc bị gộp dòng xấu xí không?
   - Có mã Hex màu cứng, nút màu đen `bg-slate-900/black`, hoặc hộp thoại `window.confirm/alert` nào lọt vào không?
   - Toàn bộ giao diện (kể cả Mã Key, MST, MAC, Số HĐ) đã dùng duy nhất font `Roboto` (`font-sans tabular-nums`, tuyệt đối không dùng `font-mono`) và icon `lucide-react` đơn sắc chưa?
3. **Kiểm thử tương tác thực tế (Interactive E2E qua Chrome DevTools MCP)**:
   - Không chỉ mở trang chụp ảnh: bắt buộc bấm qua mọi Tab/Menu, thử tìm kiếm & bộ lọc, mở Ngăn trượt Thêm/Sửa, test cả ca hợp lệ lẫn ca báo lỗi (trùng mã/thiếu trường), bấm mọi nút thao tác & `<ConfirmDialog />`, xác nhận Toast tự tắt và **0 lỗi Console / 0 lỗi HTTP 500** trên cả Desktop và Mobile.
4. Nếu thay đổi có chạm DB/Migration, Auth, Env hoặc Cron Worker: Ghi bổ sung vào `docs/08-nhat-ky-update-production.md`.
5. Cập nhật trạng thái hạng mục trong `docs/07-task-board.md`.
6. Báo cáo ngắn gọn cho người dùng: Các file đã tạo/sửa, kết quả chạy `ci:gate` + kết quả E2E và bước tiếp theo.
