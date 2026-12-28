import type { Metadata } from "next";
import Link from "next/link";
import "../policies.css";

export const metadata: Metadata = {
  title: "Return & Refund Policy | MONTAGEPK",
  description:
    "Review Montage PK's 7-day return eligibility, non-refundable sale items, damaged product reporting within 48 hours, and refund process.",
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
          At Montage PK, customer satisfaction is our priority. We want you to be happy with your
          purchase. If you are not completely satisfied with your order, please review our return
          and refund policy below.
        </p>
      </div>

      <div className="policy-sections">
        <section className="policy-section">
          <h2>1. Return Eligibility</h2>
          <ul>
            <li>Products can be returned within 7 days of receiving your order.</li>
            <li>Items must be unused, unworn, unwashed, and in their original condition.</li>
            <li>
              Products must be returned with their original tags, labels, packaging, and accessories
              (if applicable).
            </li>
            <li>
              Products showing signs of use, damage, alteration, or washing will not be accepted for
              return.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>2. Non-Refundable Sale Items</h2>
          <ul>
            <li>
              All products purchased on sale, discount, or promotional offers are strictly
              non-refundable.
            </li>
            <li>
              Sale items are not eligible for refunds or exchanges, except where required by
              applicable law.
            </li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>3. Refund Policy</h2>
          <ul>
            <li>Refunds are applicable only to eligible products purchased at their regular price.</li>
            <li>
              Once the returned product is received and inspected, we will notify you whether your
              refund has been approved or rejected.
            </li>
            <li>Approved refunds will be processed through the agreed refund method.</li>
            <li>Original shipping and delivery charges are non-refundable.</li>
          </ul>
        </section>

        <section className="policy-section">
          <h2>4. Damaged or Defective Products</h2>
          <p>
            If you receive a damaged or defective product, please email us at{" "}
            <a href="mailto:montagepkofficial@gmail.com">
              <strong>montagepkofficial@gmail.com</strong>
            </a>{" "}
            with clear pictures of the product showing the damage.
          </p>
          <p>Please include your order number and a brief description of the issue.</p>
          <p>
            Our team will review your complaint. If the product is verified as damaged or defective
            and your claim is eligible, we will issue a refund.
          </p>
          <p>
            Please report any damaged or defective products within 48 hours of receiving your order.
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
              Customers are responsible for return shipping charges unless the return is due to a
              verified mistake on our part, such as receiving an incorrect or defective product.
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
