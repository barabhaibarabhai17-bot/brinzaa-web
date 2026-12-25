import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/db";
import { getPaymentGatewayStatus } from "@/lib/payments/gateway";
import { CheckoutClient } from "@/components/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your BRINZAA order securely with Cash on Delivery.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const settings = await getSiteSettings();
  const gateway = getPaymentGatewayStatus();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
          Secure Checkout
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
          Complete Your Order
        </h1>
      </div>

      <CheckoutClient
        shippingFeePkr={settings.shipping_fee_pkr}
        freeShippingThresholdPkr={settings.free_shipping_threshold_pkr}
        onlineGatewayConfigured={gateway.configured}
        onlineGatewayMessage={gateway.message}
      />
    </div>
  );
}
