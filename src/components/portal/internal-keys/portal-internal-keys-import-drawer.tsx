"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import type {
  InternalImportPreviewResult,
  PortalInternalKeyItem,
} from "@/features/portal-internal-keys/schema";

interface PortalInternalKeysImportDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  onCommitted: (allItems: PortalInternalKeyItem[]) => void;
}

const SAMPLE_PASTE = [
  "Tên phần mềm\tNhà cung cấp\tMã Key\tNgày hết hạn\tTên máy PC\tNgười dùng\tPhòng ban",
  "Microsoft 365 Business\tMicrosoft\tM365-MAK-EVN-2026-SHARED\t2027-06-01\tPC-HC-05\tNguyễn Minh Tâm\tPhòng Hành chính",
  "Foxit PDF Editor Pro\tFoxit\tFOXIT-2026-PRO-4412\t\tPC-TC-03\tLê Hoàng Yến\tPhòng Tài chính",
].join("\n");

export function PortalInternalKeysImportDrawer({
  open,
  onOpenChange,
  customerId,
  onCommitted,
}: PortalInternalKeysImportDrawerProps) {
  const [rawText, setRawText] = React.useState("");
  const [preview, setPreview] = React.useState<InternalImportPreviewResult | null>(
    null,
  );
  const [loading, setLoading] = React.useState(false);
  const [committing, setCommitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setRawText("");
      setPreview(null);
    }
  }, [open]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setRawText(content);
      setPreview(null);
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  }

  async function handlePreview() {
    if (!rawText.trim()) {
      toast.warning("Vui lòng chọn file CSV hoặc dán bảng dữ liệu từ Excel.");
      return;
    }
    setLoading(true);
    try {
      const res = await portalMutationFetch(
        "/api/portal/internal-keys/import-preview",
        customerId,
        {
          method: "POST",
          body: JSON.stringify({ rawText }),
        },
      );
      const json = (await res.json()) as {
        data?: InternalImportPreviewResult;
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể phân tích dữ liệu.");
        }
        return;
      }
      setPreview(json.data);
    } catch {
      toast.error("Lỗi kết nối khi kiểm tra dữ liệu nhập.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (!preview || preview.validCount === 0 || preview.exceedsQuota) return;
    setCommitting(true);
    try {
      const res = await portalMutationFetch(
        "/api/portal/internal-keys/import-commit",
        customerId,
        {
          method: "POST",
          body: JSON.stringify({ rawText }),
        },
      );
      const json = (await res.json()) as {
        data?: {
          createdCount: number;
          skippedCount: number;
          items: PortalInternalKeyItem[];
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error(json.error ?? "Không thể kết nhập phần mềm tự quản lý.");
        }
        return;
      }
      onCommitted(json.data.items);
      toast.success(`Đã nhập thành công ${json.data.createdCount} bản ghi phần mềm.`);
      onOpenChange(false);
    } catch {
      toast.error("Lỗi kết nối máy chủ khi kết nhập.");
    } finally {
      setCommitting(false);
    }
  }

  return (
    <SlideOverPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Nhập Excel / Smart Paste Phần mềm tự quản lý"
      size="xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-secondary-cic"
            disabled={loading || committing}
          >
            Đóng
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handlePreview()}
              disabled={loading || committing || !rawText.trim()}
              className="btn-secondary-cic inline-flex items-center gap-1.5"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              )}
              <span>Kiểm tra trước (Preview)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCommit()}
              disabled={
                !preview ||
                preview.validCount === 0 ||
                preview.exceedsQuota ||
                committing
              }
              className="btn-primary-cic inline-flex items-center gap-1.5"
            >
              {committing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>
                Xác nhận nhập ({preview ? preview.validCount : 0})
              </span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="btn-secondary-cic inline-flex cursor-pointer items-center gap-1.5">
            <Upload className="h-3.5 w-3.5 text-slate-500" />
            <span>Chọn file CSV</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setRawText(SAMPLE_PASTE);
              setPreview(null);
            }}
            className="text-[12px] font-semibold text-brand-600 hover:underline"
          >
            Điền dữ liệu mẫu thử nghiệm
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Dán trực tiếp từ Excel (bắt buộc có cột Tên phần mềm &amp; Mã Key, tối đa 2.000 dòng)
          </label>
          <textarea
            rows={7}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setPreview(null);
            }}
            placeholder={SAMPLE_PASTE}
            className="input-cic min-h-[140px] py-2 text-[12.5px] tabular-nums"
          />
        </div>

        {preview ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[11px] text-slate-500">Hạn mức đơn vị</div>
                <div className="text-[15px] font-bold text-slate-900 tabular-nums">
                  {preview.currentCount + preview.validCount} /{" "}
                  {preview.quotaLimit.toLocaleString("vi-VN")}
                </div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                <div className="text-[11px] text-emerald-700">Hợp lệ</div>
                <div className="text-[15px] font-bold text-emerald-800 tabular-nums">
                  {preview.validCount}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                <div className="text-[11px] text-amber-700">Cảnh báo trùng mềm</div>
                <div className="text-[15px] font-bold text-amber-800 tabular-nums">
                  {preview.softDuplicateCount}
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5">
                <div className="text-[11px] text-rose-700">Dòng lỗi (bỏ qua)</div>
                <div className="text-[15px] font-bold text-rose-800 tabular-nums">
                  {preview.invalidCount}
                </div>
              </div>
            </div>

            {preview.exceedsQuota ? (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  Vượt quá hạn mức {preview.quotaLimit.toLocaleString("vi-VN")} bản ghi phần mềm tự quản lý trên mỗi đơn vị.
                </span>
              </div>
            ) : null}

            <div className="max-h-[300px] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-[12px]">
                <thead className="cic-grid-head">
                  <tr>
                    <th className="cic-grid-th w-12">Dòng</th>
                    <th className="cic-grid-th">Phần mềm &amp; Mã Key</th>
                    <th className="cic-grid-th">Máy / Người dùng</th>
                    <th className="cic-grid-th">Kết quả kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="cic-grid-body tabular-nums">
                  {preview.rows.map((r) => (
                    <tr key={r.lineNumber}>
                      <td className="cic-grid-cell text-slate-500">#{r.lineNumber}</td>
                      <td className="cic-grid-cell">
                        <div className="font-semibold text-slate-900">
                          {r.customProductName || "—"}
                        </div>
                        <div className="text-[11px] text-slate-500">{r.keyCode || "—"}</div>
                      </td>
                      <td className="cic-grid-cell text-slate-600">
                        {[r.pcName, r.endUserName].filter(Boolean).join(" · ") || "Chưa gán"}
                      </td>
                      <td className="cic-grid-cell">
                        {r.status === "valid" ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{r.message}</span>
                          </span>
                        ) : r.status === "valid_soft_duplicate" ? (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>{r.message}</span>
                          </span>
                        ) : (
                          <span className="font-medium text-rose-700">{r.message}</span>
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
