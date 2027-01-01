/* eslint-disable @next/next/no-html-link-for-pages -- A full navigation isolates admin from storefront Clarity. */
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { requireAdminForPage } from "@/lib/admin/auth";
import { getAttentionCounts, getStoreCurrencyAndThreshold } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminShell from "../_components/AdminShell";
import AdminDashboardLoading from "./loading";
import "../admin.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin | MONTAGEPK",
  robots: { index: false, follow: false },
};

async function AuthenticatedAdminShell({ children }: { children: ReactNode }) {
  const auth = await requireAdminForPage("/admin");

  if (!auth.ok) {
    return (
      <div className="admin-root">
        <div className="admin-auth-page">
          <div className="admin-auth-card">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <ShieldAlert size={22} style={{ color: "var(--admin-status-danger-fg)" }} aria-hidden="true" />
              <h1 style={{ margin: 0, fontSize: 20 }}>
                {auth.reason === "unconfigured" ? "Admin Unavailable" : "Access Denied (403)"}
              </h1>
            </div>
            <p className="admin-auth-copy">
              {auth.reason === "unconfigured"
                ? "Supabase environment variables are not configured."
                : `Your account${auth.email ? ` (${auth.email})` : ""} does not have active MontagePK admin permissions.`}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {auth.reason === "forbidden" && (
                <form action="/admin/logout" method="post">
                  <button type="submit" className="admin-btn-primary">
                    Sign out
                  </button>
                </form>
              )}
              <a href="/" className="admin-btn-secondary">
                Return to store
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  let attention = { newOrders: 0, toDispatch: 0, lowStockProducts: 0 };
  try {
    const supabase = await createSupabaseServerClient();
    const { lowStockThreshold } = await getStoreCurrencyAndThreshold(supabase);
    attention = await getAttentionCounts(supabase, lowStockThreshold);
  } catch {
    // Shell still renders if badge counts temporarily fail
  }

  return (
    <AdminShell admin={auth.admin} attention={attention}>
      <Suspense fallback={<AdminDashboardLoading />}>{children}</Suspense>
    </AdminShell>
  );
}

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="admin-root">
          <div className="admin-auth-page">
            <div className="admin-card" style={{ width: 320 }} aria-busy="true">
              <div className="admin-skeleton" style={{ height: 22, width: "60%", marginBottom: 12 }} />
              <div className="admin-skeleton" style={{ height: 14, width: "90%" }} />
            </div>
          </div>
        </div>
      }
    >
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
