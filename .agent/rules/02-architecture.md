# Rule 02 – Kiến Trúc 3 Lớp (`UI → service → repository`)

```text
Page / Component (src/app, src/components)
       │
       ▼
Business Service (src/features/<entity>/service.ts)
       │
       ▼
Repository Interface (src/features/<entity>/repository.ts)
       │
       ├── DATA_SOURCE=mock ──► mock.repo.ts (src/mocks/data/<entity>.json)
       └── DATA_SOURCE=db   ──► db.repo.ts   (PostgreSQL schema `cic_license`)
```

## 1. Cấu trúc bắt buộc 5 file cho mỗi thực thể trong `src/features/<entity>/`
| Tên file | Trách nhiệm duy nhất |
| :--- | :--- |
| `schema.ts` | Định nghĩa `Zod` schema (Create, Update, Entity, Filter) và xuất kiểu TypeScript (`z.infer`). |
| `repository.ts` | Khai báo `interface <Entity>Repository` — 100% phương thức bất đồng bộ trả về `Promise<...>`. |
| `mock.repo.ts` | Đọc/ghi trên bộ nhớ khởi tạo từ `src/mocks/data/<entity>.json`, luôn parse qua `schema.ts`. |
| `db.repo.ts` | Truy vấn bảng `cic_license.<table_name>`, chứa hàm ánh xạ tường minh `to<Entity>(row)` chuyển `snake_case` sang `camelCase`. |
| `service.ts` | Chứa toàn bộ quy tắc nghiệp vụ: chống trùng mã Key, khóa sửa trường gốc khi khách hàng cập nhật, tính ngày hết hạn theo gói, ghi nhận Audit Log. |

## 2. Luật bất biến
- `src/app/**` và `src/components/**` **CHỈ** được phép import từ `service.ts` hoặc lấy kiểu từ `schema.ts`.
- Điểm duy nhất quyết định khởi tạo `mock.repo` hay `db.repo` là `src/lib/repo-factory.ts`.
- `mock.repo.ts` và `db.repo.ts` bắt buộc trả về dữ liệu có cùng cấu trúc với cùng bộ tham số đầu vào để mọi bài Unit Test của `service.ts` chạy đúng cho cả hai môi trường.
- Chỉ Server Component, Server Action hoặc API Route Handler (`src/app/api/**`) được phép gọi `service.ts` (đánh dấu `import "server-only"` ở tầng truy xuất dữ liệu).
