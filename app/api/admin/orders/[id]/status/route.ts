import { revalidatePath } from "next/cache";
import { after, NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { processTrackingEvents } from "@/app/api/orders/event-dispatch/worker";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowedStatuses = new Set(["pending", "confirmed", "fulfilled", "cancelled"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidPattern.test(id)) {
    return NextResponse.json({ message: "Invalid order ID." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    status?: unknown;
    expectedStatus?: unknown;
  } | null;

  const nextStatus = typeof body?.status === "string" ? body.status : "";
  const expectedStatus = typeof body?.expectedStatus === "string" ? body.expectedStatus : "";
  if (!allowedStatuses.has(nextStatus) || (expectedStatus && !allowedStatuses.has(expectedStatus))) {
    return NextResponse.json({ message: "Invalid order status." }, { status: 400 });
  }

  const { data: current, error: fetchError } = await auth.supabase
    .from("orders")
    .select("id, status, status_updated_at")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ message: "Could not look up order." }, { status: 503 });
  }
  if (!current) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }
  if (current.status === nextStatus) {
    return NextResponse.json({ status: current.status, statusUpdatedAt: current.status_updated_at });
  }
  if (expectedStatus && current.status !== expectedStatus) {
    return NextResponse.json(
      { message: "Order status changed elsewhere. Refresh and try again.", status: current.status },
      { status: 409 },
    );
  }

  const { data: updated, error: updateError } = await auth.supabase
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", id)
    .eq("status", current.status)
    .select("status, status_updated_at")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ message: "Order status update failed." }, { status: 503 });
  }
  if (!updated) {
    return NextResponse.json({ message: "Order status changed elsewhere." }, { status: 409 });
  }

  if (updated.status === "confirmed" && process.env.SUPABASE_SECRET_KEY) {
    after(() => processTrackingEvents().catch(() => undefined));
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/analytics");
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/orders/${id}`);

  return NextResponse.json({
    status: updated.status,
    statusUpdatedAt: updated.status_updated_at,
  });
}
