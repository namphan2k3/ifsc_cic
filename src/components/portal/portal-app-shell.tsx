"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Laptop,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { portalHref } from "@/lib/portal-href";
import {
  broadcastPortalTenantSwitch,
  PORTAL_TENANT_CHANNEL,
} from "@/lib/portal-client-fetch";
import { ResizableWorkspaceShell } from "@/components/ui/resizable-workspace-shell";
import { toast } from "@/components/ui/toast-provider";
import type { PortalSessionPayload } from "@/lib/auth/portal-session";
import type { PortalCompanyOption } from "@/features/customer-contacts/service";

interface PortalNavItem {
  label: string;
  canonicalPath: string;
  icon: LucideIcon;
}

const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { label: "Tổng quan", canonicalPath: "/portal", icon: LayoutDashboard },
  {
    label: "Bản quyền CIC cung cấp",
    canonicalPath: "/portal/cic-keys",
    icon: ShieldCheck,
  },
  {
    label: "Phần mềm tự quản lý",
    canonicalPath: "/portal/internal-keys",
    icon: Laptop,
  },
  {
    label: "Yêu cầu hỗ trợ kỹ thuật",
    canonicalPath: "/portal/support",
    icon: Headphones,
  },
  {
    label: "Hồ sơ tài khoản",
    canonicalPath: "/portal/profile",
    icon: UserCircle2,
  },
];

export interface PortalAppShellProps {
  session: PortalSessionPayload;
  availableCompanies: PortalCompanyOption[];
  useShortPortalPaths?: boolean;
  children: React.ReactNode;
}

