"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Activity,
  BookmarkCheck,
  ChevronDown,
  Compass,
  Download,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Buyer Discovery", href: "/discovery", icon: Compass },
  { label: "All Buyers", href: "/buyers", icon: Users },
  { label: "Add Buyer", href: "/buyers/new", icon: UserPlus },
  { label: "Import Data", href: "/import", icon: Upload },
  { label: "Export Data", href: "/export", icon: Download },
  { label: "Saved Lists", href: "/lists", icon: BookmarkCheck },
  { label: "Activity History", href: "/activity", icon: Activity },
  { label: "Settings", href: "/settings", icon: Settings },
];

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/discovery", title: "Buyer Discovery" },
  { prefix: "/buyers/new", title: "Add Buyer" },
  { prefix: "/buyers", title: "All Buyers" },
  { prefix: "/import", title: "Import Data" },
  { prefix: "/export", title: "Export Data" },
  { prefix: "/lists", title: "Saved Lists" },
  { prefix: "/activity", title: "Activity History" },
  { prefix: "/settings", title: "Settings" },
];

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    companyName?: string | null;
  };
  demoMode?: boolean;
  children: React.ReactNode;
}

export function AppShell({ user, demoMode = false, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const currentTitle =
    ROUTE_TITLES.find((r) => pathname.startsWith(r.prefix))?.title ?? "LeadBridge";

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (q) {
      router.push(`/buyers?search=${encodeURIComponent(q)}`);
    } else {
      router.push("/buyers");
    }
  };

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/login" });
  };

  const isNavActive = (href: string) => {
    if (href === "/buyers") {
      return (
        pathname === "/buyers" ||
        (pathname.startsWith("/buyers/") && pathname !== "/buyers/new")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex h-full flex-col bg-[#0F172A] text-[#F8FAFC]">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <Globe className="h-4 w-4" />
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white">
                LeadBridge
              </span>
              <span className="block truncate text-[11px] text-slate-400">
                Buyer Intelligence
              </span>
            </div>
          )}
        </Link>

        {!mobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !mobile ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-[#2563EB] text-white"
                  : "text-slate-300 hover:bg-slate-800/80 hover:text-white",
                collapsed && !mobile && "justify-center px-2"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-2.5">
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed && !mobile ? "Logout" : undefined}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/80 hover:text-white",
            collapsed && !mobile && "justify-center px-2"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || mobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-slate-800 bg-[#0F172A] transition-all duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-60"
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent mobile />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] hover:bg-[#F8FAFC] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-base font-semibold text-[#0F172A] sm:text-lg">
              {currentTitle}
            </h1>
            {demoMode && (
              <span className="hidden rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#92400E] sm:inline-block">
                Local Demo Mode (Fictional Data)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <form
              onSubmit={handleGlobalSearch}
              className="relative hidden w-56 md:block lg:w-72"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search buyers, domains, emails..."
                className="h-9 pl-9 text-sm"
                aria-label="Global search"
              />
            </form>

            <Button asChild size="sm" className="shrink-0">
              <Link href="/buyers/new">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Add Buyer</span>
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm hover:bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-semibold text-[#2563EB]">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden max-w-[120px] truncate text-xs font-medium text-[#0F172A] sm:inline">
                    {user.name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-medium text-[#0F172A]">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-[#64748B]">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4 text-[#64748B]" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/activity">
                    <Activity className="h-4 w-4 text-[#64748B]" />
                    <span>Activity History</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-[#DC2626] focus:text-[#DC2626]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
