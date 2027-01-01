import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { resolveDateRange } from "@/lib/admin/metrics";
import { getAnalyticsDashboardData } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AnalyticsClient from "./AnalyticsClient";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string; channel?: string }>;
}) {
  const auth = await requireAdminForPage("/admin/analytics");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const range = resolveDateRange({ preset: sp.preset, from: sp.from, to: sp.to });
  const channel: "all" | "online" | "whatsapp" =
    sp.channel === "online" || sp.channel === "whatsapp" ? sp.channel : "all";

  if (!range.valid) {
    return (
      <div className="admin-card">
        <h1 className="admin-page-title">Analytics &amp; Attribution</h1>
        <div className="admin-alert admin-alert-warning" role="alert" style={{ marginTop: 14 }}>
          <span>{range.error}</span>
        </div>
        <Link href="/admin/analytics" className="admin-btn-secondary" style={{ marginTop: 14 }}>
          Reset to Last 30 days
        </Link>
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const data = await getAnalyticsDashboardData(supabase, range, channel);

  return <AnalyticsClient initialData={data} />;
}
