"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Bell,
  ChevronRight,
  ExternalLink,
  House,
  LoaderCircle,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingCart,
  Tag,
  TriangleAlert,
  Truck,
  Users,
  X,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminProfile } from "@/lib/admin/auth";
import { formatAdminMoney } from "@/lib/admin/metrics";
import type { AdminSearchResults, AttentionCounts } from "@/lib/admin/queries";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: House, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, badgeKey: "newOrders" as const },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: Tag },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, exact: true },
  { href: "/admin/analytics/meta-events", label: "Meta Event Health", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function routeBreadcrumb(pathname: string): string {
  if (pathname === "/admin") return "Overview";
  if (pathname.startsWith("/admin/orders")) return "Orders";
  if (pathname.startsWith("/admin/products")) return "Products";
  if (pathname.startsWith("/admin/categories")) return "Categories";
  if (pathname.startsWith("/admin/customers")) return "Customers";
  if (pathname.startsWith("/admin/analytics/meta-events")) return "Meta Event Health";
  if (pathname.startsWith("/admin/analytics")) return "Analytics";
  if (pathname.startsWith("/admin/settings")) return "Settings";
  return "Overview";
}

function AdminRouteWatcher({ onSettled }: { onSettled: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";

  useEffect(() => {
    onSettled();
  }, [pathname, searchKey, onSettled]);

  return null;
}

export default function AdminShell({
  admin,
  attention,
  children,
}: {
  admin: AdminProfile;
  attention: AttentionCounts;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const currentTitle = routeBreadcrumb(pathname);
  const totalAlerts = attention.newOrders + attention.toDispatch + attention.lowStockProducts;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminSearchResults | null>(null);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);

  const clearNavigating = useCallback(() => {
    setNavigatingTo(null);
  }, []);

  // Safety timeout if a navigation is interrupted
  useEffect(() => {
    if (!navigatingTo) return;
    const timer = window.setTimeout(() => setNavigatingTo(null), 12000);
    return () => window.clearTimeout(timer);
  }, [navigatingTo]);

  function handleAdminLinkCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
    if (!anchor) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download")) return;

    let dest: URL;
    try {
      dest = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }
    if (dest.origin !== window.location.origin || !dest.pathname.startsWith("/admin")) return;
    if (
      dest.pathname === window.location.pathname &&
      dest.search === window.location.search
    ) {
      return;
    }

    setNavigatingTo(`${dest.pathname}${dest.search}`);
  }

  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const searchDialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchOpenerRef = useRef<HTMLElement | null>(null);
  const bellWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  // Close drawer on desktop resize
  useEffect(() => {
    function onResize() {
      if (window.innerWidth >= 1280) setDrawerOpen(false);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Drawer scroll lock + Escape + focus management
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerCloseRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuTriggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  // Outside-click / Escape for popovers
  useEffect(() => {
    if (!bellOpen && !profileOpen) return;
    function onClick(event: MouseEvent) {
      const target = event.target as Node;
      if (bellOpen && bellWrapRef.current && !bellWrapRef.current.contains(target)) {
        setBellOpen(false);
      }
      if (profileOpen && profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBellOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [bellOpen, profileOpen]);

  // Search dialog sync
  useEffect(() => {
    const dialog = searchDialogRef.current;
    if (!dialog) return;
    if (searchOpen && !dialog.open) {
      dialog.showModal();
      searchInputRef.current?.focus();
    } else if (!searchOpen && dialog.open) {
      dialog.close();
      searchOpenerRef.current?.focus();
    }
  }, [searchOpen]);

  // Debounced search fetch
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchState("loading");
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as AdminSearchResults;
        if (!controller.signal.aborted) {
          setSearchResults(data);
          setSearchState("ready");
        }
      } catch {
        if (!controller.signal.aborted) setSearchState("error");
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchOpen]);

  function openSearch(opener: HTMLElement) {
    searchOpenerRef.current = opener;
    setSearchOpen(true);
  }

  function renderNavItems(isOverlay = false) {
    return (
      <>
        <nav className="admin-nav-list" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const badgeCount = item.badgeKey ? attention[item.badgeKey] : 0;
            const navPath = navigatingTo ? navigatingTo.split("?")[0] : "";
            const isItemLoading = Boolean(
              navigatingTo &&
                (item.exact ? navPath === item.href : navPath.startsWith(item.href)),
            );
            return (
              <Link
                key={item.href}
                href={item.href}
                className="admin-nav-item"
                aria-current={active ? "page" : undefined}
                data-loading={isItemLoading ? "true" : undefined}
                title={item.label}
                onClick={isOverlay ? () => setDrawerOpen(false) : undefined}
              >
                {isItemLoading ? (
                  <LoaderCircle className="admin-spin" aria-hidden="true" />
                ) : (
                  <Icon aria-hidden="true" />
                )}
                <span className="admin-nav-label">{item.label}</span>
                {badgeCount > 0 && (
                  <span
                    className="admin-nav-badge admin-tabular"
                    aria-label={`${badgeCount} pending orders`}
                  >
                    {badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-nav-item"
            title="View store"
          >
            <ExternalLink aria-hidden="true" />
            <span className="admin-nav-label">View store</span>
          </Link>

          <form action="/admin/logout" method="post">
            <button type="submit" className="admin-sidebar-profile" title={`Sign out (${admin.displayName})`}>
              <span className="admin-avatar" aria-hidden="true">
                {admin.initials}
              </span>
              <span className="admin-sidebar-profile-meta">
                <strong>{admin.displayName}</strong>
                <small>{admin.email}</small>
              </span>
              <LogOut size={15} className="admin-sidebar-chevron" aria-hidden="true" />
            </button>
          </form>
        </div>
      </>
    );
  }

  const hasSearchMatches =
    searchResults &&
    (searchResults.orders.length > 0 ||
      searchResults.products.length > 0 ||
      searchResults.categories.length > 0);

  return (
    <div className="admin-root" onClickCapture={handleAdminLinkCapture}>
      <Suspense fallback={null}>
        <AdminRouteWatcher onSettled={clearNavigating} />
      </Suspense>
      {navigatingTo && (
        <div
          className="admin-nav-progress"
          role="progressbar"
          aria-valuetext="Loading page"
          aria-label="Loading page"
        />
      )}
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Primary sidebar">
          <Link href="/admin" className="admin-sidebar-brand" aria-label="MontagePK Admin Home">
            <span className="admin-sidebar-logo-mark">
              <Image src="/brand/montagepk-icon.webp" alt="" width={24} height={24} priority />
            </span>
            <span className="admin-sidebar-wordmark">MontagePK</span>
          </Link>
          {renderNavItems(false)}
        </aside>

        {drawerOpen && (
          <>
            <button
              type="button"
              className="admin-drawer-backdrop"
              aria-label="Close navigation menu"
              onClick={() => {
                setDrawerOpen(false);
                menuTriggerRef.current?.focus();
              }}
            />
            <div
              className="admin-drawer-panel"
              role="dialog"
              aria-modal="true"
              aria-label="MontagePK Admin Navigation"
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 14 }}>
                <Link
                  href="/admin"
                  className="admin-sidebar-brand"
                  style={{ padding: "4px 6px" }}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="admin-sidebar-logo-mark">
                    <Image src="/brand/montagepk-icon.webp" alt="" width={24} height={24} />
                  </span>
                  <span className="admin-sidebar-wordmark" style={{ display: "inline" }}>
                    MontagePK
                  </span>
                </Link>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  className="admin-icon-btn"
                  style={{ color: "var(--admin-sidebar-fg)" }}
                  aria-label="Close navigation"
                  onClick={() => {
                    setDrawerOpen(false);
                    menuTriggerRef.current?.focus();
                  }}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }} className="admin-drawer-nav-expanded">
                {renderNavItems(true)}
              </div>
            </div>
          </>
        )}

        <div className="admin-main-wrap">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button
                ref={menuTriggerRef}
                type="button"
                className="admin-menu-trigger"
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <Menu size={20} aria-hidden="true" />
              </button>

              <nav className="admin-breadcrumbs" aria-label="Breadcrumb">
                <Link href="/admin">Dashboard</Link>
                <ChevronRight size={14} aria-hidden="true" />
                <strong>{currentTitle}</strong>
                {navigatingTo && (
                  <span
                    className="admin-pill admin-pill-info"
                    style={{ gap: 5, fontSize: 11, marginLeft: 4 }}
                    role="status"
                  >
                    <LoaderCircle size={11} className="admin-spin" aria-hidden="true" />
                    Loading…
                  </span>
                )}
              </nav>
            </div>

            <div className="admin-topbar-right">
              <button
                type="button"
                className="admin-search-trigger-bar"
                onClick={(e) => openSearch(e.currentTarget)}
              >
                <Search aria-hidden="true" />
                <span>Search orders, products, categories…</span>
              </button>

              <button
                type="button"
                className="admin-icon-btn admin-search-icon-btn"
                aria-label="Search admin"
                onClick={(e) => openSearch(e.currentTarget)}
              >
                <Search aria-hidden="true" />
              </button>

              <div className="admin-popover-wrap" ref={bellWrapRef}>
                <button
                  type="button"
                  className="admin-icon-btn"
                  aria-label={
                    totalAlerts > 0
                      ? `Notifications: ${totalAlerts} items need attention`
                      : "Notifications: all caught up"
                  }
                  aria-expanded={bellOpen}
                  onClick={() => {
                    setProfileOpen(false);
                    setBellOpen((v) => !v);
                  }}
                >
                  <Bell aria-hidden="true" />
                  {totalAlerts > 0 && <span className="admin-bell-dot" aria-hidden="true" />}
                </button>

                {bellOpen && (
                  <div className="admin-popover" role="dialog" aria-label="Notifications">
                    <div className="admin-popover-head">
                      <strong>Needs attention</strong>
                      <span className="admin-tabular">{totalAlerts} total</span>
                    </div>
                    {totalAlerts === 0 ? (
                      <p style={{ margin: "10px 8px", fontSize: 13, color: "var(--admin-muted-fg)" }}>
                        All caught up. No pending alerts right now.
                      </p>
                    ) : (
                      <div>
                        <Link
                          href="/admin/orders?status=pending"
                          className="admin-popover-item"
                          onClick={() => setBellOpen(false)}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            <ShoppingCart size={15} aria-hidden="true" />
                            New orders
                          </span>
                          <span className="admin-pill admin-pill-warning admin-tabular">
                            {attention.newOrders}
                          </span>
                        </Link>
                        <Link
                          href="/admin/orders?status=confirmed"
                          className="admin-popover-item"
                          onClick={() => setBellOpen(false)}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            <Truck size={15} aria-hidden="true" />
                            To dispatch
                          </span>
                          <span className="admin-pill admin-pill-info admin-tabular">
                            {attention.toDispatch}
                          </span>
                        </Link>
                        <Link
                          href="/admin/products?stock=low"
                          className="admin-popover-item"
                          onClick={() => setBellOpen(false)}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            <TriangleAlert size={15} aria-hidden="true" />
                            Low stock products
                          </span>
                          <span className="admin-pill admin-pill-danger admin-tabular">
                            {attention.lowStockProducts}
                          </span>
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="admin-popover-wrap" ref={profileWrapRef}>
                <button
                  type="button"
                  className="admin-icon-btn"
                  aria-label={`Account menu for ${admin.displayName}`}
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setBellOpen(false);
                    setProfileOpen((v) => !v);
                  }}
                >
                  <span className="admin-avatar admin-avatar-light">{admin.initials}</span>
                </button>

                {profileOpen && (
                  <div className="admin-popover" role="dialog" aria-label="Account">
                    <div className="admin-popover-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                      <strong>{admin.displayName}</strong>
                      <span>{admin.email} · {admin.role}</span>
                    </div>
                    <Link
                      href="/admin/settings"
                      className="admin-popover-item"
                      onClick={() => setProfileOpen(false)}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <Settings size={15} aria-hidden="true" />
                        Store & threshold settings
                      </span>
                    </Link>
                    <form action="/admin/logout" method="post">
                      <button type="submit" className="admin-popover-item">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <LogOut size={15} aria-hidden="true" />
                          Sign out
                        </span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="admin-content">{children}</main>
        </div>
      </div>

      <dialog
        ref={searchDialogRef}
        className="admin-dialog"
        aria-label="Search MontagePK Admin"
        onClose={() => setSearchOpen(false)}
        onClick={(e) => {
          if (e.target === searchDialogRef.current) setSearchOpen(false);
        }}
      >
        <div className="admin-search-box">
          <Search size={18} aria-hidden="true" style={{ color: "var(--admin-muted-fg)", flexShrink: 0 }} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setSearchOpen(false);
              }
            }}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              if (!val.trim()) {
                setSearchResults(null);
                setSearchState("idle");
              }
            }}
            placeholder="Search order #, customer, UTM campaign, product, or category…"
            aria-label="Search orders, campaigns, products, and categories"
          />
          {searchState === "loading" && <LoaderCircle size={16} aria-label="Searching" />}
          <button
            type="button"
            className="admin-icon-btn"
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-search-results">
          {searchState === "idle" && (
            <p style={{ margin: "12px 8px", fontSize: 13, color: "var(--admin-muted-fg)" }}>
              Type an order number (e.g. 1001), customer name, UTM campaign/ad, product title, or category.
            </p>
          )}
          {searchState === "error" && (
            <div className="admin-alert admin-alert-danger" role="alert">
              Search is unavailable right now. Please try again.
            </div>
          )}
          {searchState === "ready" && !hasSearchMatches && (
            <p style={{ margin: "12px 8px", fontSize: 13, color: "var(--admin-muted-fg)" }}>
              No matching orders, products, or categories found for “{searchQuery.trim()}”.
            </p>
          )}
          {searchState === "ready" && hasSearchMatches && searchResults && (
            <>
              {searchResults.orders.length > 0 && (
                <section>
                  <h3 className="admin-search-group-title">Orders</h3>
                  {searchResults.orders.map((order) => (
                    <Link
                      key={order.id}
                      href={`/admin/orders/${order.id}`}
                      className="admin-popover-item"
                      onClick={() => setSearchOpen(false)}
                    >
                      <span>
                        <strong>#{order.orderNumber}</strong> · {order.customerName}
                      </span>
                      <span className="admin-tabular">
                        {formatAdminMoney(order.totalMinor, order.currency)}
                      </span>
                    </Link>
                  ))}
                </section>
              )}

              {searchResults.products.length > 0 && (
                <section>
                  <h3 className="admin-search-group-title">Products</h3>
                  {searchResults.products.map((product) => (
                    <Link
                      key={product.id}
                      href={`/admin/products?q=${encodeURIComponent(product.name)}`}
                      className="admin-popover-item"
                      onClick={() => setSearchOpen(false)}
                    >
                      <span>{product.name}</span>
                      <span className="admin-pill admin-pill-neutral">{product.status}</span>
                    </Link>
                  ))}
                </section>
              )}

              {searchResults.categories.length > 0 && (
                <section>
                  <h3 className="admin-search-group-title">Categories</h3>
                  {searchResults.categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/admin/categories?q=${encodeURIComponent(cat.name)}`}
                      className="admin-popover-item"
                      onClick={() => setSearchOpen(false)}
                    >
                      <span>{cat.name}</span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
