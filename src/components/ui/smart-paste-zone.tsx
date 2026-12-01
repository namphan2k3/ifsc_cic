"use client";

import * as React from "react";
import {
  hasVietnameseDiacriticsInKey,
  normalizeLicenseKeyCode,
} from "@/lib/erp-seam";

export interface SmartPasteZoneProps {
  value: string;
  onChange: (nextRawValue: string, parsedCleanLines: string[]) => void;
  placeholder?: string;
  rows?: number;
}

export function SmartPasteZone({
  value,
  onChange,
  placeholder = "Dán trực tiếp cột mã License Key từ Excel hoặc Email vào đây (Ctrl+V), mỗi dòng 1 mã...",
  rows = 4,
}: SmartPasteZoneProps) {
  const analysis = React.useMemo(() => {
    const cleanLines = value
      .split(/\r?\n/)
      .map((line) => normalizeLicenseKeyCode(line))
      .filter((line) => line.length > 0);

    const uniqueSet = new Set<string>();
    let duplicateCount = 0;
    let diacriticWarningCount = 0;

    for (const key of cleanLines) {
      if (uniqueSet.has(key)) duplicateCount += 1;
      uniqueSet.add(key);
      if (hasVietnameseDiacriticsInKey(key)) diacriticWarningCount += 1;
    }

    return {
      totalCount: cleanLines.length,
      duplicateCount,
      diacriticWarningCount,
    };
  }, [value]);

  function handleChange(nextRaw: string) {
    const parsed = nextRaw
      .split(/\r?\n/)
      .map((line) => normalizeLicenseKeyCode(line))
      .filter((line) => line.length > 0);
    onChange(nextRaw, parsed);
  }

  return (
    <div className="space-y-1.5">
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        className="input-cic h-auto py-2.5 text-[13px] tabular-nums"
      />

      {analysis.totalCount > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-medium text-emerald-700">
            Đã nhận diện {analysis.totalCount} dòng hợp lệ
          </span>

          {analysis.duplicateCount > 0 && (
            <span className="font-medium text-rose-600">
              • Trùng {analysis.duplicateCount} mã trong danh sách
            </span>
          )}

          {analysis.diacriticWarningCount > 0 && (
            <span className="font-medium text-amber-600">
              • Cảnh báo {analysis.diacriticWarningCount} dòng chứa dấu Tiếng Việt
            </span>
          )}
        </div>
      )}
    </div>
  );
}
