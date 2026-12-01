---
description: Quy trình chuẩn 6 bước khi thêm hoặc sửa trường dữ liệu để đồng bộ tuyệt đối Mock và PostgreSQL
---
# /add-field <entity> <fieldName>

1. **Cập nhật `src/features/<entity>/schema.ts`**: Thêm trường `camelCase` vào Zod schema kèm `.nullable().default(...)` an toàn cho dữ liệu cũ.
2. **Cập nhật `src/features/<entity>/db.repo.ts`**: Ánh xạ cột `snake_case` trong cả câu lệnh `SELECT/INSERT/UPDATE` và hàm `to<Entity>(row)`.
3. **Thêm Migration SQL (`supabase/migrations/`)**: Tạo file migration đánh số tiếp theo chỉ tác động trong schema `cic_license` (`ALTER TABLE cic_license.<table_name> ADD COLUMN IF NOT EXISTS ...`).
4. **Cập nhật `src/mocks/data/<entity>.json`**: Bổ sung giá trị mẫu hợp lệ cho các bản ghi mock.
5. **Cập nhật Giao diện (`src/components/**`, `src/app/**`)**: Hiển thị/nhập liệu qua dữ liệu của `service.ts`.
6. **Kiểm định (`/before-commit`)**: Chạy `npm run ci:gate` và ghi chú vào `docs/08-nhat-ky-update-production.md` nếu hệ thống đã lên Production.
