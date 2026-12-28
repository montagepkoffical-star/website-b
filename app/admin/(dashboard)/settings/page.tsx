import { ADMIN_TIMEZONE } from "@/lib/admin/metrics";
import { requireAdminForPage } from "@/lib/admin/auth";
import { getStoreCurrencyAndThreshold } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import SettingsForm from "./SettingsForm";

export default async function AdminSettingsPage() {
  const auth = await requireAdminForPage("/admin/settings");
  if (!auth.ok) return null;

  const supabase = await createSupabaseServerClient();
  const { currency, lowStockThreshold, whatsappNumber, whatsappUrl, storefrontName } =
    await getStoreCurrencyAndThreshold(supabase);

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Settings</h1>
          <p className="admin-page-subtitle">Storefront configuration and admin alert thresholds.</p>
        </div>
      </div>

      <div className="admin-detail-grid">
        <section className="admin-card">
          <div className="admin-card-head">
            <h2 className="admin-card-title">Inventory alerts</h2>
          </div>
          <SettingsForm initialThreshold={lowStockThreshold} />
        </section>

        <section className="admin-card">
          <div className="admin-card-head">
            <h2 className="admin-card-title">Storefront configuration</h2>
          </div>
          <dl className="admin-kv">
            <div>
              <dt>Storefront</dt>
              <dd>{storefrontName}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{currency}</dd>
            </div>
            <div>
              <dt>Reporting timezone</dt>
              <dd>{ADMIN_TIMEZONE}</dd>
            </div>
            <div>
              <dt>WhatsApp number</dt>
              <dd className="admin-tabular">{whatsappNumber ?? "Not configured"}</dd>
            </div>
            <div>
              <dt>WhatsApp link</dt>
              <dd style={{ wordBreak: "break-all" }}>{whatsappUrl ?? "Not configured"}</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
