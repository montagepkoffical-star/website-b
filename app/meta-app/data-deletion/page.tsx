import type { Metadata } from "next";
import Link from "next/link";
import "../../policies.css";

export const metadata: Metadata = {
  title: "Meta App Data Deletion Instructions | MONTAGEPK",
  description:
    "How to revoke Meta App permissions and request deletion of any data stored by the Montage PK Meta Ads AI Agent application.",
  alternates: { canonical: "/meta-app/data-deletion" },
};

export default function MetaAppDataDeletionPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <nav className="policy-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Meta App</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Data Deletion</span>
        </nav>
        <h1>Meta App Data Deletion Instructions</h1>
        <p className="policy-meta">Effective Date: December 30, 2026</p>
      </header>

      <div className="policy-intro">
        <p>
          In accordance with Meta Platform Terms, you may revoke the{" "}
          <strong>Montage PK Meta Ads Agent</strong> app&apos;s access to your Meta data and
          request permanent deletion of any stored tokens, cached campaign metrics, or operational
          logs at any time.
        </p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Remove App Access in Your Meta Account</h2>
          <ul>
            <li>Log in to your Facebook or Meta Business account.</li>
            <li>
              Go to <strong>Settings &amp; Privacy &rarr; Settings &rarr; Business Integrations</strong>{" "}
              (or <strong>Meta Business Settings &rarr; Apps</strong>).
            </li>
            <li>Select the Montage PK Meta Ads app.</li>
            <li>
              Click <strong>Remove</strong> to immediately revoke the App&apos;s permissions and
              access tokens.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. Request Complete Data Deletion from Montage PK</h2>
          <p>
            To delete any remaining access tokens, ad account references, performance snapshots, or
            agent activity logs stored by our systems:
          </p>
          <ul>
            <li>
              Email{" "}
              <a href="mailto:montagepkofficial@gmail.com?subject=Meta%20App%20Data%20Deletion%20Request">
                montagepkofficial@gmail.com
              </a>{" "}
              with the subject line <strong>&ldquo;Meta App Data Deletion Request&rdquo;</strong>.
            </li>
            <li>Include your Meta User ID, Business Manager ID, or Ad Account ID.</li>
            <li>
              We will verify your request and permanently delete associated records within 7
              business days (and no later than 30 days), then send a confirmation reply.
            </li>
          </ul>
        </section>
      </div>

      <div className="policy-actions">
        <Link href="/meta-app/privacy-policy" className="policy-link-btn">
          Meta App Privacy Policy
        </Link>
        <Link href="/meta-app/terms" className="policy-link-btn">
          Meta App Terms of Service
        </Link>
      </div>
    </main>
  );
}
