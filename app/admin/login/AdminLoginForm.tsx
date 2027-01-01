/* eslint-disable @next/next/no-html-link-for-pages -- A full navigation isolates admin from storefront Clarity. */
"use client";

import Image from "next/image";
import { useActionState } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { loginAdminAction, type LoginActionState } from "./actions";

const initialState: LoginActionState = {};

export default function AdminLoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, isPending] = useActionState(loginAdminAction, initialState);

  return (
    <div className="admin-auth-page">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <div className="admin-auth-logo-box">
            <Image src="/brand/montagepk-icon.webp" alt="" width={28} height={28} priority />
          </div>
          <div>
            <strong>MontagePK</strong>
            <span>Store Admin</span>
          </div>
        </div>

        <div>
          <h1>Sign in to Admin</h1>
          <p className="admin-auth-copy">
            Use your authorized staff credentials to view orders and catalog performance.
          </p>
        </div>

        {state.error && (
          <div className="admin-alert admin-alert-danger" role="alert">
            <CircleAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{state.error}</span>
          </div>
        )}

        <form action={formAction} className="admin-auth-form">
          <input type="hidden" name="next" value={nextPath} />
          <div className="admin-field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="admin@montagepk.com"
            />
          </div>
          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="admin-btn-primary" disabled={isPending}>
            {isPending ? (
              <>
                <LoaderCircle size={16} aria-hidden="true" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <a href="/" className="admin-link-more" style={{ alignSelf: "flex-start" }}>
          ← Return to MontagePK store
        </a>
      </div>
    </div>
  );
}
