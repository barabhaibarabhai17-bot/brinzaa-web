import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "BRINZAA privacy policy explaining how customer information is collected and protected.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
      <h1 className="text-3xl font-extrabold text-[#102B50] sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-[#64748B]">
        Last updated: January 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#64748B]">
        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            1. Information We Collect
          </h2>
          <p className="mt-2">
            When you place an order, create an account, subscribe to our
            newsletter, or submit a support message, we collect only the details
            necessary to fulfill your request, such as your name, mobile number,
            optional email address, and delivery address.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            2. Payment Information
          </h2>
          <p className="mt-2">
            BRINZAA never stores raw payment card numbers or sensitive banking
            PINs on our servers. Cash on Delivery orders require payment only
            upon arrival, and online payments (when enabled) are handled
            directly through a licensed Pakistani payment gateway.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            3. How We Use Your Data
          </h2>
          <p className="mt-2">
            We use your contact and delivery information solely to process
            orders, share order status updates, respond to inquiries, and send
            newsletter updates if you explicitly opt in. We do not sell customer
            information to third parties.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-[#102B50]">
            4. Contact &amp; Data Requests
          </h2>
          <p className="mt-2">
            To request an update or removal of your personal information, reach
            out to our support team through the Contact page.
          </p>
        </section>
      </div>
    </div>
  );
}
