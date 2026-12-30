import type { Metadata } from "next";
import Link from "next/link";
import "../../policies.css";

export const metadata: Metadata = {
  title: "Meta App Terms of Service | MONTAGEPK",
  description:
    "Terms of Service governing the Montage PK Meta Ads AI Agent application used to connect Meta Ad Accounts and create or manage advertising campaigns.",
  alternates: { canonical: "/meta-app/terms" },
};

export default function MetaAppTermsPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <nav className="policy-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Meta App</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Terms of Service</span>
        </nav>
        <h1>Meta App Terms of Service</h1>
        <p className="policy-meta">Effective Date: December 30, 2026 &middot; Last Updated: December 30, 2026</p>
      </header>

      <div className="policy-intro">
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) govern access to and use of the{" "}
          <strong>Montage PK Meta Ads Agent</strong> application (&ldquo;the App&rdquo;), operated
          by Montage PK (
          <a href="https://montagepk.com" target="_blank" rel="noopener noreferrer">
            https://montagepk.com
          </a>
          ). The App connects authorized Meta Business and Ad Accounts to our AI advertising
          management agent to create, configure, monitor, and manage Meta ad campaigns.
        </p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Eligibility &amp; Authorized Access</h2>
          <ul>
            <li>
              Access to the App is restricted to authorized Montage PK personnel and approved
              business administrators acting on behalf of Montage PK.
            </li>
            <li>
              You represent that you have full authority to connect any Meta Business Manager,
              Ad Account, Facebook Page, Instagram account, or Pixel linked to the App.
            </li>
            <li>
              Unauthorized access, credential sharing, or use of the App for third-party accounts
              without explicit authorization is strictly prohibited.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. Ad Creation, Budgets &amp; Operator Responsibility</h2>
          <p>
            The App enables an AI agent to assist with creating, updating, pausing, and analyzing
            Meta campaigns, ad sets, ads, audiences, and budgets through the Meta Marketing API.
          </p>
          <ul>
            <li>
              All ad spend, billing, and payment obligations remain governed by the connected Meta
              Ad Account&apos;s billing settings and your agreement with Meta Platforms, Inc.
            </li>
            <li>
              Authorized operators remain responsible for reviewing campaign budgets, schedules,
              targeting, and creative assets generated or modified through the Agent.
            </li>
            <li>
              All ads created or managed through the App must comply with Meta&apos;s Advertising
              Standards and applicable local laws.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>3. Compliance with Meta Platform Terms</h2>
          <p>
            Use of the App is subject to Meta&apos;s{" "}
            <a
              href="https://developers.facebook.com/terms/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Meta Platform Terms
            </a>{" "}
            and Developer Policies. You must not use the App to circumvent Meta API rate limits,
            security controls, ad review processes, or data-use restrictions.
          </p>
        </section>

        <section className="policy-section">
          <h2>4. Privacy &amp; Data Deletion</h2>
          <p>
            Our collection, processing, retention, and deletion of Meta Platform Data are governed
            by the <Link href="/meta-app/privacy-policy">Meta App Privacy Policy</Link> and our{" "}
            <Link href="/meta-app/data-deletion">Meta App Data Deletion Instructions</Link>.
          </p>
        </section>

        <section className="policy-section">
          <h2>5. Service Availability &amp; Disclaimers</h2>
          <p>
            The App is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis for
            internal advertising operations. Montage PK does not guarantee uninterrupted Meta API
            availability, ad approval, specific campaign performance, or return on ad spend. Meta
            Platforms, Inc. independently controls API uptime, ad delivery, and policy enforcement.
          </p>
        </section>

        <section className="policy-section">
          <h2>6. Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by applicable law, Montage PK shall not be liable for
            any indirect, incidental, consequential, or special damages arising from Meta API
            outages, automated campaign modifications, or ad account restrictions.
          </p>
        </section>

        <section className="policy-section">
          <h2>7. Termination &amp; Revocation of Access</h2>
          <p>
            Montage PK may suspend or terminate access to the App at any time. You may revoke the
            App&apos;s access to your Meta account at any time through Facebook Business Integrations
            settings or Meta Business Settings, or by requesting deletion via{" "}
            <a href="mailto:montagepkofficial@gmail.com">montagepkofficial@gmail.com</a>.
          </p>
        </section>

        <section className="policy-section">
          <h2>8. Changes &amp; Contact Information</h2>
          <p>
            We may update these Terms from time to time by posting a revised version on this page.
            For questions regarding these Terms, contact:
          </p>
          <p>
            <strong>Montage PK</strong>
            <br />
            Website:{" "}
            <a href="https://montagepk.com" target="_blank" rel="noopener noreferrer">
              https://montagepk.com
            </a>
            <br />
            Email:{" "}
            <a href="mailto:montagepkofficial@gmail.com">montagepkofficial@gmail.com</a>
          </p>
        </section>
      </div>

      <div className="policy-actions">
        <Link href="/meta-app/privacy-policy" className="policy-link-btn">
          Meta App Privacy Policy
        </Link>
        <Link href="/meta-app/data-deletion" className="policy-link-btn">
          Data Deletion Instructions
        </Link>
        <Link href="/privacy-policy" className="policy-link-btn policy-link-btn-primary">
          Storefront Privacy Policy
        </Link>
      </div>
    </main>
  );
}
