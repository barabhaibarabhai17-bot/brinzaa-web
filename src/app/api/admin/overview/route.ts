import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getCustomersSummary,
  getOrders,
  getProducts,
  getReviews,
} from "@/lib/db";

export async function GET() {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [orders, products, reviews, customers] = await Promise.all([
      getOrders(),
      getProducts({ includeInactive: true }),
      getReviews(),
      getCustomersSummary(),
    ]);

    const nonCancelledOrders = orders.filter(
      (o) => o.order_status !== "cancelled"
    );
    const totalSalesPkr = nonCancelledOrders.reduce(
      (sum, o) => sum + o.total_pkr,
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
        sum + p.variants.reduce((vs, v) => vs + v.stock_quantity, 0),
      0
    );

    return NextResponse.json({
      stats: {
        total_orders: orders.length,
        total_sales_pkr: totalSalesPkr,
        pending_orders: pendingOrders,
        delivered_orders: deliveredOrders,
        product_count: products.length,
        total_stock_units: totalStockUnits,
        pending_reviews: pendingReviews,
      },
      customers,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Unable to load admin overview." },
      { status: 500 }
    );
  }
}
