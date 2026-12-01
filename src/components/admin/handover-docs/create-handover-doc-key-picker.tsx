"use client";

import * as React from "react";
import { CheckSquare } from "lucide-react";
import type { LicenseKeyListItem } from "@/features/license-keys/schema";
import type {
  HandoverDocType,
  KeyDisplayMode,
} from "@/features/handover-documents/schema";

interface CreateHandoverDocKeyPickerProps {
  docType: HandoverDocType;
  snapshotSource: "selected_keys" | "contract_items";
  onSnapshotSourceChange: (src: "selected_keys" | "contract_items") => void;
  keyDisplayMode: KeyDisplayMode;
  onKeyDisplayModeChange: (mode: KeyDisplayMode) => void;
  eligibleKeys: LicenseKeyListItem[];
  selectedKeyIds: string[];
  activeBbbgKeyIds: ReadonlySet<string>;
  onToggleKey: (keyId: string) => void;
  onSelectAllUnissued: () => void;
}

export function CreateHandoverDocKeyPicker({
  docType,
  snapshotSource,
  onSnapshotSourceChange,
  keyDisplayMode,
  onKeyDisplayModeChange,
  eligibleKeys,
  selectedKeyIds,
  activeBbbgKeyIds,
  onToggleKey,
  onSelectAllUnissued,
}: CreateHandoverDocKeyPickerProps) {
  return (
    <div className="space-y-3">
      {docType === "usage_certificate" ? (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Nguồn danh mục xác nhận (Không in mã Key thật)
          </div>
          <div className="flex flex-wrap gap-2 text-[12.5px]">
            <button
              type="button"
              onClick={() => onSnapshotSourceChange("contract_items")}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                snapshotSource === "contract_items"
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              Theo danh mục Hợp đồng (kể cả chưa cấp Key)
            </button>
            <button
              type="button"
              onClick={() => onSnapshotSourceChange("selected_keys")}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                snapshotSource === "selected_keys"
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              Chọn đích danh các Key đã cấp
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <span className="text-[12px] font-semibold text-slate-600">
            Hiển thị mã Key trên Biên bản:
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => onKeyDisplayModeChange("masked")}
              className={`rounded-md px-2.5 py-1 font-medium ${
                keyDisplayMode === "masked"
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-600"
              }`}
            >
              Che giữa mã Key
            </button>
            <button
              type="button"
              onClick={() => onKeyDisplayModeChange("full")}
              className={`rounded-md px-2.5 py-1 font-medium ${
                keyDisplayMode === "full"
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-600"
              }`}
            >
              In đủ mã Key
            </button>
          </div>
        </div>
      )}

      {docType === "handover_minute" || snapshotSource === "selected_keys" ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Chọn đích danh Key thuộc đợt bàn giao ({selectedKeyIds.length} đã chọn) *
            </span>
            {eligibleKeys.length > 0 ? (
              <button
                type="button"
                onClick={onSelectAllUnissued}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-600 hover:underline"
              >
                <CheckSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Chọn tất cả Key chưa lập BBBG</span>
              </button>
            ) : null}
          </div>
          {eligibleKeys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-[12.5px] text-slate-500">
              Chưa có Key đang hoạt động nào cho đơn vị / hợp đồng này.
            </div>
          ) : (
            <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {eligibleKeys.map((row) => {
                const alreadyInBbbg = activeBbbgKeyIds.has(row.key.id);
                const checked = selectedKeyIds.includes(row.key.id);
                return (
                  <label
                    key={row.key.id}
                    className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-[12.5px] hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleKey(row.key.id)}
                        className="h-4 w-4 rounded accent-brand-500"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900 tabular-nums">
                          {row.key.keyCode}
                        </div>
                        <div className="truncate text-[11.5px] text-slate-500">
                          {row.productName}
                        </div>
                      </div>
                    </div>
                    {alreadyInBbbg ? (
                      <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-700">
                        Đã lập BBBG
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
