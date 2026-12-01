import Link from "next/link";
import { getServerPortalSession } from "@/lib/auth/server-session";

export default function CustomerPortalOverviewPage() {
  const session = getServerPortalSession();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="cic-page-title">Tổng quan Bản quyền</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Không gian quản lý tài sản phần mềm dành riêng cho{" "}
          <strong className="text-slate-800">{session?.companyName}</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="cic-surface-card space-y-2">
          <h2 className="text-[15px] font-bold text-slate-900">
            Bản quyền CIC cung cấp
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-600">
            Tra cứu mã kích hoạt chính hãng, tải bộ cài đặt và cập nhật nhanh
            Tên máy, Địa chỉ MAC, Phòng ban.
          </p>
          <Link
            href="/portal/cic-keys"
            className="inline-block pt-2 text-xs font-semibold text-brand-600 hover:underline"
          >
            Mở danh sách Key CIC →
          </Link>
        </div>

        <div className="cic-surface-card space-y-2">
          <h2 className="text-[15px] font-bold text-slate-900">
            Phần mềm tự quản lý
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-600">
            Tập hợp và theo dõi thêm các phần mềm nội bộ do đơn vị mua từ nhà
            cung cấp khác tại một nơi duy nhất.
          </p>
          <Link
            href="/portal/internal-keys"
            className="inline-block pt-2 text-xs font-semibold text-brand-600 hover:underline"
          >
            Quản lý phần mềm nội bộ →
          </Link>
        </div>

        <div className="cic-surface-card space-y-2">
          <h2 className="text-[15px] font-bold text-slate-900">
            Yêu cầu hỗ trợ kỹ thuật
          </h2>
          <p className="text-[13px] leading-relaxed text-slate-600">
            Gửi yêu cầu hủy kích hoạt máy tính hỏng hoặc chuyển đổi bản quyền
            sang thiết bị mới.
          </p>
          <Link
            href="/portal/support"
            className="inline-block pt-2 text-xs font-semibold text-brand-600 hover:underline"
          >
            Tạo yêu cầu hỗ trợ →
          </Link>
        </div>
      </div>
    </div>
  );
}
