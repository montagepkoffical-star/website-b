import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { resolveDateRange } from "@/lib/admin/metrics";
import { getOverviewDashboardData } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import OverviewDashboardClient from "../_components/OverviewDashboardClient";

export const metadata: Metadata = {
  title: "Overview | MONTAGEPK Admin",
};

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  const auth = await requireAdminForPage("/admin");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const range = resolveDateRange({
    preset: sp.preset,
    from: sp.from,
    to: sp.to,
  });

  if (!range.valid) {
    return (
      <div className="admin-card">
        <h1 className="admin-page-title">Overview</h1>
        <div className="admin-alert admin-alert-warning" role="alert" style={{ marginTop: 14 }}>
          <span>{range.error}</span>
        </div>
        <Link href="/admin" className="admin-btn-secondary" style={{ marginTop: 14 }}>
          Reset to Last 30 days
        </Link>
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const data = await getOverviewDashboardData(supabase, range);

  return <OverviewDashboardClient initialData={data} />;
}
