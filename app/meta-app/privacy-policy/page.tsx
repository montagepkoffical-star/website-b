import type { Metadata } from "next";
import Link from "next/link";
import "../../policies.css";

export const metadata: Metadata = {
  title: "Meta App Privacy Policy | MONTAGEPK",
  description:
    "Privacy Policy for the Montage PK Meta Ads AI Agent application connecting authorized Meta Ad Accounts to create, manage, and analyze advertising campaigns.",
  alternates: { canonical: "/meta-app/privacy-policy" },
};

export default function MetaAppPrivacyPolicyPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <nav className="policy-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Meta App</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Privacy Policy</span>
        </nav>
        <h1>Meta App Privacy Policy</h1>
        <p className="policy-meta">Effective Date: December 30, 2026 &middot; Last Updated: December 30, 2026</p>
      </header>

      <div className="policy-intro">
        <p>
          This Privacy Policy describes how <strong>Montage PK</strong> (accessible at{" "}
          <a href="https://montagepk.com" target="_blank" rel="noopener noreferrer">
            https://montagepk.com
          </a>
          ) collects, accesses, uses, stores, and protects data through our Meta Platform
          application (&ldquo;the App&rdquo;), which connects our authorized Meta Business and Meta
          Ad Accounts to our AI advertising management agent (&ldquo;the Agent&rdquo;) to create,
          manage, and analyze ad campaigns.
        </p>
        <p>
          By authorizing or using the App, you acknowledge and agree to the data practices described
          in this Privacy Policy and our{" "}
          <Link href="/meta-app/terms">Meta App Terms of Service</Link>.
        </p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Scope &amp; Purpose of the App</h2>
          <p>
            The App is operated by Montage PK to connect authorized Meta Business Manager assets and
            Meta Ad Accounts with our internal AI ad-management agent via the Meta Marketing API
            and related Meta Graph APIs. It allows authorized operators to:
          </p>
          <ul>
            <li>Inspect ad account structure, campaign settings, budgets, and ad performance.</li>
            <li>Draft, create, update, pause, or resume campaigns, ad sets, ads, and creatives.</li>
            <li>Monitor delivery metrics, spend pacing, and conversion reporting.</li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. Information &amp; Meta Platform Data We Access</h2>
          <p>
            Depending on the permissions granted during Meta authorization (such as{" "}
            <code>ads_read</code>, <code>ads_management</code>, <code>business_management</code>,
            and related page or dataset permissions), the App may access and process:
          </p>
          <ul>
            <li>
              <strong>Ad Account &amp; Business Data:</strong> Business Manager IDs, Ad Account IDs,
              account names, currency, time zone, account status, and spend cap settings.
            </li>
            <li>
              <strong>Campaign &amp; Creative Data:</strong> Campaign, ad set, and ad configurations,
              objectives, budgets, bid strategies, schedules, audience/targeting parameters, ad
              copy, headlines, destination URLs, and uploaded creative media.
            </li>
            <li>
              <strong>Performance &amp; Insights Data:</strong> Aggregated campaign metrics including
              impressions, reach, clicks, CTR, CPC, CPM, spend, conversions, and ROAS.
            </li>
            <li>
              <strong>Connected Business Assets:</strong> Facebook Page IDs, Instagram account IDs,
              and Meta Pixel / Dataset IDs required to publish and track ads.
            </li>
            <li>
              <strong>Authentication &amp; Audit Data:</strong> OAuth access tokens, token
              expiration metadata, authorized user identifiers, and operational logs of actions
              performed by the Agent.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>3. How We Use Accessed Data</h2>
          <p>We use Meta Platform Data strictly for authorized advertising operations, including:</p>
          <ul>
            <li>Authenticating and maintaining secure API connections to authorized ad accounts.</li>
            <li>
              Enabling the Agent to create, edit, organize, and manage Meta ad campaigns on behalf
              of Montage PK&apos;s authorized administrators.
            </li>
            <li>
              Summarizing campaign performance, identifying optimization opportunities, and flagging
              delivery or budget anomalies.
            </li>
            <li>
              Maintaining audit trails, troubleshooting API errors, and preventing unauthorized
              changes or policy violations.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>4. Data Sharing &amp; Third-Party Processing</h2>
          <p>
            Montage PK does <strong>not</strong> sell, rent, license, or trade Meta Platform Data or
            personal information to third parties, data brokers, or unrelated advertisers.
          </p>
          <p>Data may be processed only by:</p>
          <ul>
            <li>
              <strong>Authorized Montage PK Personnel:</strong> Administrators managing Montage
              PK&apos;s advertising accounts and storefront operations.
            </li>
            <li>
              <strong>Infrastructure &amp; AI Processing Providers:</strong> Trusted cloud hosting,
              database, and AI inference providers used to run the Agent under strict API
              confidentiality and security commitments. Meta Platform Data is not used to train
              public or third-party foundation AI models.
            </li>
            <li>
              <strong>Legal Compliance:</strong> Competent authorities when disclosure is required
              by applicable law, regulation, or legal process.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>5. Data Storage, Security &amp; Retention</h2>
          <p>
            We apply administrative, technical, and organizational safeguards to protect Meta
            Platform Data and access credentials against unauthorized access, alteration, or
            disclosure:
          </p>
          <ul>
            <li>All API communications with Meta and our servers use HTTPS/TLS encryption in transit.</li>
            <li>Access tokens and credentials are restricted to authorized server environments.</li>
            <li>
              Ad performance snapshots and agent activity logs are retained only as long as
              needed for active campaign management, auditing, and troubleshooting, and are deleted
              or rotated when no longer required.
            </li>
          </ul>
        </section>

        <section className="policy-section" id="data-deletion">
          <h2>6. User Data Deletion &amp; Revoking App Access</h2>
          <p>
            You may revoke the App&apos;s permissions or request deletion of any data stored by the
            App at any time using either method below:
          </p>
          <ul>
            <li>
              <strong>Revoke via Meta / Facebook:</strong> Open your Facebook account&apos;s{" "}
              <em>Settings &amp; Privacy &rarr; Settings &rarr; Business Integrations</em> (or Meta
              Business Settings &rarr; Apps), locate the Montage PK app, and select{" "}
              <strong>Remove</strong> to revoke all API access tokens immediately.
            </li>
            <li>
              <strong>Request Data Deletion by Email:</strong> Send an email to{" "}
              <a href="mailto:montagepkofficial@gmail.com?subject=Meta%20App%20Data%20Deletion%20Request">
                montagepkofficial@gmail.com
              </a>{" "}
              with the subject line <strong>&ldquo;Meta App Data Deletion Request&rdquo;</strong>{" "}
              and include your Meta User ID, Business ID, or Ad Account ID. We will verify the
              request and delete all associated tokens, cached insights, and operational logs within
              7 business days (and no later than 30 days).
            </li>
          </ul>
          <p>
            You can also view our dedicated{" "}
            <Link href="/meta-app/data-deletion">Meta App Data Deletion Instructions</Link> page.
          </p>
        </section>

        <section className="policy-section">
          <h2>7. Children&apos;s Privacy</h2>
          <p>
            The App is an advertising management integration intended solely for business
            administrators aged 18 and older. We do not knowingly collect personal data from
            children under 18 through the App.
          </p>
        </section>

        <section className="policy-section">
          <h2>8. Changes to This Policy</h2>
          <p>
            We may update this Meta App Privacy Policy from time to time to reflect changes in our
            agent workflows, Meta Platform requirements, or applicable laws. Updates will be posted
            on this page with a revised Effective Date.
          </p>
        </section>

        <section className="policy-section">
          <h2>9. Contact Us</h2>
          <p>
            If you have questions about this Privacy Policy, Meta Platform Data handling, or data
            deletion requests, please contact:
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
        <Link href="/meta-app/terms" className="policy-link-btn">
          Meta App Terms of Service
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
