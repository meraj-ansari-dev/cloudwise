"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Activity,
  BookOpen,
  Calculator,
  Cloud,
  Code2,
  GitCompare,
  IndianRupee,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Save,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CLOUD_CONFIG } from "@/config/cloud.config";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  match?: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", match: ["/", "/dashboard"], icon: LayoutDashboard },
  { label: "Workload Estimator", href: "/estimator", icon: Calculator },
  { label: "Elasticity Simulator", href: "/simulator", icon: Activity },
  { label: "Saved Scenarios", href: "/scenarios", match: ["/scenarios", "/scenario"], icon: Save },
  { label: "Compare Scenarios", href: "/compare", icon: GitCompare },
  { label: "Break-even Analysis", href: "/break-even", icon: TrendingUp },
  { label: "Rate Card", href: "/rate-card", icon: IndianRupee },
  { label: "How We Decide", href: "/how-we-decide", icon: BookOpen },
  { label: "API Documentation", href: "/api-docs", icon: Code2 },
];

const subscribeNoop = () => () => {};

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle color theme"
      title={mounted ? `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode` : "Toggle theme"}
    >
      {mounted && resolvedTheme === "dark" ? (
        <Sun className="h-4 w-4 text-amber-400" />
      ) : (
        <Moon className="h-4 w-4 text-slate-600" />
      )}
    </Button>
  );
}

function isNavItemActive(item: NavItem, pathname: string) {
  if (item.match) {
    return item.match.some((m) =>
      m === "/" ? pathname === "/" : pathname === m || pathname.startsWith(`${m}/`)
    );
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarNav({
  pathname,
  collapsed,
  mobile = false,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-1 px-2 py-3" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isNavItemActive(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => mobile && onNavigate?.()}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary dark:bg-primary/20 dark:text-blue-300"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
              collapsed && !mobile && "justify-center px-2"
            )}
            title={collapsed && !mobile ? item.label : undefined}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active
                  ? "text-primary dark:text-blue-300"
                  : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:border-r lg:border-border lg:bg-card lg:sticky lg:top-0 lg:h-screen transition-all duration-200 shrink-0",
          collapsed ? "lg:w-[68px]" : "lg:w-[252px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-border px-4",
            collapsed ? "justify-center px-2" : "justify-between"
          )}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Cloud className="h-4.5 w-4.5" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-tight text-foreground">CloudWise</p>
                <p className="text-[11px] text-muted-foreground">ABES Cloud Advisor</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          )}
        </div>

        <SidebarNav pathname={pathname} collapsed={collapsed} />

        <div className="border-t border-border p-3">
          {collapsed ? (
            <Button
              variant="ghost"
              size="icon"
              className="w-full text-muted-foreground"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          ) : (
            <div className="rounded-lg bg-muted/70 p-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-foreground">Rate Card</span>
                <Badge variant="indigo">v{CLOUD_CONFIG.configVersion}</Badge>
              </div>
              <p>Fictional {CLOUD_CONFIG.providerName} pricing. Zero paid APIs required.</p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5"
                onClick={() => setMobileOpen(false)}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Cloud className="h-4.5 w-4.5" />
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-bold">CloudWise</p>
                  <p className="text-[11px] text-muted-foreground">ABES Cloud Advisor</p>
                </div>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <SidebarNav
              pathname={pathname}
              collapsed={false}
              mobile
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <Badge variant="default">Cloud Hackathon 2026 · Problem 2</Badge>
              <span className="truncate text-xs text-muted-foreground">
                ABES Engineering College
              </span>
            </div>
            <span className="font-semibold text-sm sm:hidden">CloudWise</span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/estimator">
                <Calculator className="h-3.5 w-3.5" />
                Estimate Workload
              </Link>
            </Button>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-border bg-card/50 px-4 py-4 text-xs text-muted-foreground lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              CloudWise · Intelligent Cloud Service Model &amp; Cost Advisor (Fictional{" "}
              {CLOUD_CONFIG.providerName} rates in INR)
            </p>
            <p className="font-mono text-[11px]">
              Config v{CLOUD_CONFIG.configVersion} ·{" "}
              <Link href="/health" className="underline hover:text-foreground">
                /health
              </Link>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
