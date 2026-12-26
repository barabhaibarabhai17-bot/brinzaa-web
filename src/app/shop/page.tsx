import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { loadStorefrontCatalogSSR } from "@/lib/storefrontData";
import { ShopCatalogClient } from "@/components/ShopCatalogClient";
import { StorefrontDataNotice } from "@/components/StorefrontDataNotice";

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
  const { products, categories, errorMessage } =
    await loadStorefrontCatalogSSR();

  return (
    <div className="bg-white">
      {/* Clean Shop Header */}
      <div className="border-b border-slate-200/80 bg-[#F4F9FC]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]"
          >
            <Link href="/" className="transition-colors hover:text-[#102B50]">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-[#102B50]">Shop</span>
          </nav>

          <div className="mt-4 max-w-2xl">
            <h1 className="text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
              Shop Our Products
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#64748B] sm:text-base">
              Explore available BRINZAA washing powder pack sizes. Our catalog is
              structured to expand smoothly into future home-care categories as
              new products launch.
            </p>
          </div>
        </div>
      </div>

      {/* Catalog Section */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {errorMessage ? (
          <StorefrontDataNotice
            title="Catalog temporarily unavailable"
            message={errorMessage}
          />
        ) : (
          <ShopCatalogClient
            initialProducts={products}
            categories={categories}
            initialQuery={sp.q || ""}
          />
        )}
      </div>
    </div>
  );
}
