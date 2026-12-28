import type { Metadata } from "next";
import Link from "next/link";
import "../policies.css";

export const metadata: Metadata = {
  title: "Privacy Policy | MONTAGEPK",
  description:
    "How Montage PK collects, uses, stores, and protects your personal information when you visit https://montagepk.com or place an order.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <nav className="policy-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Privacy Policy</span>
        </nav>
        <h1>Privacy Policy</h1>
        <p className="policy-meta">Effective Date: December 28, 2026</p>
      </header>

      <div className="policy-intro">
        <p>
          At Montage PK, accessible at{" "}
          <a href="https://montagepk.com" target="_blank" rel="noopener noreferrer">
            https://montagepk.com
          </a>
          , we value your privacy and are committed to protecting your personal information. This
          Privacy Policy explains how we collect, use, store, and protect your information when you
          visit our website or make a purchase.
        </p>
        <p>By using our website, you agree to the practices described in this Privacy Policy.</p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Information We Collect</h2>
          <p>
            When you visit our website, place an order, or contact us, we may collect the following
            information:
          </p>
          <ul>
            <li>
              <strong>Personal Information:</strong> Your name, email address, phone number, and
              delivery address.
            </li>
            <li>
              <strong>Order Information:</strong> Products purchased, order history, and transaction
              details.
            </li>
            <li>
              <strong>Payment Information:</strong> Payment-related details required to process your
              orders. We do not intentionally store complete payment card details.
            </li>
            <li>
              <strong>Technical Information:</strong> Your IP address, browser type, device
              information, and website usage data.
            </li>
            <li>
              <strong>Communication Information:</strong> Any information you provide when
              contacting our customer support team.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. How We Use Your Information</h2>
          <p>We collect and use your information for the following purposes:</p>
          <ul>
            <li>To process and deliver your orders.</li>
            <li>To communicate order confirmations, shipping updates, and delivery information.</li>
            <li>To provide customer support and respond to your inquiries.</li>
            <li>To process eligible returns, refunds, and exchanges.</li>
            <li>To improve our website, products, and shopping experience.</li>
            <li>To prevent fraudulent transactions and protect our customers.</li>
            <li>
              To send promotional offers and updates, where permitted and where you have provided
              consent.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>3. Sharing of Your Information</h2>
          <p>
            Montage PK respects your privacy and does not sell or rent your personal information to
            third parties.
          </p>
          <p>
            However, we may share necessary information with trusted third-party service providers
            to operate our business, including:
          </p>
          <ul>
            <li>
              <strong>Courier and Delivery Services:</strong> To deliver your orders.
            </li>
            <li>
              <strong>Payment Service Providers:</strong> To securely process payments.
            </li>
            <li>
              <strong>Website and Technology Providers:</strong> To maintain and improve our
              website.
            </li>
            <li>
              <strong>Legal Authorities:</strong> When disclosure is required by applicable law or
              legal obligations.
            </li>
          </ul>
          <p>These parties are expected to handle your information responsibly.</p>
        </section>

        <section className="policy-section">
          <h2>4. Cookies and Tracking Technologies</h2>
          <p>
            Our website may use cookies and similar technologies to improve your browsing
            experience.
          </p>
          <p>Cookies may help us:</p>
          <ul>
            <li>Remember your shopping cart and preferences.</li>
            <li>Understand how visitors use our website.</li>
            <li>Improve website functionality and performance.</li>
            <li>Provide a smoother shopping experience.</li>
          </ul>
          <p>
            You can disable cookies through your browser settings. However, some website features
            may not function properly if cookies are disabled.
          </p>
        </section>

        <section className="policy-section">
          <h2>5. Protection of Your Information</h2>
          <p>
            We take reasonable security measures to protect your personal information against
            unauthorized access, misuse, alteration, or disclosure.
          </p>
          <p>
            Although we strive to protect your information, no online platform or electronic
            transmission can be guaranteed to be completely secure.
          </p>
        </section>

        <section className="policy-section">
          <h2>6. Your Privacy Rights</h2>
          <p>You may have the right to:</p>
          <ul>
            <li>Request access to the personal information we hold about you.</li>
            <li>Request corrections to inaccurate personal information.</li>
            <li>
              Request deletion of your personal information, subject to applicable legal and
              business record-keeping requirements.
            </li>
            <li>Opt out of promotional emails or marketing communications.</li>
          </ul>
          <p>
            To exercise these rights, please contact us using the email address provided below.
          </p>
        </section>

        <section className="policy-section">
          <h2>7. Third-Party Links</h2>
          <p>
            Our website may contain links to third-party websites or services. Montage PK is not
            responsible for the privacy practices, content, or security of external websites.
          </p>
          <p>
            We encourage you to review the privacy policies of any third-party websites you visit.
          </p>
        </section>

        <section className="policy-section">
          <h2>8. Children&apos;s Privacy</h2>
          <p>
            Our website is not intended to knowingly collect personal information from children
            without appropriate consent. If we become aware that personal information has been
            collected improperly, we will take reasonable steps to address the matter.
          </p>
        </section>

        <section className="policy-section">
          <h2>9. Changes to This Privacy Policy</h2>
          <p>
            Montage PK reserves the right to update or modify this Privacy Policy at any time.
          </p>
          <p>
            Any changes will be posted on this page, along with an updated effective date. We
            encourage customers to review this page periodically to stay informed about how their
            information is protected.
          </p>
        </section>

        <section className="policy-section">
          <h2>10. Contact Us</h2>
          <p>
            If you have any questions, concerns, or requests regarding this Privacy Policy or how
            your personal information is handled, please contact us:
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
          <p>We appreciate your trust in Montage PK and thank you for shopping with us.</p>
        </section>
      </div>

      <div className="policy-actions">
        <Link href="/return-refund-policy" className="policy-link-btn">
          Return &amp; Refund Policy
        </Link>
        <Link href="/products" className="policy-link-btn policy-link-btn-primary">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
