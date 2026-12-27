import type { BadgeMeta } from "@/lib/admin/metrics";

export default function StatusBadge({ meta }: { meta: BadgeMeta }) {
  return <span className={`admin-pill admin-pill-${meta.tone}`}>{meta.label}</span>;
}
