import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms and conditions governing purchases from the official BRINZAA online store.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
      <h1 className="text-3xl font-extrabold text-[#102B50] sm:text-4xl">
        Terms &amp; Conditions
      </h1>
      <p className="mt-2 text-xs text-[#64748B]">
        Last updated: January 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#64748B]">
        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            1. Orders &amp; Availability
          </h2>
          <p className="mt-2">
            All orders placed on the official BRINZAA store are subject to stock
            availability and confirmation. Prices are listed in Pakistani Rupees
            (PKR) and may be updated without prior notice.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            2. Delivery &amp; Cash on Delivery
          </h2>
          <p className="mt-2">
            Orders placed via Cash on Delivery enter pending confirmation status
            until verified by our team. Delivery charges and free-shipping
            thresholds are clearly shown at checkout before order submission.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            3. Damaged Packs &amp; Support
          </h2>
          <p className="mt-2">
            If your order arrives damaged or incomplete, contact our customer
            support team with your order number and photos of the parcel so we
            can assist you promptly with a resolution or replacement.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            4. Reviews &amp; Content
          </h2>
          <p className="mt-2">
            Submitted customer reviews are moderated prior to publication to
            ensure authenticity and respectful communication.
          </p>
        </section>
      </div>
    </div>
  );
}
