## 📋 Tóm tắt thay đổi (Summary)
<!-- Mô tả ngắn gọn mục đích của Pull Request này: Tính năng mới, sửa lỗi, tối ưu hiệu năng hay cập nhật DB Schema -->

- 

## 🔗 Phân hệ chịu ảnh hưởng (Affected Modules)
- [ ] `src/features/**` (Domain Schema / Service / Repository)
- [ ] `src/app/admin/**` & `src/components/admin/**` (Web Quản trị Nội bộ CIC)
- [ ] `src/app/portal/**` & `src/components/portal/**` (Cổng IT Khách hàng `qlkh.cic.com.vn`)
- [ ] `src/lib/auth/**` & `src/app/api/**` (Authentication / RBAC / Tenant Isolation)
- [ ] `supabase/migrations/**` (Database Schema cô lập trong `cic_license`)
- [ ] `.github/workflows/**` & `scripts/**` (CI/CD & DevOps Tooling)

## ✅ Checklist Chất lượng Bắt buộc (`AGENTS.md` & `CI-01` → `CI-10`)
- [ ] **`CI-01` (Lint):** `npm run lint` chạy sạch sẽ (`0 errors`, `0 warnings`).
- [ ] **`CI-02` (Typecheck):** `npm run typecheck` chạy sạch sẽ (`0 TypeScript errors`).
- [ ] **`CI-03` (Build):** `npm run build` đóng gói Production thành công.
- [ ] **`CI-04` (Unit & Guardrail Tests):** `npm test` vượt qua 100% bài kiểm tra.
- [ ] **`CI-06` (Dependency Audit):** `npm run security:audit` xác nhận 0 lỗ hổng chưa xử lý.
- [ ] **`CI-07` (Secret Scan):** `npm run security:secrets` xác nhận không lộ khóa `.env`, API Key hay thông tin nhạy cảm.
- [ ] **Giới hạn kích thước file (`<= 500 dòng`):** Không có bất kỳ file `.ts` hoặc `.tsx` nào trong `src/**` vượt quá 500 dòng.
- [ ] **Kiến trúc 3 lớp (`UI -> service -> repository`):** Không import trực tiếp `mock.repo`, `db.repo` hoặc `pg` vào `src/app/**` và `src/components/**`.
- [ ] **Responsive & UI chuẩn `CIC ERP`:** Đã kiểm tra Desktop (`1440px`) và Mobile/Tablet (`390px`/`768px`), dùng duy nhất font `Inter`, ẩn hướng dẫn dài vào `<InfoTooltip />`.
- [ ] **Nhật ký Production:** Nếu có thay đổi DB/Migration, Auth, `.env` hoặc Deploy, đã ghi bổ sung vào `docs/08-nhat-ky-update-production.md`.

## 🔄 Hướng dẫn Rollback nếu cần
- **Code / Application:** `git revert <commit-sha>` và triển khai lại bản phát hành trước đó.
- **Database Migration (`cic_license`):** (Ghi rõ có thay đổi bảng/cột trong `cic_license` hay không; tuyệt đối không tác động schema hệ thống khác).
