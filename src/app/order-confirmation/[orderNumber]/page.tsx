import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Package, ArrowRight, ShieldCheck } from "lucide-react";
import { loadOrderConfirmationSSR } from "@/lib/storefrontData";
import { StorefrontDataNotice } from "@/components/StorefrontDataNotice";
import {
  formatDate,
  formatPkr,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { orderNumber } = await params;
  const sp = await searchParams;
  const decodedOrderNumber = decodeURIComponent(orderNumber);

  const result = await loadOrderConfirmationSSR(
    decodedOrderNumber,
    typeof sp.token === "string" ? sp.token : undefined
  );

  if (result.status === "unavailable" && result.errorMessage) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <StorefrontDataNotice
          title="Order details temporarily unavailable"
          message={result.errorMessage}
        />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/track-order"
            className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0]"
          >
            Track Order
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/shop"
            className="inline-flex items-center rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-[#172B49] hover:border-[#167BC0]"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "verification_required" || !result.summary) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="rounded-[2rem] border border-slate-200/70 bg-white p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F9FC] text-[#167BC0]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#167BC0]">
            Order Protection
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-[#102B50] sm:text-3xl">
            Verify Your Order to View Details
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
            For customer privacy, order confirmation details for{" "}
            <span className="font-bold tabular-nums text-[#102B50]">
              {decodedOrderNumber}
            </span>{" "}
            require either a valid checkout confirmation link, signing in to the
            account used to place the order, or verifying with your phone number
            on our Track Order page.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/track-order"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
            >
              Track Order
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/account"
              className="inline-flex items-center justify-center rounded-full border border-slate-200 px-7 py-3.5 text-sm font-bold text-[#172B49] hover:border-[#167BC0]"
            >
              Sign In to Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const order = result.summary;
  const statusMeta =
    ORDER_STATUS_META[order.order_status] || ORDER_STATUS_META.pending;

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="rounded-[2rem] border border-slate-200/70 bg-white p-8 sm:p-10">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#167BC0]">
            Order Received
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#102B50]">
            Thank You for Your Order
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Your order number is{" "}
            <span className="font-bold tabular-nums text-[#102B50]">
              {order.order_number}
            </span>
            . Save it to track your order status anytime.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 border-y border-slate-200 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#102B50]">
            <Package className="h-3.5 w-3.5 text-[#167BC0]" />
            Status: {statusMeta.label}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl bg-[#F4F9FC] p-5 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Order Date
            </p>
            <p className="mt-1 font-semibold text-[#102B50]">
              {formatDate(order.created_at)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Payment Method
            </p>
            <p className="mt-1 font-semibold text-[#102B50]">
              {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
            </p>
            {order.payment_reference && (
              <p className="mt-0.5 text-xs tabular-nums text-[#64748B]">
                Ref / TID: {order.payment_reference}
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Delivery Destination
            </p>
            <p className="mt-1 font-semibold text-[#102B50]">
              {order.city}, {order.province}
            </p>
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-base font-bold text-[#102B50]">Items Ordered</h2>
          <ul className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-3.5 text-sm"
              >
                <div>
                  <p className="font-bold text-[#102B50]">
                    {item.product_name}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {item.variant_label} × {item.quantity}
                  </p>
                </div>
                <span className="font-bold text-[#102B50]">
                  {formatPkr(item.line_total_pkr)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span>{formatPkr(order.subtotal_pkr)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Shipping</span>
              <span>
                {order.shipping_pkr === 0
                  ? "Free"
                  : formatPkr(order.shipping_pkr)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-lg font-extrabold text-[#102B50]">
              <span>Total</span>
              <span>{formatPkr(order.total_pkr)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/track-order"
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#102B50] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
          >
            Track Order
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/shop"
            className="flex flex-1 items-center justify-center rounded-full border border-slate-200 px-6 py-3.5 text-sm font-bold text-[#172B49] hover:border-[#167BC0]"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
