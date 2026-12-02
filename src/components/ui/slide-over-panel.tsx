"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export type SlideOverSize = "md" | "lg" | "xl" | "2xl";

const DEFAULT_WIDTH_PX: Record<SlideOverSize, number> = {
  md: 540,
  lg: 680,
  xl: 860,
  "2xl": 1080,
};

export interface SlideOverPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: SlideOverSize;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function SlideOverPanel({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  children,
  footer,
}: SlideOverPanelProps) {
  const [panelWidth, setPanelWidth] = React.useState<number>(DEFAULT_WIDTH_PX[size]);
  const [isResizing, setIsResizing] = React.useState<boolean>(false);

  React.useEffect(() => {
    setPanelWidth(DEFAULT_WIDTH_PX[size]);
  }, [size]);

  React.useEffect(() => {
    if (open) {
      document.body.classList.add("slide-panel-open");
    } else {
      document.body.classList.remove("slide-panel-open");
    }
    return () => document.body.classList.remove("slide-panel-open");
  }, [open]);

  function handleResizeStart(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsResizing(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = window.innerWidth - moveEvent.clientX;
      const sidebarCss = getComputedStyle(document.documentElement)
        .getPropertyValue("--sidebar-width")
        .trim();
      const sidebarPx = Number.parseInt(sidebarCss, 10) || 216;
      const maxAllowed = Math.max(420, window.innerWidth - sidebarPx - 28);
      setPanelWidth(Math.min(maxAllowed, Math.max(400, nextWidth)));
    };

    const onMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Scoped to right of sidebar on desktop just like CIC ERP (fade-only, zero backdrop-blur) */}
        <Dialog.Overlay className="cic-overlay fixed inset-0 z-40 bg-slate-900/30 lg:left-[var(--sidebar-width)]" />

        <Dialog.Content
          style={{ width: `min(100vw, ${panelWidth}px)` }}
          className={cn(
            "slide-panel-stacked cic-slide-over-right fixed inset-y-0 right-0 z-50 flex flex-col border-l border-slate-200 bg-white focus:outline-none lg:max-w-[calc(100vw-var(--sidebar-width)-24px)]",
            !isResizing && "transition-[width] duration-150 ease-out",
          )}
        >
          {/* Left-edge Drag-to-Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Kéo để thay đổi độ rộng biểu mẫu"
            onMouseDown={handleResizeStart}
            className="absolute -left-1 top-0 z-50 hidden h-full w-2 cursor-col-resize transition-colors hover:bg-orange-500/50 active:bg-orange-500 lg:block"
          />

          {/* CIC ERP Signature Vertical Orange Tab on Left Edge */}
          <Dialog.Close asChild>
            <button
              type="button"
              title="Đóng biểu mẫu (Esc)"
              className="absolute -left-[32px] top-4 z-40 hidden h-36 w-[32px] flex-col items-center justify-between rounded-l-xl border border-r-0 border-brand-700 bg-brand-600 py-2.5 text-white shadow-lg transition-colors hover:bg-brand-700 lg:flex"
            >
              <span
                style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                className="max-h-24 truncate text-[11px] font-semibold tracking-wide"
              >
                {title}
              </span>
              <X className="h-3.5 w-3.5 opacity-85" />
            </button>
          </Dialog.Close>

          {/* Sticky Panel Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-[17px] font-bold text-slate-900">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Thin-Scrollbar Form Body */}
          <div className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain bg-slate-50/50 p-5 sm:p-6">
            {children}
          </div>

          {/* Sticky Action Footer */}
          {footer && (
            <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-6 py-3.5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
