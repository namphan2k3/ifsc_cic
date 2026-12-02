"use client";

import * as React from "react";
import {
  AlertTriangle,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buildCsvDocument } from "@/lib/csv-utils";
import { portalMutationFetch } from "@/lib/portal-client-fetch";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";
import type { GeneratedCheckinLinkItem } from "@/features/self-checkin/schema";
import { formatPortalDate } from "./portal-cic-keys-helpers";

interface PortalCheckinLinkDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  targets: PortalCicKeyItem[];
  onLinksChanged: (
    updatedMap: Array<{ keyId: string; hasActiveCheckinLink: boolean; checkinExpiresAt: string | null }>,
  ) => void;
}

export function PortalCheckinLinkDrawer({
  open,
  onOpenChange,
  customerId,
  targets,
  onLinksChanged,
}: PortalCheckinLinkDrawerProps) {
  const [generated, setGenerated] = React.useState<GeneratedCheckinLinkItem[]>([]);
  const [generating, setGenerating] = React.useState(false);
  const [revoking, setRevoking] = React.useState(false);
  const [confirmRevokeOpen, setConfirmRevokeOpen] = React.useState(false);

  const isSingle = targets.length === 1;
  const singleTarget = isSingle ? targets[0] ?? null : null;
  const pendingOverwriteCount = targets.filter((t) => t.hasActiveCheckinLink).length;

  React.useEffect(() => {
    if (!open) {
      setGenerated([]);
      setConfirmRevokeOpen(false);
    }
  }, [open]);

  async function handleGenerate() {
    if (targets.length === 0) return;
    setGenerating(true);
    try {
      if (isSingle && singleTarget) {
        const res = await portalMutationFetch(
          `/api/portal/cic-keys/${singleTarget.id}/checkin-link`,
          customerId,
          { method: "POST" },
        );
        const json = (await res.json()) as {
          data?: GeneratedCheckinLinkItem;
          error?: string;
        };
        if (!res.ok || !json.data) {
          if (res.status !== 409 && res.status !== 401) {
            toast.error(json.error ?? "Không thể tạo liên kết giao máy.");
          }
          return;
        }
        setGenerated([json.data]);
        onLinksChanged([
          {
            keyId: json.data.keyId,
            hasActiveCheckinLink: true,
            checkinExpiresAt: json.data.checkinExpiresAt,
          },
        ]);
        toast.success(
          json.data.replacedExistingLink
            ? "Đã tạo liên kết mới và tự động hủy liên kết cũ."
            : "Đã tạo liên kết giao máy (hiệu lực 7 ngày).",
        );
      } else {
        const res = await portalMutationFetch(
          "/api/portal/cic-keys/checkin-links/batch",
          customerId,
          {
            method: "POST",
            body: JSON.stringify({ keyIds: targets.map((t) => t.id) }),
          },
        );
        const json = (await res.json()) as {
          data?: { items: GeneratedCheckinLinkItem[]; replacedCount: number };
          error?: string;
        };
        if (!res.ok || !json.data) {
          if (res.status !== 409 && res.status !== 401) {
            toast.error(json.error ?? "Không thể tạo liên kết hàng loạt.");
          }
          return;
        }
        setGenerated(json.data.items);
        onLinksChanged(
          json.data.items.map((item) => ({
            keyId: item.keyId,
            hasActiveCheckinLink: true,
            checkinExpiresAt: item.checkinExpiresAt,
          })),
        );
        toast.success(`Đã tạo ${json.data.items.length} liên kết riêng cho từng bản quyền.`);
      }
    } catch {
      toast.error("Lỗi kết nối khi tạo liên kết giao máy.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleRevokeSingle() {
    if (!singleTarget) return;
    setRevoking(true);
    try {
      const res = await portalMutationFetch(
        `/api/portal/cic-keys/${singleTarget.id}/checkin-link`,
        customerId,
        { method: "DELETE" },
      );
      if (!res.ok) {
        if (res.status !== 409 && res.status !== 401) {
          toast.error("Không thể thu hồi liên kết lúc này.");
        }
        return;
      }
      setGenerated([]);
      setConfirmRevokeOpen(false);
      onLinksChanged([
        {
          keyId: singleTarget.id,
          hasActiveCheckinLink: false,
          checkinExpiresAt: null,
        },
      ]);
      toast.success("Đã thu hồi liên kết giao máy.");
    } catch {
      toast.error("Lỗi kết nối khi thu hồi liên kết.");
    } finally {
      setRevoking(false);
    }
  }

  async function handleCopyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Đã sao chép liên kết giao máy.");
    } catch {
      toast.error("Không thể sao chép tự động.");
    }
  }

  async function handleCopyBatchTable() {
    const lines = [
      "Mã Key\tSản phẩm\tHạn dùng\tLink giao máy",
      ...generated.map(
        (g) =>
          `${g.keyCode}\t${g.productName}\t${formatPortalDate(g.expiredAt)}\t${g.checkinUrl}`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success(`Đã sao chép bảng ${generated.length} liên kết vào bộ nhớ tạm.`);
    } catch {
      toast.error("Không thể sao chép tự động.");
    }
  }

  function handleDownloadCsv() {
    const csv = buildCsvDocument(
      ["Mã Key", "Sản phẩm", "Hạn dùng", "Hạn liên kết", "Link giao máy"],
      generated.map((g) => [
        g.keyCode,
        g.productName,
        formatPortalDate(g.expiredAt),
        formatPortalDate(g.checkinExpiresAt),
        g.checkinUrl,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `link-giao-may-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Đã tải CSV ${generated.length} liên kết giao máy.`);
  }

  return (
    <>
      <SlideOverPanel
        open={open}
        onOpenChange={onOpenChange}
        title={
          isSingle
            ? "Liên kết Kỹ sư Tự khai báo máy"
            : `Tạo liên kết giao máy hàng loạt (${targets.length} Key)`
        }
        size={isSingle ? "md" : "xl"}
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {isSingle && singleTarget?.hasActiveCheckinLink ? (
              <button
                type="button"
                onClick={() => setConfirmRevokeOpen(true)}
                disabled={revoking}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[12.5px] font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Thu hồi liên kết</span>
              </button>
            ) : (
              <span className="text-[12px] text-slate-500">
                Mỗi liên kết gắn đúng 01 Key, hiệu lực 7 ngày và tự hủy sau 1 lần gửi
              </span>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="btn-secondary-cic"
              >
                Đóng
              </button>
              {generated.length === 0 ? (
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={generating || targets.length === 0}
                  className="btn-primary-cic inline-flex items-center gap-1.5"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  <span>
                    {pendingOverwriteCount > 0 ? "Tạo lại liên kết mới" : "Tạo liên kết ngay"}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {pendingOverwriteCount > 0 && generated.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" strokeWidth={1.75} />
              <div>
                Có <strong>{pendingOverwriteCount}</strong> bản quyền đang tồn tại liên kết chờ kỹ sư khai báo. Khi tạo liên kết mới, liên kết cũ sẽ tự động bị hủy hiệu lực ngay lập tức.
              </div>
            </div>
          ) : null}

          {generated.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Danh sách bản quyền sẽ tạo liên kết riêng ({targets.length})
              </div>
              <div className="max-h-64 divide-y divide-slate-200/70 overflow-y-auto tabular-nums">
                {targets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 py-2 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">
                        {t.keyCode}
                      </div>
                      <div className="truncate text-[11.5px] text-slate-500">
                        {t.productName}
                      </div>
                    </div>
                    {t.hasActiveCheckinLink ? (
                      <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        Đang có link cũ
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[12.5px] text-emerald-900">
                <span>
                  Đã tạo <strong>{generated.length}</strong> liên kết bảo mật. Hãy sao chép hoặc tải CSV ngay trước khi đóng cửa sổ này (vì hệ thống không lưu lại đường dẫn gốc).
                </span>
                {generated.length > 1 ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyBatchTable()}
                      className="btn-secondary-cic inline-flex h-8 items-center gap-1.5 bg-white px-2.5 text-[12px]"
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Sao chép bảng</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="btn-primary-cic inline-flex h-8 items-center gap-1.5 px-2.5 text-[12px]"
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Tải CSV 1 chạm</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white tabular-nums">
                {generated.map((item) => (
                  <div key={item.keyId} className="space-y-2 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-bold text-slate-900">
                          {item.keyCode}
                        </div>
                        <div className="truncate text-[11.5px] text-slate-500">
                          {item.productName} · Hạn link: {formatPortalDate(item.checkinExpiresAt)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <a
                          href={item.checkinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
                        >
                          <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                          <span>Mở thử</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(item.checkinUrl)}
                          className="btn-primary-cic inline-flex h-7 items-center gap-1 px-2.5 text-[11.5px]"
                        >
                          <Copy className="h-3 w-3" strokeWidth={1.75} />
                          <span>Sao chép</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      readOnly
                      value={item.checkinUrl}
                      onFocus={(e) => e.target.select()}
                      className="input-cic h-8 bg-slate-50 text-[12px] text-slate-700"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SlideOverPanel>

      <ConfirmDialog
        open={confirmRevokeOpen}
        onOpenChange={setConfirmRevokeOpen}
        title="Thu hồi liên kết giao máy?"
        description="Liên kết cũ đã gửi cho kỹ sư sẽ mất hiệu lực ngay lập tức và không thể dùng để khai báo máy nữa."
        confirmLabel="Xác nhận thu hồi"
        variant="danger"
        onConfirm={() => void handleRevokeSingle()}
      />
    </>
  );
}
