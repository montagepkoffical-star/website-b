import { requireAdminForPage } from "@/lib/admin/auth";
import MetaEventHealth from "./MetaEventHealth";

export default async function MetaEventHealthPage() {
  const auth = await requireAdminForPage("/admin/analytics/meta-events");
  if (!auth.ok) return null;
  return <MetaEventHealth />;
}
