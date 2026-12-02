import "server-only";
import {
  AlignmentType,
  Document,
  Header,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";
import QRCode from "qrcode";
import { siteConfig } from "@/config/site";
import { formatNd30PlaceAndDate } from "@/lib/nd30-format";
import type { HandoverDocument } from "@/features/handover-documents/schema";
import {
  buildHeaderTable,
  buildItemsTable,
  buildSignatureAndQrTables,
  nd30Run,
} from "./nd30-docx-tables";

const FONT = "Times New Roman";
const BLACK = "000000";
/** 1 mm = 56.6929 twips (Appendix I Decree 30/2020/NĐ-CP exact margins) */
const MM = (mm: number) => Math.round(mm * 56.6929);

function formatDateShort(iso: string | null): string {
  if (!iso) return "";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export async function buildNd30DocxBuffer(
  doc: HandoverDocument,
  verifyUrl: string,
): Promise<Buffer> {
  const qrPng = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 140,
    margin: 1,
    color: { dark: "#000000", light: "#FFFFFF" },
  });

  const isMinute = doc.docType === "handover_minute";
  const showKeyColumn = isMinute && doc.keyDisplayMode !== "summary_only";
  const placeDateLine = formatNd30PlaceAndDate(doc.issuePlace, doc.issueDate);

  const headerTable = buildHeaderTable(doc.docNumber, placeDateLine);
  const itemsTable = buildItemsTable(doc, showKeyColumn);
  const { signatureTable, qrStripTable } = buildSignatureAndQrTables(
    doc,
    isMinute,
    qrPng,
    verifyUrl,
  );

  const contractLine = doc.contractCodeSnapshot
    ? `(Theo Hợp đồng kinh tế số: ${doc.contractCodeSnapshot}${
        doc.contractSignedDateSnapshot
          ? ` ký ngày ${formatDateShort(doc.contractSignedDateSnapshot)}`
          : ""
      })`
    : "(Văn bản xác nhận bàn giao bản quyền phần mềm chính hãng)";

  const document = new Document({
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: MM(210), height: MM(297) },
            margin: { top: MM(20), bottom: MM(20), left: MM(30), right: MM(15) },
          },
        },
        headers: {
          first: new Header({ children: [] }),
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT,
                    color: BLACK,
                    size: 26,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          headerTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 60 },
            children: [
              nd30Run(
                isMinute
                  ? "BIÊN BẢN BÀN GIAO BẢN QUYỀN PHẦN MỀM"
                  : "GIẤY XÁC NHẬN QUYỀN SỬ DỤNG PHẦN MỀM",
                { bold: true, size: 14 },
              ),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [nd30Run(contractLine, { bold: true, size: 13 })],
          }),
          ...doc.legalBasesJson.map(
            (line) =>
              new Paragraph({
                indent: { firstLine: MM(10) },
                spacing: { after: 80 },
                children: [nd30Run(line, { italics: true, size: 13 })],
              }),
          ),
          new Paragraph({
            spacing: { before: 120, after: 60 },
            children: [
              nd30Run(
                `I. ĐƠN VỊ CUNG CẤP / BÊN GIAO: ${siteConfig.legalIssuer.companyFullUpper}`,
                { bold: true, size: 13 },
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [nd30Run(`- Địa chỉ: ${siteConfig.legalIssuer.address}`)],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              nd30Run(
                `- Mã số doanh nghiệp: ${siteConfig.legalIssuer.taxCode}    Điện thoại: ${siteConfig.legalIssuer.phone}`,
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              nd30Run(
                `- Đại diện: ${doc.senderRepName}    Chức vụ: ${doc.senderRepTitle}${
                  doc.senderAuthNote ? ` (${doc.senderAuthNote})` : ""
                }`,
              ),
            ],
          }),
          new Paragraph({
            spacing: { before: 60, after: 60 },
            children: [
              nd30Run(
                `II. ĐƠN VỊ THỤ HƯỞNG / BÊN NHẬN: ${doc.customerSnapshot.companyName.toUpperCase()}`,
                { bold: true, size: 13 },
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              nd30Run(`- Địa chỉ: ${doc.customerSnapshot.address ?? "Theo hồ sơ đăng ký"}`),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              nd30Run(
                `- Mã số thuế / ĐVQHNS: ${doc.customerSnapshot.taxCode}${
                  doc.customerSnapshot.phone ? `    Điện thoại: ${doc.customerSnapshot.phone}` : ""
                }`,
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              nd30Run(
                `- Đại diện: ${doc.receiverRepName ?? "........................"}    Chức vụ: ${
                  doc.receiverRepTitle ?? "........................"
                }`,
              ),
            ],
          }),
          ...(doc.receiverItContact
            ? [
                new Paragraph({
                  spacing: { after: 100 },
                  children: [nd30Run(`- Đầu mối tiếp nhận CNTT: ${doc.receiverItContact}`)],
                }),
              ]
            : []),
          new Paragraph({
            spacing: { before: 120, after: 80 },
            children: [
              nd30Run(
                isMinute
                  ? "III. NỘI DUNG BÀN GIAO VÀ NGHIỆM THU BẢN QUYỀN"
                  : "III. DANH MỤC BẢN QUYỀN PHẦN MỀM ĐƯỢC XÁC NHẬN HỢP PHÁP",
                { bold: true, size: 13 },
              ),
            ],
          }),
          itemsTable,
          new Paragraph({
            spacing: { before: 80, after: 40 },
            children: [
              nd30Run(
                "Ghi chú thời hạn: Đối với bản quyền thuê bao ghi mốc ngày cụ thể, thời hạn tính liên tục từ ngày phát hành bản quyền trên hệ thống hãng, không phụ thuộc thời điểm cài đặt thực tế; đối với bản quyền vĩnh viễn, phần mềm vẫn sử dụng bình thường ở phiên bản hiện tại sau khi hết hạn bảo trì/cập nhật.",
                { italics: true, size: 11 },
              ),
            ],
          }),
          new Paragraph({
            indent: { firstLine: MM(10) },
            spacing: { before: 100, after: 80 },
            children: [
              nd30Run(
                isMinute
                  ? `Toàn bộ mã bản quyền, bộ cài đặt và tài liệu hướng dẫn đã được đồng bộ trên Cổng Quản lý Bản quyền ${siteConfig.legalIssuer.portalUrl}. Biên bản được lập thành 0${doc.copiesCount} bản có giá trị pháp lý như nhau.`
                  : `${siteConfig.companyFullName} xác nhận đơn vị nêu trên đang sở hữu và có quyền sử dụng hợp pháp danh mục phần mềm chính hãng nêu trên theo đúng quy định của hãng sản xuất.`,
              ),
            ],
          }),
          new Paragraph({ spacing: { before: 140 }, children: [] }),
          signatureTable,
          new Paragraph({ spacing: { before: 240 }, children: [] }),
          qrStripTable,
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(document));
}
