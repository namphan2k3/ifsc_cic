"use client";

import * as React from "react";
import QRCode from "qrcode";
import { siteConfig } from "@/config/site";
import { formatNd30PlaceAndDate } from "@/lib/nd30-format";
import type { HandoverDocument } from "@/features/handover-documents/schema";

interface Nd30A4PreviewProps {
  doc: HandoverDocument;
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function Nd30A4Preview({ doc }: Nd30A4PreviewProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [verifyUrl, setVerifyUrl] = React.useState<string>(
    `${siteConfig.legalIssuer.portalUrl}/verify/${doc.verificationCode}`,
  );

  React.useEffect(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : siteConfig.legalIssuer.portalUrl;
    const fullUrl = `${origin}/verify/${encodeURIComponent(doc.verificationCode)}`;
    setVerifyUrl(fullUrl);

    let cancelled = false;
    QRCode.toDataURL(fullUrl, {
      width: 140,
      margin: 1,
      color: { dark: "#000000", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });

    return () => {
      cancelled = true;
    };
  }, [doc.verificationCode]);

  const isMinute = doc.docType === "handover_minute";
  const showKeyColumn = isMinute && doc.keyDisplayMode !== "summary_only";
  const placeDateLine = formatNd30PlaceAndDate(doc.issuePlace, doc.issueDate);

  return (
    <div className="nd30-sheet nd30-print-root relative rounded-lg border border-slate-300 bg-white px-6 py-7 shadow-sm sm:pl-11 sm:pr-7 sm:py-8">
      {doc.docStatus === "revoked" ? (
        <div className="mb-4 rounded border border-rose-300 bg-rose-50 px-3 py-1.5 text-center font-sans text-[12px] font-semibold text-rose-700 print:hidden">
          VĂN BẢN NÀY ĐÃ BỊ THU HỒI HIỆU LỰC — CHỈ LƯU TRỮ ĐỐI CHIẾU LỊCH SỬ
        </div>
      ) : null}

      {/* Header 42% - 58% per Appendix I Decree 30/2020/NĐ-CP */}
      <div className="grid grid-cols-12 gap-3 text-center">
        <div className="col-span-5 flex flex-col items-center">
          <div className="text-[11.5px] font-bold uppercase leading-tight">
            {siteConfig.legalIssuer.companyLine1}
          </div>
          <div className="text-[11.5px] font-bold uppercase leading-tight">
            {siteConfig.legalIssuer.companyLine2}
          </div>
          {/* Line length 1/3 to 1/2 of issuer name */}
          <div className="my-1.5 h-px w-20 bg-black" />
          <div className="text-[12.5px]">Số: {doc.docNumber}</div>
        </div>

        <div className="col-span-7 flex flex-col items-center">
          <div className="text-[12px] font-bold uppercase leading-tight">
            CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
          </div>
          {/* Line length strictly 100% of the motto text */}
          <div className="mt-0.5 inline-block border-b border-black pb-0.5 text-[13px] font-bold leading-tight">
            Độc lập - Tự do - Hạnh phúc
          </div>
          <div className="mt-2 text-[12.5px] italic">{placeDateLine}</div>
        </div>
      </div>

      {/* Document Title & Subtitle */}
      <div className="my-5 text-center">
        <div className="text-[14px] font-bold uppercase tracking-tight">
          {isMinute
            ? "BIÊN BẢN BÀN GIAO BẢN QUYỀN PHẦN MỀM"
            : "GIẤY XÁC NHẬN QUYỀN SỬ DỤNG PHẦN MỀM"}
        </div>
        <div className="mt-1 text-[12.5px] font-bold">
          {doc.contractCodeSnapshot
            ? `(Theo Hợp đồng kinh tế số: ${doc.contractCodeSnapshot}${
                doc.contractSignedDateSnapshot
                  ? ` ký ngày ${formatDateShort(doc.contractSignedDateSnapshot)}`
                  : ""
              })`
            : "(Xác nhận bàn giao bản quyền phần mềm chính hãng)"}
        </div>
      </div>

      {/* Legal Bases */}
      <div className="mb-3 space-y-1 text-[12.5px] italic">
        {doc.legalBasesJson.map((line, i) => (
          <p key={i} className="indent-6">
            {line}
          </p>
        ))}
      </div>

      {/* Party I: CIC (Sender / Issuer) */}
      <div className="mb-2.5 text-[12.5px]">
        <div className="font-bold">
          I. ĐƠN VỊ CUNG CẤP / BÊN GIAO: {siteConfig.legalIssuer.companyFullUpper}
        </div>
        <div>- Địa chỉ: {siteConfig.legalIssuer.address}</div>
        <div className="flex flex-wrap gap-x-6">
          <span>- Mã số doanh nghiệp: {siteConfig.legalIssuer.taxCode}</span>
          <span>Điện thoại: {siteConfig.legalIssuer.phone}</span>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <span>- Đại diện: {doc.senderRepName}</span>
          <span>
            Chức vụ: {doc.senderRepTitle}
            {doc.senderAuthNote ? ` (${doc.senderAuthNote})` : ""}
          </span>
        </div>
      </div>

      {/* Party II: Customer (Receiver / Beneficiary) */}
      <div className="mb-3 text-[12.5px]">
        <div className="font-bold">
          II. ĐƠN VỊ THỤ HƯỞNG / BÊN NHẬN:{" "}
          {doc.customerSnapshot.companyName.toUpperCase()}
        </div>
        <div>
          - Địa chỉ: {doc.customerSnapshot.address ?? "Theo hồ sơ đăng ký pháp nhân"}
        </div>
        <div className="flex flex-wrap gap-x-6">
          <span>- Mã số thuế / ĐVQHNS: {doc.customerSnapshot.taxCode}</span>
          {doc.customerSnapshot.phone ? (
            <span>Điện thoại: {doc.customerSnapshot.phone}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-x-6">
          <span>- Đại diện: {doc.receiverRepName ?? "........................"}</span>
          <span>Chức vụ: {doc.receiverRepTitle ?? "........................"}</span>
        </div>
        {doc.receiverItContact ? (
          <div>- Đầu mối tiếp nhận CNTT: {doc.receiverItContact}</div>
        ) : null}
      </div>

      {/* Section III: License Items Table */}
      <div className="mb-3">
        <div className="mb-1.5 text-[12.5px] font-bold">
          {isMinute
            ? "III. NỘI DUNG BÀN GIAO VÀ NGHIỆM THU BẢN QUYỀN"
            : "III. DANH MỤC BẢN QUYỀN PHẦN MỀM ĐƯỢC XÁC NHẬN HỢP PHÁP"}
        </div>
        <div className="overflow-x-auto">
          <table className="nd30-table">
            <thead>
              <tr>
                <th className="w-9">TT</th>
                <th>Tên phần mềm &amp; Phiên bản</th>
                <th>Hãng / Kiểu</th>
                <th className="w-11">ĐVT</th>
                <th className="w-10">SL</th>
                {showKeyColumn ? <th>Mã bản quyền</th> : null}
                <th>Thời hạn</th>
              </tr>
            </thead>
            <tbody>
              {doc.itemsSnapshot.map((item, idx) => (
                <tr key={`${item.productName}-${idx}`}>
                  <td className="text-center">
                    {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                  </td>
                  <td>
                    {item.productName}
                    {item.version ? ` (v${item.version})` : ""}
                  </td>
                  <td>
                    <div>{item.vendorName}</div>
                    {item.licenseTypeLabel ? (
                      <div className="text-[10.5px]">{item.licenseTypeLabel}</div>
                    ) : null}
                  </td>
                  <td className="text-center">{item.unitLabel}</td>
                  <td className="text-center">{item.quantity}</td>
                  {showKeyColumn ? (
                    <td className="nd30-key-cell text-center">
                      {item.keyDisplay ?? "—"}
                    </td>
                  ) : null}
                  <td>
                    <div>{item.validityLabel}</div>
                    {item.warrantyInfo ? (
                      <div className="text-[10.5px]">({item.warrantyInfo})</div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1.5 text-[11px] italic leading-snug">
          Ghi chú thời hạn: Đối với bản quyền thuê bao ghi mốc ngày cụ thể, thời hạn tính liên tục từ ngày phát hành bản quyền trên hệ thống hãng, không phụ thuộc thời điểm cài đặt thực tế; đối với bản quyền vĩnh viễn, phần mềm vẫn sử dụng bình thường ở phiên bản hiện tại sau khi hết hạn bảo trì/cập nhật.
        </p>
      </div>

      {/* Commitments + Signature Block (50% - 50% with ample seal space, orphan-protected) */}
      <div className="nd30-no-break space-y-4">
        <p className="indent-6 text-[12.5px]">
          {isMinute
            ? `Toàn bộ mã bản quyền, bộ cài đặt chính hãng và tài liệu hướng dẫn đã được đồng bộ tại Cổng Quản lý Bản quyền ${siteConfig.legalIssuer.portalUrl}. Biên bản được lập thành 0${doc.copiesCount} bản có giá trị pháp lý như nhau.`
            : `${siteConfig.companyFullName} xác nhận đơn vị nêu trên đang sở hữu và có quyền sử dụng hợp pháp danh mục bản quyền phần mềm chính hãng nêu trên theo đúng chính sách của hãng sản xuất.`}
        </p>

        {isMinute ? (
          <div className="grid grid-cols-2 gap-6 pt-2 text-center text-[12.5px]">
            <div>
              <div className="font-bold uppercase">ĐẠI DIỆN BÊN NHẬN</div>
              <div className="text-[11.5px] italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
              <div className="h-[115px]" />
              <div className="font-bold">{doc.receiverRepName ?? ""}</div>
            </div>
            <div>
              <div className="font-bold uppercase">ĐẠI DIỆN BÊN GIAO</div>
              <div className="text-[11.5px] italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
              <div className="h-[115px]" />
              <div className="font-bold">{doc.senderRepName}</div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6 pt-2 text-center text-[12.5px]">
            <div />
            <div>
              <div className="font-bold uppercase">ĐẠI DIỆN ĐƠN VỊ XÁC NHẬN</div>
              <div className="text-[11.5px] italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
              <div className="h-[115px]" />
              <div className="font-bold">{doc.senderRepName}</div>
            </div>
          </div>
        )}

        {/* Dedicated Footer QR Strip BELOW signatures so stamps never overlap QR */}
        <div className="mt-5 flex items-center gap-3.5 border-t border-black pt-3">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`Mã QR xác thực ${doc.verificationCode}`}
              className="h-[74px] w-[74px] shrink-0 border border-black p-0.5"
            />
          ) : (
            <div className="flex h-[74px] w-[74px] shrink-0 items-center justify-center border border-black text-[10px]">
              QR
            </div>
          )}
          <div className="min-w-0 text-[11px] leading-snug">
            <div className="font-bold uppercase">
              XÁC THỰC ĐIỆN TỬ VĂN BẢN BẢN QUYỀN CIC
            </div>
            <div>
              Mã tra cứu: <span className="font-bold">{doc.verificationCode}</span>
            </div>
            <div className="break-all italic">
              Quét mã QR hoặc truy cập {verifyUrl} để kiểm tra tính hợp lệ.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