export function PortalAppShell({
  session,
  availableCompanies,
  useShortPortalPaths = false,
  children,
}: PortalAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [switchingToId, setSwitchingToId] = React.useState<string | null>(null);

  const hasMultipleCompanies = availableCompanies.length > 1;

  // `BR-4.1.2`: Listen for cross-tab company switches and auto-reload cleanly
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return;
    }
    const channel = new BroadcastChannel(PORTAL_TENANT_CHANNEL);
    channel.onmessage = (event: MessageEvent<{ type?: string; customerId?: string }>) => {
      if (
        event.data?.type === "tenant_switched" &&
        event.data.customerId &&
        event.data.customerId !== session.customerId
      ) {
        toast.info("Đơn vị làm việc đã thay đổi ở tab khác — đang đồng bộ lại dữ liệu...");
        window.location.reload();
      }
    };
    return () => {
      channel.close();
    };
  }, [session.customerId]);

  function toHref(canonicalPath: string): string {
    return portalHref(canonicalPath, useShortPortalPaths);
  }

  function isActive(canonicalPath: string): boolean {
    const renderedHref = toHref(canonicalPath);
    if (canonicalPath === "/portal") {
      return pathname === "/portal" || pathname === "/";
    }
    return (
      pathname === canonicalPath ||
      pathname.startsWith(`${canonicalPath}/`) ||
      pathname === renderedHref ||
      pathname.startsWith(`${renderedHref}/`)
    );
  }

  async function handleSwitchCompany(targetCustomerId: string) {
    if (targetCustomerId === session.customerId || switchingToId) return;
    setSwitchingToId(targetCustomerId);
    try {
      const res = await fetch("/api/portal/auth/switch-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: targetCustomerId }),
      });
      const json = (await res.json()) as {
        data?: { companyName: string };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể chuyển đổi đơn vị lúc này.");
        return;
      }
      broadcastPortalTenantSwitch(targetCustomerId);
      toast.success(`Đã chuyển sang đơn vị: ${json.data.companyName}`);
      window.location.reload();
    } catch {
      toast.error("Lỗi kết nối khi chuyển đổi đơn vị.");
    } finally {
      setSwitchingToId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/portal/auth/logout", { method: "POST" });
    toast.success("Đã đăng xuất khỏi cổng khách hàng.");
    router.push(toHref("/portal/login"));
    router.refresh();
  }

  const initials = session.fullName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const renderCompanyMenuItems = () => (
    <>
      <div className="border-b border-slate-100 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Chọn đơn vị làm việc ({availableCompanies.length})
      </div>
      {availableCompanies.map((company) => {
        const isCurrent = company.customerId === session.customerId;
        return (
          <DropdownMenu.Item
            key={company.customerId}
            disabled={switchingToId !== null}
            onSelect={() => void handleSwitchCompany(company.customerId)}
            className={cn(
              "mt-0.5 flex cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left outline-none",
              isCurrent
                ? "bg-brand-50 text-brand-700"
                : "text-slate-700 hover:bg-slate-50",
            )}
          >
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-semibold">
                {company.companyName}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                MST: {company.taxCode}
              </div>
            </div>
            {isCurrent ? (
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
            ) : null}
          </DropdownMenu.Item>
        );
      })}
    </>
  );

  const headerNode = (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Mở menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="truncate text-[13px] font-medium text-slate-500">
          {siteConfig.portalTitle}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {hasMultipleCompanies ? (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="inline-flex h-8 max-w-[190px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[12px] font-semibold text-slate-700 transition-colors hover:border-brand-200 hover:bg-brand-50/50 sm:max-w-[260px]"
              >
                {switchingToId ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand-600" />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                )}
                <span className="truncate">{session.companyName}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="cic-popover-content z-50 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                {renderCompanyMenuItems()}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : null}

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-lg py-1 text-left transition-opacity hover:opacity-85 focus:outline-none"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                {initials || "KH"}
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-[13px] font-semibold text-slate-800">
                  {session.fullName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {session.email ?? session.username}
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="cic-popover-content z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
            >
              <div className="border-b border-slate-100 px-2.5 py-2">
                <div className="text-[13px] font-semibold text-slate-900">
                  {session.fullName}
                </div>
                <div className="truncate text-xs text-slate-400">
                  {session.email ?? session.username}
                </div>
              </div>
              <DropdownMenu.Item asChild>
                <Link
                  href={toHref("/portal/profile")}
                  className="mt-1 flex cursor-pointer items-center rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-700 outline-none hover:bg-slate-50"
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
      </div>
    </header>
  );

  return (
    <ResizableWorkspaceShell
      storageKey="cic-lms-portal-sidebar"
      defaultWidth={240}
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
                  href={toHref("/portal")}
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
              <div className="border-b border-slate-100 bg-slate-50/50 px-3.5 py-3">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Đơn vị sử dụng
                </div>
                <div className="mt-0.5 line-clamp-2 text-[12.5px] font-bold leading-snug text-slate-900">
                  {session.companyName}
                </div>
                {session.taxCode && (
                  <div className="mt-0.5 text-[11.5px] text-slate-500 tabular-nums">
                    MST: {session.taxCode}
                  </div>
                )}
                {hasMultipleCompanies ? (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        className="mt-2.5 flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Building2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                          <span>Chuyển đổi đơn vị ({availableCompanies.length})</span>
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="start"
                        sideOffset={6}
                        className="z-50 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                      >
                        {renderCompanyMenuItems()}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                ) : null}
              </div>
            )}

            <nav className="space-y-0.5 p-2.5">
              {PORTAL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.canonicalPath);
                return (
                  <Link
                    key={item.canonicalPath}
                    href={toHref(item.canonicalPath)}
                    prefetch={false}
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
            <div className="space-y-0.5 border-t border-slate-100 p-3.5 text-xs text-slate-500">
              <div className="font-semibold text-slate-700">Hỗ trợ kỹ thuật CIC</div>
              <div className="tabular-nums">Hotline: {siteConfig.contact.hotline}</div>
              <div className="truncate">Email: {siteConfig.contact.supportEmail}</div>
            </div>
          )}
        </>
      )}
    >
      {children}
    </ResizableWorkspaceShell>
  );
}
