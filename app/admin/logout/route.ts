import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, supabasePublicConfig } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (supabasePublicConfig()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/admin", "layout");
  return NextResponse.redirect(new URL("/admin/login", request.url), { status: 302 });
}
