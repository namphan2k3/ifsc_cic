"use client";

import * as React from "react";
import { Copy, Download, Link2, Lock } from "lucide-react";
import { USAGE_STATUS_LABELS } from "@/features/license-keys/schema";
import type { PortalCicKeyItem } from "@/features/portal-cic-keys/schema";
import {
  formatPortalDate,
  PORTAL_LEGAL_STATUS_BADGE,
  PORTAL_LEGAL_STATUS_LABELS,
  resolvePortalLegalStatus,
} from "./portal-cic-keys-helpers";

interface PortalCicKeysMobileCardsProps {
  items: PortalCicKeyItem[];
  onCopyKey: (item: PortalCicKeyItem) => void;
  onOpenDetail: (item: PortalCicKeyItem) => void;
  onOpenCheckin: (item: PortalCicKeyItem) => void;
}

export function PortalCicKeysMobileCards({
  items,
  onCopyKey,
  onOpenDetail,
  onOpenCheckin,
}: PortalCicKeysMobileCardsProps) {
  return (
    <div className="divide-y divide-slate-100 md:hidden">
      {items.map((item) => (
        <div key={item.id} className="space-y-2 p-3.5 tabular-nums">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 break-all text-[13px] font-semibold text-slate-900">
                <span>{item.keyCode}</span>
                {item.isRevokedLocked ? (
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onCopyKey(item)}
                    aria-label="Sao chép mã Key"
                    className="rounded p-1 text-slate-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="text-[12px] text-slate-600">{item.productName}</div>
            </div>
            {(() => {
              const legal = resolvePortalLegalStatus(item.effectiveStatus);
              return (
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${PORTAL_LEGAL_STATUS_BADGE[legal]}`}
                >
                  {PORTAL_LEGAL_STATUS_LABELS[legal]}
                </span>
              );
            })()}
          </div>
          <div className="text-[12px] text-slate-500">
            Hạn: {formatPortalDate(item.expiredAt)} ·{" "}
            {USAGE_STATUS_LABELS[item.usageStatus]}
          </div>
          {item.pcName || item.endUserName ? (
            <div className="text-[12px] text-slate-700">
              {[item.pcName, item.endUserName, item.department]
                .filter(Boolean)
                .join(" · ")}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenDetail(item)}
              className="btn-secondary-cic h-8 px-3 text-[12px]"
            >
              {item.isRevokedLocked ? "Xem lịch sử" : "Cập nhật máy"}
            </button>
            {!item.isRevokedLocked ? (
              <button
                type="button"
                onClick={() => onOpenCheckin(item)}
                className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-3 text-[12px]"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Tạo link</span>
              </button>
            ) : null}
            {!item.isRevokedLocked && item.installerUrl ? (
              <a
                href={item.installerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary-cic inline-flex h-8 items-center gap-1 px-3 text-[12px]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải bộ cài</span>
              </a>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
