import type { Metadata } from "next";
import { loadSiteSettingsSSR } from "@/lib/storefrontData";
import { getPaymentGatewayStatus } from "@/lib/payments/gateway";
import { CheckoutClient } from "@/components/CheckoutClient";
import { StorefrontDataNotice } from "@/components/StorefrontDataNotice";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Complete your BRINZAA order securely with Cash on Delivery, JazzCash, EasyPaisa, or Bank Transfer.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const { settings, errorMessage } = await loadSiteSettingsSSR();
  const gateway = getPaymentGatewayStatus();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#167BC0]">
          Secure Checkout
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
          Complete Your Order
        </h1>
      </div>

      {errorMessage && (
        <StorefrontDataNotice
          className="mb-6"
          title="Order processing temporarily unavailable"
          message={errorMessage}
        />
      )}

      <CheckoutClient
        initialSettings={settings}
        onlineGatewayConfigured={gateway.configured}
        onlineGatewayMessage={gateway.message}
      />
    </div>
  );
}
