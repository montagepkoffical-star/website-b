import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as { lowStockThreshold?: unknown } | null;
  const raw = body?.lowStockThreshold;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 1000) {
    return NextResponse.json(
      { message: "Low stock threshold must be an integer between 0 and 1000." },
      { status: 400 },
    );
  }

  const { error } = await auth.supabase
    .from("admin_settings")
    .upsert({ key: "low_stock_threshold", value: raw }, { onConflict: "key" });

  if (error) {
    return NextResponse.json({ message: "Could not save setting." }, { status: 503 });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/settings");

  return NextResponse.json({ lowStockThreshold: raw });
}
