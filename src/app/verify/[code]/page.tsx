import Image from "next/image";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  ShieldCheck,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { DOC_TYPE_LABELS } from "@/features/handover-documents/schema";
import { handoverDocumentsService } from "@/features/handover-documents/service";

export const dynamic = "force-dynamic";

function formatDateVn(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDateTimeVn(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${mi} UTC`;
}

export default async function PublicVerifyDocumentPage({
  params,
}: {
  params: { code: string };
}) {
  const code = decodeURIComponent(params.code ?? "").trim();
  const verified = code
    ? await handoverDocumentsService.verifyPublicByCode(code)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-lg space-y-5">
        {/* Official CIC Brand Header */}
        <div className="flex items-center justify-center gap-2.5">
          <Image
            src="/images/cic-logo.png"
            alt={siteConfig.companyFullName}
            width={40}
            height={28}
            className="h-7 w-auto object-contain"
          />
          <div className="text-left">
            <div className="text-[14px] font-bold leading-tight text-slate-900">
              Xác thực Bản quyền Phần mềm CIC
            </div>
            <div className="text-[11.5px] text-slate-500">
              {siteConfig.companyFullName}
            </div>
          </div>
        </div>

        {!verified ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <FileSearch className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <h1 className="mt-3 text-base font-bold text-slate-900">
              Không tìm thấy thông tin văn bản
            </h1>
            <p className="mt-1.5 text-[13px] text-slate-600">
              Mã tra cứu <strong className="tabular-nums text-slate-900">{code || "—"}</strong>{" "}
              không tồn tại trên hệ thống xác thực điện tử của CIC. Vui lòng kiểm tra lại mã QR hoặc
              liên hệ Hotline <strong>{siteConfig.contact.hotline}</strong>.
            </p>
          </div>
        ) : verified.docStatus === "revoked" ? (
          /* Revoked Banner (NEVER 404, NEVER leaks internal revokedReason) */
          <div className="overflow-hidden rounded-2xl border border-rose-200 bg-white shadow-sm">
            <div className="flex items-start gap-3 border-b border-rose-200 bg-rose-50 px-5 py-4">
              <AlertOctagon
                className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                strokeWidth={1.75}
              />
              <div>
                <h1 className="text-[15px] font-bold text-rose-900">
                  Văn bản này đã bị thu hồi / hủy bỏ hiệu lực
                </h1>
                <div className="mt-0.5 text-[12px] text-rose-700 tabular-nums">
                  Số: {verified.docNumber} · Thu hồi lúc: {formatDateTimeVn(verified.revokedAt)}
                </div>
              </div>
            </div>

            <div className="space-y-3 p-5 text-[13px] text-slate-700">
              <p>
                Văn bản <strong className="text-slate-900">{verified.docNumber}</strong> cấp cho{" "}
                <strong className="text-slate-900">{verified.companyName}</strong> không còn giá trị
                pháp lý đối chiếu.
              </p>

              {verified.replacementDocNumber && verified.replacementVerificationCode ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <div className="text-[12px] font-medium text-emerald-800">
                    Văn bản này đã được thay thế bởi bản hợp lệ mới hơn:
                  </div>
                  <Link
                    href={`/verify/${encodeURIComponent(verified.replacementVerificationCode)}`}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-brand-600 hover:text-brand-700 hover:underline"
                  >
                    <span>Xem văn bản thay thế {verified.replacementDocNumber}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Link>
                </div>
              ) : (
                <p className="text-[12.5px] text-slate-500">
                  Vui lòng liên hệ {siteConfig.companyFullName} ({siteConfig.contact.hotline}) để
                  đối chiếu hồ sơ mới nhất.
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Valid Certificate Card */
          <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
            <div className="flex items-start gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-4">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                strokeWidth={1.75}
              />
              <div>
                <h1 className="text-[15px] font-bold text-emerald-900">
                  Văn bản hợp lệ &amp; còn hiệu lực
                </h1>
                <div className="mt-0.5 text-[12px] text-emerald-700 tabular-nums">
                  {DOC_TYPE_LABELS[verified.docType]} · Số: {verified.docNumber}
                </div>
              </div>
            </div>

            <div className="space-y-3 p-5 text-[13px] tabular-nums">
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-500">Đơn vị thụ hưởng</span>
                <span className="text-right font-semibold text-slate-900">
                  {verified.companyName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Mã số thuế / ĐVQHNS</span>
                <span className="font-semibold text-slate-900">{verified.taxCode}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Hợp đồng tham chiếu</span>
                <span className="font-semibold text-slate-900">
                  {verified.contractCode ?? "Cấp xác nhận trực tiếp"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Ngày ban hành</span>
                <span className="font-semibold text-slate-900">
                  {formatDateVn(verified.issueDate)} ({verified.issuePlace})
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-500">Thời hạn bản quyền</span>
                <span className="text-right font-semibold text-emerald-700">
                  {verified.validitySummary}
                </span>
              </div>

              <div className="pt-2">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Danh mục phần mềm được xác nhận
                </div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
                  {verified.items.map((item, idx) => (
                    <div
                      key={`${item.productName}-${idx}`}
                      className="flex items-start justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900">
                          {item.productName}
                          {item.version ? ` (v${item.version})` : ""}
                        </div>
                        <div className="text-[11.5px] text-slate-500">
                          {item.vendorName} · {item.validityLabel}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-slate-800 border border-slate-200">
                        ×{item.quantity}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">
                  Lưu ý: Bản quyền thuê bao có ngày hết hạn cụ thể được tính liên tục từ ngày phát hành trên hệ thống hãng (không phụ thuộc thời điểm cài đặt); bản quyền vĩnh viễn tiếp tục sử dụng bình thường ở phiên bản hiện tại sau thời hạn bảo trì.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5 text-center">
              <div className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.75} />
                <span>
                  Bảo mật: Không hiển thị mã kích hoạt, địa chỉ MAC hoặc giá trị hợp đồng.
                </span>
              </div>
              <div>
                <Link
                  href="/portal/login"
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700 hover:underline"
                >
                  <span>Đăng nhập Cổng IT Khách hàng để quản lý mã kích hoạt</span>
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
