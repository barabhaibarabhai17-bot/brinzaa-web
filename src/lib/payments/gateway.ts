import crypto from "crypto";
import type { Order } from "@/types";

export interface PaymentGatewayStatus {
  configured: boolean;
  provider: string | null;
  message: string;
}

export function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const provider = process.env.PAYMENT_GATEWAY_PROVIDER?.trim() || null;
  const merchantId = process.env.PAYMENT_GATEWAY_MERCHANT_ID?.trim() || null;
  const apiKey = process.env.PAYMENT_GATEWAY_API_KEY?.trim() || null;
  const secret = process.env.PAYMENT_GATEWAY_SECRET?.trim() || null;

  if (!provider || !merchantId || !apiKey || !secret) {
    return {
      configured: false,
      provider: provider || null,
      message:
        "Online payment gateway credentials are not yet configured. Complete merchant onboarding with a supported Pakistani gateway (e.g., Safepay, PayFast, JazzCash, or EasyPaisa) and set the environment variables to enable live online payments.",
    };
  }

  return {
    configured: true,
    provider,
    message: `Connected to ${provider}.`,
  };
}

export interface InitiatePaymentResult {
  success: boolean;
  configured: boolean;
  redirectUrl?: string;
  reference?: string;
  error?: string;
}

/**
 * Initiates a live payment session with the configured Pakistani gateway.
 * Intentionally NEVER simulates a successful payment when credentials are missing.
 */
export async function initiateOnlinePayment(
  order: Order
): Promise<InitiatePaymentResult> {
  const status = getPaymentGatewayStatus();
  if (!status.configured) {
    return {
      success: false,
      configured: false,
      error: status.message,
    };
  }

  // Provider adapter seam: wire exact provider REST endpoint after merchant onboarding.
  // We keep order.payment_status strictly 'pending' until server-side webhook confirms payment.
  const reference = `PAY-${order.order_number}-${Date.now()}`;
  return {
    success: false,
    configured: true,
    reference,
    error: `Provider "${status.provider}" credentials detected. Complete the live redirect URL mapping in src/lib/payments/gateway.ts using your merchant sandbox/production docs.`,
  };
}

/**
 * Verifies HMAC-SHA256 webhook signature from the payment gateway.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signatureHeader.trim());
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
