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
   - Mã Key, MST, Địa chỉ MAC, Số HĐ trên giao diện đã gắn class `font-mono tabular-nums` chưa?
3. Nếu thay đổi có chạm DB/Migration, Auth, Env hoặc Cron Worker: Ghi bổ sung vào `docs/08-nhat-ky-update-production.md`.
4. Cập nhật trạng thái hạng mục trong `docs/07-task-board.md`.
5. Báo cáo ngắn gọn cho người dùng: Các file đã tạo/sửa, kết quả chạy `ci:gate` và bước tiếp theo.
