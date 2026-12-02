"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import type {
  PortalCicKeyItem,
  PortalImportPreviewResult,
} from "@/features/portal-cic-keys/schema";

interface PortalCicKeysImportDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  onDownloadTemplate: () => void;
  onCommitted: (updatedItems: PortalCicKeyItem[]) => void;
}

export function PortalCicKeysImportDrawer({
  open,
  onOpenChange,
  customerId,
  onDownloadTemplate,
  onCommitted,
}: PortalCicKeysImportDrawerProps) {
  const [rawText, setRawText] = React.useState("");
  const [preview, setPreview] = React.useState<PortalImportPreviewResult | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [committing, setCommitting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function reset() {
    setRawText("");
    setPreview(null);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRawText(content);
      setPreview(null);
      toast.success(`Đã nạp tệp "${file.name}". Bấm "Kiểm tra dữ liệu" để xem trước.`);
    } catch {
      toast.error("Không thể đọc nội dung tệp CSV đã chọn.");
    }
    e.target.value = "";
  }

  async function handlePreview() {
    if (!rawText.trim()) {
      toast.error("Vui lòng chọn tệp CSV hoặc dán vùng bảng từ Excel.");
      return;
    }
    setChecking(true);
    try {
      const res = await portalMutationFetch(
        "/api/portal/cic-keys/import-preview",
        customerId,
        {
          method: "POST",
          body: JSON.stringify({ rawText }),
        },
      );
      const json = (await res.json()) as {
        data?: PortalImportPreviewResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể kiểm tra dữ liệu nhập.");
        }
        return;
      }
      setPreview(json.data);
    } catch {
      toast.error("Lỗi kết nối khi kiểm tra dữ liệu nhập.");
    } finally {
      setChecking(false);
    }
  }

  async function handleCommit() {
    if (!preview || preview.validCount === 0) return;
    setCommitting(true);
    try {
      const res = await portalMutationFetch(
        "/api/portal/cic-keys/import-commit",
        customerId,
        {
          method: "POST",
          body: JSON.stringify({ rawText }),
        },
      );
      const json = (await res.json()) as {
        data?: {
          updatedCount: number;
          skippedCount: number;
          items: PortalCicKeyItem[];
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể cập nhật lô phân bổ máy.");
        }
        return;
      }
      onCommitted(json.data.items);
      toast.success(
        `Đã cập nhật phân bổ máy cho ${json.data.updatedCount} bản quyền${
          json.data.skippedCount > 0 ? ` (bỏ qua ${json.data.skippedCount} dòng lỗi)` : ""
        }.`,
      );
      reset();
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối khi lưu lô phân bổ máy.");
    } finally {
      setCommitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Nhập Excel / CSV phân bổ máy trạm"
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] text-slate-500">
            Tối đa 2.000 dòng/lần · Các cột gốc do CIC cấp tự động được bảo vệ
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="btn-secondary-cic"
              disabled={checking || committing}
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => void handlePreview()}
              disabled={checking || committing || !rawText.trim()}
              className="btn-secondary-cic inline-flex items-center gap-1.5"
            >
              {checking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
              )}
              <span>1. Kiểm tra dữ liệu</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCommit()}
              disabled={committing || !preview || preview.validCount === 0}
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {committing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>
                2. Cập nhật {preview ? `${preview.validCount} dòng hợp lệ` : ""}
              </span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="text-[12.5px] text-slate-600">
            Tải file mẫu CSV hiện tại, điền cột <strong>Tên máy PC / MAC / Người dùng / Phòng ban</strong> rồi tải lên hoặc dán trực tiếp từ Excel.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="btn-secondary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
              <span>Tải file mẫu</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary-cic inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
              <span>Chọn file .CSV</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Dữ liệu CSV hoặc dán trực tiếp từ Excel (Ctrl+V — dòng đầu là tiêu đề có cột &ldquo;Mã Key&rdquo;)
          </label>
          <textarea
            rows={6}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setPreview(null);
            }}
            placeholder={"Mã Key\tTên máy PC\tĐịa chỉ MAC\tNgười dùng\tPhòng ban\nSKP-2026-STU-44B8-1002\tPC-DUAN-07\ta4:5e:60:c1:9b:22\tVũ Đình Khoa\tPhòng Kế hoạch"}
            className="input-cic h-auto min-h-[130px] py-2 tabular-nums"
          />
        </div>

        {preview ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold tabular-nums">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                Hợp lệ: {preview.validCount}
              </span>
              {preview.duplicateInFileCount > 0 ? (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-700">
                  Trùng trong file: {preview.duplicateInFileCount}
                </span>
              ) : null}
              {preview.notFoundOrRevokedCount > 0 ? (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700">
                  Không thuộc đơn vị / Đã thu hồi: {preview.notFoundOrRevokedCount}
                </span>
              ) : null}
              {preview.invalidCount > 0 ? (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700">
                  Sai định dạng: {preview.invalidCount}
                </span>
              ) : null}
            </div>

            <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-[12px] tabular-nums">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th w-12">Dòng</th>
                    <th className="cic-grid-th">Mã Key</th>
                    <th className="cic-grid-th">Máy / MAC / Người dùng</th>
                    <th className="cic-grid-th">Kết quả kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body">
                  {preview.rows.slice(0, 100).map((row) => (
                    <tr key={`${row.lineNumber}-${row.keyCode}`}>
                      <td className="cic-grid-cell text-slate-400">#{row.lineNumber}</td>
                      <td className="cic-grid-cell font-semibold text-slate-900">
                        {row.keyCode || "—"}
                      </td>
                      <td className="cic-grid-cell text-slate-600">
                        {row.status === "valid"
                          ? [row.pcName, row.macAddress, row.endUserName]
                              .filter(Boolean)
                              .join(" · ") || "Giữ nguyên / Trống"
                          : "—"}
                      </td>
                      <td className="cic-grid-cell">
                        {row.status === "valid" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Hợp lệ</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600">
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span>{row.message}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </SlideOverPanel>
  );
}
