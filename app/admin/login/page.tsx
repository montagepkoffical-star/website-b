import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAdminAuthState } from "@/lib/admin/auth";
import AdminLoginForm from "./AdminLoginForm";
import "../admin.css";

export const metadata: Metadata = {
  title: "Admin Sign In | MONTAGEPK",
};

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const nextPath = sp.next && sp.next.startsWith("/admin") ? sp.next : "/admin";
  const auth = await getAdminAuthState();

  if (auth.status === "authorized") {
    redirect(nextPath);
  }

  return <AdminLoginForm nextPath={nextPath} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <div className="admin-root">
      <Suspense fallback={<div className="admin-auth-page" aria-busy="true" />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
