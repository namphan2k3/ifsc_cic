---
description: Quy trình bắt buộc khi tạo API Route mới đảm bảo 100% có Auth Guard và Zod Validation
---
# /new-api-route <admin|portal> <duong-dan>

1. **Xác định đúng phân khu**:
   - API cho Quản trị viên CIC đặt trong `src/app/api/admin/<path>/route.ts`.
   - API cho IT Khách hàng (`qlkh.cic.com.vn`) đặt trong `src/app/api/portal/<path>/route.ts`.
2. **Dòng đầu tiên của mọi hàm `GET / POST / PATCH / PUT / DELETE`**:
   - Với `/api/admin/**`: Gọi `const session = await requireAdminSession(request, allowedRoles);` (nếu là trang login công khai thì chỉ cho phép duy nhất tại `/api/admin/auth/login/route.ts`).
   - Với `/api/portal/**`: Gọi `const session = await requirePortalSession(request);` và luôn truyền `session.customerId` xuống `service.ts` (tuyệt đối không đọc `customerId` từ client body).
3. **Validate dữ liệu đầu vào bằng Zod**: Parse `await request.json()` hoặc `searchParams` bằng `.safeParse()`; trả mã `400 Bad Request` kèm thông báo tiếng Việt rõ ràng nếu sai định dạng.
4. **Chỉ gọi qua `service.ts`**: Không truy cập trực tiếp repository hay DB trong `route.ts`.
5. **Kiểm định**: Chạy `npm test` để bài test tự động `guardrails.test.ts` xác nhận route mới đã có Auth Guard hợp lệ.
