---
description: Quy trình chuẩn 9 bước thêm mới một thực thể dữ liệu (đủ 5 file + migration + test)
---
# /new-entity <ten-thuc-the-so-nhieu>

1. Kiểm tra `docs/02-data-model.md`: Đảm bảo bảng và danh sách cột đã được định nghĩa rõ trong schema `cic_license`. Nếu chưa có, cập nhật tài liệu và xác nhận với người dùng trước.
2. Tạo thư mục `src/features/<entity>/` theo đúng khuôn mẫu `src/features/products/`.
3. Viết `schema.ts`: Khai báo Zod schema cho Entity, CreateInput, UpdateInput và FilterInput (`camelCase`).
4. Viết `repository.ts`: Khai báo `interface <Entity>Repository` (100% phương thức trả `Promise`).
5. Viết `mock.repo.ts` + tạo dữ liệu mẫu hợp lệ trong `src/mocks/data/<entity>.json` (parse kiểm tra bằng `schema.ts` ngay khi nạp).
6. Viết `db.repo.ts`: Viết truy vấn vào `cic_license.<table_name>` và hàm mapper `to<Entity>(row)` ánh xạ chuẩn `snake_case` $\rightarrow$ `camelCase`.
7. Viết `service.ts`: Đóng gói logic kiểm tra ràng buộc nghiệp vụ, phân quyền dữ liệu và ghi Audit Log.
8. Đăng ký getter tương ứng vào `src/lib/repo-factory.ts` và bổ sung SQL tạo bảng vào `supabase/migrations/` (nếu chưa có).
9. Viết tối thiểu 1 file Unit Test tại `tests/unit/<entity>.service.test.ts` và chạy `/before-commit` (`npm run ci:gate`).
