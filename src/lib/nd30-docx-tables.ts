import "server-only";
import {
  AlignmentType,
  BorderStyle,
  ImageRun,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { siteConfig } from "@/config/site";
import type { HandoverDocument } from "@/features/handover-documents/schema";

const FONT = "Times New Roman";
const BLACK = "000000";

export const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
} as const;

export const BLACK_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BLACK },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BLACK },
  left: { style: BorderStyle.SINGLE, size: 4, color: BLACK },
  right: { style: BorderStyle.SINGLE, size: 4, color: BLACK },
} as const;

export function nd30Run(
  text: string,
  opts?: { bold?: boolean; italics?: boolean; size?: number; underline?: boolean },
) {
  return new TextRun({
    text,
    font: FONT,
    color: BLACK,
    size: (opts?.size ?? 13) * 2,
    bold: opts?.bold,
    italics: opts?.italics,
    underline: opts?.underline ? {} : undefined,
  });
}

export function buildHeaderTable(docNumber: string, placeDateLine: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...NO_BORDER,
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 42, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [nd30Run(siteConfig.legalIssuer.companyLine1, { bold: true, size: 12 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 40 },
                children: [nd30Run(siteConfig.legalIssuer.companyLine2, { bold: true, size: 12 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [nd30Run("────────────", { size: 10 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [nd30Run(`Số: ${docNumber}`, { size: 13 })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 58, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 20 },
                children: [
                  nd30Run("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", {
                    bold: true,
                    size: 12.5,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 100 },
                children: [
                  nd30Run("Độc lập - Tự do - Hạnh phúc", {
                    bold: true,
                    size: 13.5,
                    underline: true,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [nd30Run(placeDateLine, { italics: true, size: 13 })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export function buildItemsTable(doc: HandoverDocument, showKeyColumn: boolean): Table {
  const itemHeaders = showKeyColumn
    ? ["TT", "Tên phần mềm & Phiên bản", "Hãng / Kiểu", "ĐVT", "SL", "Mã bản quyền", "Thời hạn"]
    : ["TT", "Tên phần mềm & Phiên bản", "Hãng sản xuất", "ĐVT", "SL", "Thời hạn & Bảo hành"];

  const itemRows = doc.itemsSnapshot.map((item, idx) => {
    const seq = idx + 1 < 10 ? `0${idx + 1}` : String(idx + 1);
    const nameText = item.version ? `${item.productName} (v${item.version})` : item.productName;
    const vendorText = item.licenseTypeLabel
      ? `${item.vendorName}\n${item.licenseTypeLabel}`
      : item.vendorName;
    const validityText = item.warrantyInfo
      ? `${item.validityLabel}\n(${item.warrantyInfo})`
      : item.validityLabel;

    const cells = showKeyColumn
      ? [
          seq,
          nameText,
          vendorText,
          item.unitLabel,
          String(item.quantity),
          item.keyDisplay ?? "—",
          validityText,
        ]
      : [seq, nameText, item.vendorName, item.unitLabel, String(item.quantity), validityText];

    return new TableRow({
      children: cells.map((text, colIdx) => {
        const centered =
          colIdx === 0 || colIdx === 3 || colIdx === 4 || (showKeyColumn && colIdx === 5);
        return new TableCell({
          borders: BLACK_BORDER,
          margins: { top: 60, bottom: 60, left: 80, right: 80 },
          children: [
            new Paragraph({
              alignment: centered ? AlignmentType.CENTER : AlignmentType.LEFT,
              children: [nd30Run(text, { size: 11.5 })],
            }),
          ],
        });
      }),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: itemHeaders.map(
          (title) =>
            new TableCell({
              borders: BLACK_BORDER,
              margins: { top: 80, bottom: 80, left: 80, right: 80 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [nd30Run(title, { bold: true, size: 11.5 })],
                }),
              ],
            }),
        ),
      }),
      ...itemRows,
    ],
  });
}

export function buildSignatureAndQrTables(
  doc: HandoverDocument,
  isMinute: boolean,
  qrPng: Buffer,
  verifyUrl: string,
): { signatureTable: Table; qrStripTable: Table } {
  const sigCell = (heading: string, signerName: string) =>
    new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      borders: NO_BORDER,
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [nd30Run(heading, { bold: true, size: 13 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 1400 },
          children: [nd30Run("(Ký, ghi rõ họ tên và đóng dấu)", { italics: true, size: 12 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [nd30Run(signerName, { bold: true, size: 13 })],
        }),
      ],
    });

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...NO_BORDER,
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: isMinute
          ? [
              sigCell("ĐẠI DIỆN BÊN NHẬN", doc.receiverRepName ?? ""),
              sigCell("ĐẠI DIỆN BÊN GIAO", doc.senderRepName),
            ]
          : [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: NO_BORDER,
                children: [new Paragraph({ children: [] })],
              }),
              sigCell("ĐẠI DIỆN ĐƠN VỊ XÁC NHẬN", doc.senderRepName),
            ],
      }),
    ],
  });

  const qrStripTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BLACK },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            margins: { top: 100, bottom: 40, left: 0, right: 80 },
            children: [
              new Paragraph({
                children: [
                  new ImageRun({
                    data: qrPng,
                    transformation: { width: 76, height: 76 },
                    type: "png",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 82, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            margins: { top: 120, bottom: 40, left: 60, right: 0 },
            children: [
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  nd30Run("XÁC THỰC ĐIỆN TỬ VĂN BẢN BẢN QUYỀN CIC", {
                    bold: true,
                    size: 10.5,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 30 },
                children: [nd30Run(`Mã tra cứu: ${doc.verificationCode}`, { size: 10.5 })],
              }),
              new Paragraph({
                children: [
                  nd30Run(`Quét mã QR hoặc truy cập ${verifyUrl} để kiểm tra tính hợp lệ.`, {
                    italics: true,
                    size: 10,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return { signatureTable, qrStripTable };
}
