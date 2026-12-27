import { redirect } from "next/navigation";
import { connection, NextResponse } from "next/server";
import { createSupabaseServerClient, supabasePublicConfig } from "../supabase/server";

export type AdminProfile = {
  userId: string;
  email: string;
  displayName: string;
  role: "owner" | "staff";
  initials: string;
};

export type AdminAuthResult =
  | { status: "unconfigured" }
  | { status: "unauthenticated" }
  | { status: "forbidden"; email: string }
  | { status: "authorized"; admin: AdminProfile };

function computeInitials(name: string, email: string): string {
  const clean = name.trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase() || "AD";
}

export async function getAdminAuthState(): Promise<AdminAuthResult> {
  if (!supabasePublicConfig()) {
    return { status: "unconfigured" };
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { data: staffRow, error: staffError } = await supabase
    .from("admin_users")
    .select("user_id, email, display_name, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (staffError || !staffRow || !staffRow.is_active) {
    return { status: "forbidden", email: user.email || "" };
  }

  const displayName = staffRow.display_name || user.email || "Admin";
  const email = staffRow.email || user.email || "";
  return {
    status: "authorized",
    admin: {
      userId: staffRow.user_id,
      email,
      displayName,
      role: staffRow.role === "owner" ? "owner" : "staff",
      initials: computeInitials(displayName, email),
    },
  };
}

export async function requireAdminForPage(nextPath: string): Promise<
  | { ok: true; admin: AdminProfile }
  | { ok: false; reason: "unconfigured" | "forbidden"; email?: string }
> {
  await connection();
  const state = await getAdminAuthState();
  if (state.status === "unauthenticated") {
    const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";
    redirect(`/admin/login?next=${encodeURIComponent(safeNext)}`);
  }
  if (state.status === "unconfigured") {
    return { ok: false, reason: "unconfigured" };
  }
  if (state.status === "forbidden") {
    return { ok: false, reason: "forbidden", email: state.email };
  }
  return { ok: true, admin: state.admin };
}

export async function requireAdminForApi() {
  if (!supabasePublicConfig()) {
    return {
      ok: false as const,
      response: NextResponse.json({ message: "Supabase is not configured" }, { status: 503 }),
    };
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return {
      ok: false as const,
      response: NextResponse.json({ message: "Authentication required" }, { status: 401 }),
    };
  }
  const { data: staffRow, error: staffError } = await supabase
    .from("admin_users")
    .select("user_id, email, display_name, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (staffError || !staffRow || !staffRow.is_active) {
    return {
      ok: false as const,
      response: NextResponse.json({ message: "Admin permission required" }, { status: 403 }),
    };
  }
  return {
    ok: true as const,
    supabase,
    admin: {
      userId: staffRow.user_id,
      email: staffRow.email || user.email || "",
      displayName: staffRow.display_name || user.email || "Admin",
      role: (staffRow.role === "owner" ? "owner" : "staff") as "owner" | "staff",
      initials: computeInitials(staffRow.display_name || "", staffRow.email || user.email || ""),
    },
  };
}
