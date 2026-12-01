"use client";

import * as React from "react";
import { Command } from "cmdk";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface SearchComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
}

export function SearchCombobox({
  options,
  value,
  onChange,
  placeholder = "Chọn mục...",
  searchPlaceholder = "Gõ từ khóa để lọc nhanh...",
  emptyText = "Không tìm thấy kết quả phù hợp.",
  disabled = false,
}: SearchComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const selected = React.useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  React.useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "input-cic flex items-center justify-between text-left",
          !selected && "text-slate-400",
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <Command label="Tìm kiếm lựa chọn">
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <Command.Input
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <Command.List className="max-h-56 overflow-y-auto p-1.5">
              <Command.Empty className="px-3 py-4 text-center text-xs text-slate-400">
                {emptyText}
              </Command.Empty>

              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <Command.Item
                    key={opt.value}
                    value={`${opt.label} ${opt.sublabel ?? ""}`}
                    onSelect={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-colors data-[selected=true]:bg-brand-50 data-[selected=true]:text-brand-700",
                      isSelected ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-700",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="truncate text-xs text-slate-400 tabular-nums">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="ml-2 h-3.5 w-3.5 shrink-0 text-brand-600" />}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </div>
      )}
    </div>
  );
}
