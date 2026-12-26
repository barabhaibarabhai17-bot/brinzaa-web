import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  listAllReviews,
  listCustomersSummary,
  listOrders,
  listProducts,
} from "@/lib/firestoreRepository";

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const [orders, products, reviews, customers] = await Promise.all([
      listOrders(auth.user),
      listProducts({ includeInactive: true }),
      listAllReviews(auth.user),
      listCustomersSummary(auth.user),
    ]);

    const nonCancelledOrders = orders.filter(
      (o) => o.order_status !== "cancelled"
    );
    const totalSalesPkr = nonCancelledOrders.reduce(
      (sum, o) => sum + Number(o.total_pkr || 0),
      0
    );
    const pendingOrders = orders.filter(
      (o) => o.order_status === "pending"
    ).length;
    const deliveredOrders = orders.filter(
      (o) => o.order_status === "delivered"
    ).length;
    const pendingReviews = reviews.filter((r) => r.status === "pending").length;
    const totalStockUnits = products.reduce(
      (sum, p) =>
        sum +
        (p.variants || []).reduce(
          (vs, v) => vs + Number(v.stock_quantity || 0),
          0
        ),
      0
    );

    const formattedCustomers = customers.map((c) => ({
      name: c.customer_name,
      phone: c.customer_phone,
      email: c.customer_email,
      city: c.city,
      order_count: c.order_count,
      total_spent_pkr: c.total_spent_pkr,
      last_order_at: c.last_order_at,
    }));

    return NextResponse.json(
      {
        stats: {
          total_orders: orders.length,
          total_sales_pkr: totalSalesPkr,
          pending_orders: pendingOrders,
          delivered_orders: deliveredOrders,
          product_count: products.length,
          total_stock_units: totalStockUnits,
          pending_reviews: pendingReviews,
        },
        customers: formattedCustomers,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to load admin overview.",
      "GET /api/admin/overview"
    );
  }
}
