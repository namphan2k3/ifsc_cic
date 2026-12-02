"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

const MIN_WIDTH = 184;
const MAX_WIDTH = 320;
const COLLAPSED_WIDTH = 64;

export interface ResizableSidebarRenderProps {
  collapsed: boolean;
  toggleCollapse: () => void;
  closeMobileDrawer: () => void;
}

export interface ResizableWorkspaceShellProps {
  storageKey: string;
  defaultWidth?: number;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  renderSidebar: (ctx: ResizableSidebarRenderProps) => React.ReactNode;
  header: React.ReactNode;
  children: React.ReactNode;
}

export function ResizableWorkspaceShell({
  storageKey,
  defaultWidth = 216,
  mobileOpen,
  onMobileOpenChange,
  renderSidebar,
  header,
  children,
}: ResizableWorkspaceShellProps) {
  const [expandedWidth, setExpandedWidth] = React.useState<number>(defaultWidth);
  const [collapsed, setCollapsed] = React.useState<boolean>(false);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);

  const effectiveWidth = collapsed ? COLLAPSED_WIDTH : expandedWidth;

  React.useEffect(() => {
    try {
      const savedW = window.localStorage.getItem(`${storageKey}:width`);
      const savedC = window.localStorage.getItem(`${storageKey}:collapsed`);
      if (savedW) {
        const num = Number(savedW);
        if (!Number.isNaN(num) && num >= MIN_WIDTH && num <= MAX_WIDTH) {
          setExpandedWidth(num);
        }
      }
      if (savedC === "1") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [storageKey]);

  React.useEffect(() => {
    document.documentElement.style.setProperty(
      "--sidebar-width",
      `${effectiveWidth}px`,
    );
  }, [effectiveWidth]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(`${storageKey}:collapsed`, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleResizeStart(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextX = moveEvent.clientX;
      if (nextX < 110) {
        setCollapsed(true);
        return;
      }
      const clamped = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, nextX));
      setCollapsed(false);
      setExpandedWidth(clamped);
    };

    const onMouseUp = (upEvent: MouseEvent) => {
      setIsDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";

      try {
        if (upEvent.clientX < 110) {
          window.localStorage.setItem(`${storageKey}:collapsed`, "1");
        } else {
          const clamped = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, upEvent.clientX));
          window.localStorage.setItem(`${storageKey}:collapsed`, "0");
          window.localStorage.setItem(`${storageKey}:width`, String(clamped));
        }
      } catch {
        // Ignore storage errors
      }
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Dynamic Resizable & Collapsible Sidebar */}
      <aside
        style={{ width: `${effectiveWidth}px` }}
        className={cn(
          "scrollbar-thin fixed inset-y-0 left-0 z-40 hidden flex-col justify-between overflow-y-auto overflow-x-hidden border-r border-slate-200/90 bg-white lg:flex",
          !isDragging && "transition-[width] duration-200 ease-out",
        )}
      >
        {renderSidebar({
          collapsed,
          toggleCollapse,
          closeMobileDrawer: () => onMobileOpenChange(false),
        })}

        {/* CIC ERP Right-Edge Drag Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi độ rộng thanh menu"
          onMouseDown={handleResizeStart}
          onDoubleClick={toggleCollapse}
          className="absolute right-0 top-0 z-50 h-full w-1.5 cursor-col-resize transition-colors hover:bg-orange-500/50 active:bg-orange-500"
        />
      </aside>

      {/* Mobile Off-Canvas Sidebar */}
      <Dialog.Root open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="cic-overlay fixed inset-0 z-50 bg-slate-900/30 lg:hidden" />
          <Dialog.Content className="scrollbar-thin cic-drawer-left fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-slate-200 bg-white focus:outline-none lg:hidden">
            <Dialog.Title className="sr-only">Menu điều hướng</Dialog.Title>
            <Dialog.Description className="sr-only">Danh sách các phân hệ</Dialog.Description>
            <button
              type="button"
              onClick={() => onMobileOpenChange(false)}
              className="absolute right-2.5 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebar({
              collapsed: false,
              toggleCollapse: () => undefined,
              closeMobileDrawer: () => onMobileOpenChange(false),
            })}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Main Column Synchronized with --sidebar-width */}
      <div
        className={cn(
          "cic-shell-main flex min-h-screen flex-col",
          !isDragging && "lg:transition-[padding-left] lg:duration-200 lg:ease-out",
        )}
      >
        {header}
        <main className="flex-1 p-5 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
