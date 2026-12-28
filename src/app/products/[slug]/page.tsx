import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getPublicSiteUrl } from "@/lib/firebaseServerConfig";
import { loadProductBySlugSSR } from "@/lib/storefrontData";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { ProductCard } from "@/components/ProductCard";
import { StorefrontDataNotice } from "@/components/StorefrontDataNotice";

export const dynamic = "force-dynamic";

const SITE_URL = getPublicSiteUrl();

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product, errorCode } = await loadProductBySlugSSR(slug);
  if (errorCode) {
    return { title: "Product Temporarily Unavailable" };
  }
  if (!product) {
    return { title: "Product Not Found" };
  }
  return {
    title: product.name,
    description: product.short_description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} | BRINZAA`,
      description: product.short_description,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, reviews, related, errorCode, errorMessage } =
    await loadProductBySlugSSR(slug);

  if (errorCode && errorMessage) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <StorefrontDataNotice
          title="Product temporarily unavailable"
          message={errorMessage}
        />
        <div className="mt-6">
          <Link
            href="/shop"
            className="inline-flex rounded-full border border-slate-200 px-6 py-2.5 text-sm font-semibold text-[#102B50] transition hover:border-[#167BC0]"
          >
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    notFound();
  }

  const firstVariant = product.variants[0];

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((i) =>
      i.url.startsWith("http") ? i.url : `${SITE_URL}${i.url}`
    ),
    sku: firstVariant?.sku || product.slug,
    brand: { "@type": "Brand", name: "BRINZAA" },
    offers: firstVariant
      ? {
          "@type": "Offer",
          priceCurrency: "PKR",
          price: firstVariant.price_pkr,
          availability:
            firstVariant.stock_quantity > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          url: `${SITE_URL}/products/${product.slug}`,
        }
      : undefined,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Shop",
        item: `${SITE_URL}/shop`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${SITE_URL}/products/${product.slug}`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="mb-8 flex items-center gap-1.5 text-xs font-medium text-[#64748B]"
      >
        <Link href="/" className="hover:text-[#167BC0]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/shop" className="hover:text-[#167BC0]">
          Shop
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-[#102B50]">{product.name}</span>
      </nav>

      <ProductDetailClient product={product} reviews={reviews} />

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 border-t border-slate-100 pt-14">
          <h2 className="text-2xl font-extrabold text-[#102B50]">
            Related Products
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
