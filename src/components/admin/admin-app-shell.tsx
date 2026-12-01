"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Command } from "cmdk";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  Zap,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { ResizableWorkspaceShell } from "@/components/ui/resizable-workspace-shell";
import { toast } from "@/components/ui/toast-provider";
import type { AdminSessionPayload } from "@/lib/auth/admin-session";
import { ADMIN_NAV_GROUPS, ROLE_LABELS } from "./admin-nav-config";

export interface AdminAppShellProps {
  session: AdminSessionPayload;
  children: React.ReactNode;
}

export function AdminAppShell({ session, children }: AdminAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});

  const visibleGroups = React.useMemo(() => {
    return ADMIN_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(session.role),
      ),
    })).filter((group) => group.items.length > 0);
  }, [session.role]);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    toast.success("Đã đăng xuất khỏi hệ thống quản trị.");
    router.push("/admin/login");
    router.refresh();
  }

  function isItemActive(href: string): boolean {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function toggleGroup(title: string) {
    setCollapsedGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  const initials = session.fullName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const headerNode = (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Mở menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          className="flex h-9 min-w-0 flex-1 max-w-[380px] items-center justify-between rounded-xl bg-slate-100 px-3 text-[13px] text-slate-400 transition-colors hover:bg-slate-200/60 sm:px-3.5"
        >
          <span className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Search className="h-[15px] w-[15px] shrink-0 text-slate-400" />
            <span className="truncate">Tìm kiếm...</span>
          </span>
          <kbd className="ml-2 hidden shrink-0 rounded border border-slate-200/90 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-400 sm:inline-block">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {session.role !== "sales_viewer" && (
          <Link
            href="/admin/customer-keys?quickHandover=1"
            className="btn-primary-cic h-8 whitespace-nowrap px-3 text-xs sm:px-3.5"
          >
            <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">Bàn giao Key nhanh</span>
            <span className="sm:hidden">Bàn giao</span>
          </Link>
        )}

        <div className="hidden h-5 w-px bg-slate-200 sm:block" />

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-lg py-1 text-left transition-opacity hover:opacity-85 focus:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                {initials || "AD"}
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-[13px] font-semibold text-slate-800">
                  {session.fullName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {ROLE_LABELS[session.role]}
                </div>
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
              <div className="border-b border-slate-100 px-2.5 py-2">
                <div className="text-[13px] font-semibold text-slate-900">
                  {session.fullName}
                </div>
                <div className="text-xs text-slate-400">{session.username}</div>
              </div>

              {session.role === "super_admin" && (
                <DropdownMenu.Item asChild>
                  <Link
                    href="/admin/users"
                    className="mt-1 flex cursor-pointer items-center rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-700 outline-none hover:bg-slate-50"
                  >
                    Nhân sự & Phân quyền
                  </Link>
                </DropdownMenu.Item>
              )}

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
    <>
      <ResizableWorkspaceShell
        storageKey="cic-lms-admin-sidebar"
        defaultWidth={216}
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
                    href="/admin"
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
                      {siteConfig.brandName.toUpperCase()}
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

              <nav className="space-y-4 px-2.5 py-2.5">
                {visibleGroups.map((group) => {
                  const isGroupCollapsed = Boolean(collapsedGroups[group.groupTitle]);
                  return (
                    <div key={group.groupTitle}>
                      {!collapsed && (
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.groupTitle)}
                          className="flex w-full items-center justify-between px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 hover:text-slate-600"
                        >
                          <span className="truncate">{group.groupTitle}</span>
                          <ChevronDown
                            className={cn(
                              "h-3 w-3 shrink-0 transition-transform",
                              isGroupCollapsed && "-rotate-90",
                            )}
                          />
                        </button>
                      )}

                      {(!isGroupCollapsed || collapsed) && (
                        <div className="space-y-0.5">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const active = isItemActive(item.href);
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
                                {!collapsed && (
                                  <span className="truncate">{item.label}</span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-slate-100 p-2.5">
              <Link
                href="/admin/integrations"
                title={collapsed ? "Cài đặt" : undefined}
                onClick={closeMobileDrawer}
                className={cn(
                  "flex items-center rounded-lg py-2 text-[13px] transition-colors",
                  collapsed ? "justify-center px-2" : "gap-2.5 px-3",
                  isItemActive("/admin/integrations")
                    ? "bg-brand-50 font-semibold text-brand-700"
                    : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <Settings
                  className="h-[17px] w-[17px] shrink-0 text-slate-400"
                  strokeWidth={1.75}
                />
                {!collapsed && <span className="truncate">Cài đặt</span>}
              </Link>
            </div>
          </>
        )}
      >
        {children}
      </ResizableWorkspaceShell>

      {/* Global Ctrl+K Command Palette */}
      <Dialog.Root open={cmdOpen} onOpenChange={setCmdOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/25" />
          <Dialog.Content className="fixed left-1/2 top-[18%] z-50 w-[92vw] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl focus:outline-none">
            <Dialog.Title className="sr-only">Tìm kiếm toàn hệ thống</Dialog.Title>
            <Dialog.Description className="sr-only">Gõ tên màn hình để di chuyển nhanh</Dialog.Description>
            <Command label="Điều hướng nhanh">
              <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
                <Search className="h-4 w-4 text-slate-400" />
                <Command.Input
                  autoFocus
                  placeholder="Gõ tên phân hệ để chuyển trang nhanh..."
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <Command.List className="scrollbar-thin max-h-72 overflow-y-auto p-2">
                <Command.Empty className="py-6 text-center text-xs text-slate-400">
                  Không tìm thấy phân hệ khớp từ khóa.
                </Command.Empty>

                {visibleGroups.map((group) => (
                  <Command.Group
                    key={group.groupTitle}
                    heading={group.groupTitle}
                    className="px-1 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                  >
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Command.Item
                          key={item.href}
                          value={`${group.groupTitle} ${item.label}`}
                          onSelect={() => {
                            setCmdOpen(false);
                            router.push(item.href);
                          }}
                          className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-700 data-[selected=true]:bg-brand-50 data-[selected=true]:text-brand-700"
                        >
                          <Icon className="h-4 w-4 text-slate-400" />
                          <span>{item.label}</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                ))}
              </Command.List>
            </Command>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
