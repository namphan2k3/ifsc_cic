# CIC License Management System (`IFSC-CIC`)

Hệ thống **Quản lý Bản quyền Phần mềm CIC** gồm **Web Quản trị Nội bộ (`/admin`)** và **Cổng IT Khách hàng (`/portal` – `qlkh.cic.com.vn`)**, đồng bộ chuẩn ngôn ngữ thiết kế của `CIC ERP` (`erp.cic.com.vn`) và tuân thủ kỷ luật kiến trúc 3 lớp.

## Khởi chạy nhanh
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Cổng kiểm định bắt buộc trước khi Commit
```bash
npm run ci:gate
```

## Tài liệu dự án
- Đọc đầu tiên: [`AGENTS.md`](./AGENTS.md) và [`docs/00-bat-dau-tu-day.md`](./docs/00-bat-dau-tu-day.md)
- Báo cáo đề xuất phương án: [`Bao-Cao-Hien-Trang-Va-Phuong-An-Quan-Ly-Key.md`](./Bao-Cao-Hien-Trang-Va-Phuong-An-Quan-Ly-Key.md)
