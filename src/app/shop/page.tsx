import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/db";
import { ShopCatalogClient } from "@/components/ShopCatalogClient";

export const metadata: Metadata = {
  title: "Shop BRINZAA Washing Powder",
  description:
    "Browse official BRINZAA washing powder pack sizes with live PKR pricing and Cash on Delivery across Pakistan.",
  alternates: { canonical: "/shop" },
};

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const [products, categories] = await Promise.all([
    getProducts({ includeInactive: false }),
    getCategories(false),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
          BRINZAA Store
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
          Shop Our Products
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
          Explore available BRINZAA washing powder pack sizes. Our catalog is
          structured to expand smoothly into future home-care categories as new
          products launch.
        </p>
      </div>

      <ShopCatalogClient
        initialProducts={products}
        categories={categories}
        initialQuery={sp.q || ""}
      />
    </div>
  );
}
