import type { Metadata } from "next";
import Link from "next/link";
import "../policies.css";

export const metadata: Metadata = {
  title: "Return & Refund Policy | MONTAGEPK",
  description:
    "Wrong or damaged item? Report it within 48 hours of delivery for a full refund. Read Montage PK's return and refund terms.",
  alternates: { canonical: "/return-refund-policy" },
};

export default function ReturnRefundPolicyPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <nav className="policy-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Return &amp; Refund Policy</span>
        </nav>
        <h1>Return &amp; Refund Policy</h1>
      </header>

      <div className="policy-intro">
        <p>
          If you receive a wrong or damaged item, tell us within 48 hours of delivery. Once we
          verify the issue, we will refund the full amount paid for the affected item. This guarantee
          applies even if you bought it on sale or with a discount. The terms for other returns are below.
        </p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Standard Return Eligibility</h2>
          <ul>
            <li>Products can be returned within 7 days of receiving your order.</li>
            <li>Items must be unused, unworn, unwashed, and in their original condition.</li>
            <li>
              Products must be returned with their original tags, labels, packaging, and accessories
              (if applicable).
            </li>
            <li>
              Standard returns do not cover items showing signs of use, alteration, or washing. The
              wrong or damaged item guarantee in section 4 is separate from these conditions.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. Sale and Promotional Items</h2>
          <ul>
            <li>
              Sale, discounted, and promotional items are not eligible for a standard return or
              exchange because of a change of mind.
            </li>
            <li>
              If a sale or promotional item arrives wrong or damaged, the 48-hour full-refund
              guarantee in section 4 still applies.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>3. Refund Policy</h2>
          <ul>
            <li>Standard returns apply to eligible products purchased at their regular price.</li>
            <li>
              Once a standard return is received and inspected, we will notify you whether the
              refund has been approved or rejected.
            </li>
            <li>Approved refunds will be processed through the agreed refund method.</li>
            <li>
              Original shipping and delivery charges are not refunded for a standard return. For a
              verified wrong or damaged item reported within 48 hours, we refund the full amount
              paid for that item, including any delivery charge paid for it.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>4. Wrong or Damaged Items: 48-Hour Money-Back Guarantee</h2>
          <p>
            If you receive a wrong, damaged, or defective item, email us within 48 hours of delivery at{" "}
            <a href="mailto:montagepkofficial@gmail.com">
              <strong>montagepkofficial@gmail.com</strong>
            </a>.
          </p>
          <p>Include your order number, a brief description, and clear photos of the item and the issue.</p>
          <p>
            Once we verify that the wrong or damaged item was delivered, we will refund the full
            amount paid for the affected item, including any delivery charge paid for it. This applies
            to regular-price, sale, discounted, and promotional orders.
          </p>
          <p>
            We will guide you through any return needed. If we ask you to return the wrong or damaged
            item, we will cover its return shipping cost.
          </p>
        </section>

        <section className="policy-section">
          <h2>5. How to Request a Return</h2>
          <p>To initiate a return or refund request, please contact us at:</p>
          <p>
            <strong>Email:</strong>{" "}
            <a href="mailto:montagepkofficial@gmail.com">montagepkofficial@gmail.com</a>
          </p>
          <p>Please provide:</p>
          <ul>
            <li>Your order number.</li>
            <li>Reason for the return.</li>
            <li>Clear pictures of the product, if applicable.</li>
          </ul>
          <p>Our customer support team will review your request and guide you through the process.</p>
        </section>

        <section className="policy-section">
          <h2>6. Return Shipping</h2>
          <ul>
            <li>
              Customers are responsible for return shipping on standard returns. If we ask you to
              return a verified wrong or damaged item reported within 48 hours, we cover that cost.
            </li>
            <li>
              We recommend using a trackable courier service, as Montage PK will not be responsible
              for returned parcels lost during transit.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>7. Contact Us</h2>
          <p>
            For any questions or concerns regarding our Return &amp; Refund Policy, please contact
            us:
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

      <p className="policy-note">
        Montage PK reserves the right to refuse return or refund requests that do not meet the
        conditions outlined in this policy, subject to applicable consumer protection laws.
      </p>

      <div className="policy-actions">
        <Link href="/privacy-policy" className="policy-link-btn">
          Privacy Policy
        </Link>
        <Link href="/products" className="policy-link-btn policy-link-btn-primary">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}
