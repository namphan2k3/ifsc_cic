"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Laptop,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { ResizableWorkspaceShell } from "@/components/ui/resizable-workspace-shell";
import { toast } from "@/components/ui/toast-provider";
import type { PortalSessionPayload } from "@/lib/auth/portal-session";

interface PortalNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { label: "Tổng quan", href: "/portal", icon: LayoutDashboard },
  { label: "Bản quyền CIC cung cấp", href: "/portal/cic-keys", icon: ShieldCheck },
  { label: "Phần mềm tự quản lý", href: "/portal/internal-keys", icon: Laptop },
  { label: "Yêu cầu hỗ trợ kỹ thuật", href: "/portal/support", icon: Headphones },
  { label: "Hồ sơ tài khoản", href: "/portal/profile", icon: UserCircle2 },
];

export interface PortalAppShellProps {
  session: PortalSessionPayload;
  children: React.ReactNode;
}

export function PortalAppShell({ session, children }: PortalAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  function isActive(href: string): boolean {
    if (href === "/portal") return pathname === "/portal";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    await fetch("/api/portal/auth/logout", { method: "POST" });
    toast.success("Đã đăng xuất khỏi cổng khách hàng.");
    router.push("/portal/login");
    router.refresh();
  }

  const initials = session.fullName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const headerNode = (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Mở menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="text-[13px] font-medium text-slate-500">
          {siteConfig.portalTitle}
        </div>
      </div>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            className="flex items-center gap-2.5 rounded-lg py-1 text-left transition-opacity hover:opacity-85 focus:outline-none"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
              {initials || "KH"}
            </div>
            <div className="hidden leading-tight sm:block">
              <div className="text-[13px] font-semibold text-slate-800">
                {session.fullName}
              </div>
              <div className="text-[11px] text-slate-500">{session.username}</div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
          >
            <DropdownMenu.Item asChild>
              <Link
                href="/portal/profile"
                className="flex cursor-pointer items-center rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-700 outline-none hover:bg-slate-50"
              >
                Hồ sơ tài khoản
              </Link>
            </DropdownMenu.Item>

            <DropdownMenu.Item
              onSelect={() => void handleLogout()}
              className="mt-0.5 flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-rose-600 outline-none hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );

  return (
    <ResizableWorkspaceShell
      storageKey="cic-lms-portal-sidebar"
      defaultWidth={224}
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      header={headerNode}
      renderSidebar={({ collapsed, toggleCollapse, closeMobileDrawer }) => (
        <>
          <div>
            <div
              className={cn(
                "flex h-14 items-center border-b border-slate-100",
                collapsed ? "justify-center px-2" : "justify-between px-3.5",
              )}
            >
              {!collapsed && (
                <Link
                  href="/portal"
                  onClick={closeMobileDrawer}
                  className="flex min-w-0 items-center gap-2"
                >
                  <Image
                    src="/images/cic-logo.png"
                    alt="CIC"
                    width={110}
                    height={66}
                    priority
                    className="h-6 w-auto shrink-0 object-contain"
                  />
                  <span className="truncate text-[13px] font-bold tracking-tight text-slate-900">
                    CỔNG KHÁCH HÀNG
                  </span>
                </Link>
              )}

              <button
                type="button"
                onClick={toggleCollapse}
                title={collapsed ? "Mở rộng thanh menu" : "Thu gọn thanh menu"}
                className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-600 lg:inline-flex"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            </div>

            {!collapsed && (
              <div className="border-b border-slate-100 px-4 py-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Đơn vị sử dụng
                </div>
                <div className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900">
                  {session.companyName}
                </div>
                {session.taxCode && (
                  <div className="mt-0.5 text-xs text-slate-500">
                    MST: {session.taxCode}
                  </div>
                )}
              </div>
            )}

            <nav className="space-y-0.5 p-2.5">
              {PORTAL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    onClick={closeMobileDrawer}
                    className={cn(
                      "flex items-center rounded-lg py-2 text-[13px] transition-colors",
                      collapsed ? "justify-center px-2" : "gap-2.5 px-3",
                      active
                        ? "bg-brand-50 font-semibold text-brand-700"
                        : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[17px] w-[17px] shrink-0",
                        active ? "text-brand-600" : "text-slate-400",
                      )}
                      strokeWidth={1.75}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          {!collapsed && (
            <div className="space-y-1 border-t border-slate-100 p-4 text-xs text-slate-500">
              <div className="font-medium text-slate-700">Hỗ trợ kỹ thuật CIC</div>
              <div>Điện thoại: {siteConfig.contact.hotline}</div>
            </div>
          )}
        </>
      )}
    >
      {children}
    </ResizableWorkspaceShell>
  );
}
