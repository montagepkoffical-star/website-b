"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, supabasePublicConfig } from "@/lib/supabase/server";

export type LoginActionState = {
  error?: string;
};

export async function loginAdminAction(
  _prev: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  if (!supabasePublicConfig()) {
    return { error: "Supabase configuration is missing." };
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "/admin");
  const nextPath = rawNext.startsWith("/admin") && !rawNext.startsWith("/admin/login") ? rawNext : "/admin";

  if (!email || !password) {
    return { error: "Enter both email and password." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { error: "Invalid email or password." };
  }

  const { data: staffRow } = await supabase
    .from("admin_users")
    .select("user_id, is_active")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (!staffRow || !staffRow.is_active) {
    await supabase.auth.signOut();
    return { error: "This account does not have MontagePK admin access." };
  }

  revalidatePath("/admin", "layout");
  redirect(nextPath);
}
