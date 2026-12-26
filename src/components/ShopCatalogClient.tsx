"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Eye,
  Heart,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import type { Category, Product } from "@/types";
import { formatPkr } from "@/lib/format";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";

interface ShopCatalogClientProps {
  initialProducts: Product[];
  categories: Category[];
  initialQuery?: string;
}

function getLowestActivePrice(product: Product): number {
  const active = product.variants.filter((v) => v.is_active);
  if (active.length === 0) return 0;
  return Math.min(...active.map((v) => v.price_pkr));
}

function ShopProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const { hasItem, toggleItem } = useWishlist();
  const isSaved = hasItem(product.id);
  const activeVariants = product.variants.filter((v) => v.is_active);
  const [selectedVariantId, setSelectedVariantId] = useState(
    activeVariants[0]?.id || ""
  );
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) || activeVariants[0];
  const primaryImage =
    product.images[0]?.url || "/images/brinzaa-packshot.jpg";
  const inStock = (selectedVariant?.stock_quantity ?? 0) > 0;
  const hasRealReviews =
    (product.approved_review_count ?? 0) > 0 && product.average_rating !== null;
  const hasCompareAt = Boolean(
    selectedVariant?.compare_at_price_pkr &&
      selectedVariant.compare_at_price_pkr > selectedVariant.price_pkr
  );

  const handleAddToCart = () => {
    if (!selectedVariant || !inStock) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      productName: product.name,
      variantLabel: selectedVariant.label,
      sku: selectedVariant.sku,
      pricePkr: selectedVariant.price_pkr,
      compareAtPricePkr: selectedVariant.compare_at_price_pkr,
      imageUrl: primaryImage,
      quantity: 1,
      maxStock: selectedVariant.stock_quantity,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <>
      <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-colors duration-200 hover:border-[#167BC0]/45 hover:shadow-[0_6px_20px_rgba(16,43,80,0.06)]">
        {/* Properly Framed Studio Image */}
        <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-[#F4F9FC]/60">
          <Link
            href={`/products/${product.slug}`}
            className="flex h-full w-full items-center justify-center p-5 sm:p-6"
          >
            <img
              src={primaryImage}
              alt={product.images[0]?.alt_text || product.name}
              className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          </Link>

          {/* Subtle Out-of-Stock Indicator Only When Sold Out */}
          {!inStock && (
            <span className="absolute left-3.5 top-3.5 rounded-md border border-rose-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
              Out of Stock
            </span>
          )}

          {/* Action Controls */}
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => toggleItem(product.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                isSaved
                  ? "border-rose-500 bg-rose-500 text-white"
                  : "border-slate-200/80 bg-white text-[#102B50] hover:border-rose-200 hover:text-rose-600"
              }`}
              aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
            >
              <Heart className={`h-4 w-4 ${isSaved ? "fill-white" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-[#102B50] transition-colors hover:border-[#102B50] hover:bg-[#102B50] hover:text-white"
              aria-label={`Quick view ${product.name}`}
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Product Info */}
        <div className="flex flex-1 flex-col p-5">
          {/* Category & Verified Rating */}
          <div className="flex min-h-[18px] items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#167BC0]">
              {product.category_name || "Washing Powder"}
            </span>
            {hasRealReviews && (
              <div className="flex items-center gap-1 text-xs font-medium text-[#102B50]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="tabular-nums">
                  {product.average_rating?.toFixed(1)}
                </span>
                <span className="text-[#64748B]">
                  ({product.approved_review_count})
                </span>
              </div>
            )}
          </div>

          {/* Product Name */}
          <Link href={`/products/${product.slug}`} className="mt-2 block">
            <h3 className="text-lg font-semibold leading-snug text-[#102B50] transition-colors hover:text-[#167BC0]">
              {product.name}
            </h3>
          </Link>

          {/* Short Description */}
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#64748B]">
            {product.short_description}
          </p>

          {/* Pack Size Selector */}
          {activeVariants.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Pack Size
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeVariants.map((variant) => {
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#102B50] bg-[#102B50] text-white"
                          : "border-slate-200 bg-white text-[#172B49] hover:border-[#167BC0] hover:text-[#167BC0]"
                      }`}
                    >
                      {variant.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Aligned Footer: Price & Actions */}
          <div className="mt-auto pt-5">
            <div className="border-t border-slate-100 pt-4">
            <div className="mb-3.5 flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums tracking-tight text-[#102B50]">
                  {selectedVariant ? formatPkr(selectedVariant.price_pkr) : "—"}
                </span>
                {hasCompareAt && selectedVariant?.compare_at_price_pkr && (
                  <span className="text-sm tabular-nums text-[#64748B] line-through">
                    {formatPkr(selectedVariant.compare_at_price_pkr)}
                  </span>
                )}
              </div>
              <span
                className={`text-xs font-medium ${
                  inStock ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {inStock ? "In Stock" : "Out of Stock"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleAddToCart}
                className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 ${
                  justAdded
                    ? "bg-[#167BC0]"
                    : "bg-[#102B50] hover:bg-[#167BC0]"
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to Cart
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    {inStock ? "Add to Cart" : "Out of Stock"}
                  </>
                )}
              </button>
              <Link
                href={`/products/${product.slug}`}
                className="flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-[#172B49] transition-colors hover:border-[#102B50] hover:text-[#102B50]"
              >
                Details
              </Link>
            </div>
            </div>
          </div>
        </div>
      </article>

      {/* Quick View Modal */}
      {quickViewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view ${product.name}`}
        >
          <div
            className="fixed inset-0 bg-[#102B50]/45 backdrop-blur-[2px]"
            onClick={() => setQuickViewOpen(false)}
          />
          <div className="relative z-10 grid w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl md:grid-cols-2">
            <button
              type="button"
              onClick={() => setQuickViewOpen(false)}
              aria-label="Close quick view"
              className="absolute right-3.5 top-3.5 z-10 rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:text-[#102B50]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex aspect-square items-center justify-center bg-[#F4F9FC] p-6 md:aspect-auto">
              <img
                src={primaryImage}
                alt={product.images[0]?.alt_text || product.name}
                className="h-full max-h-80 w-full object-contain"
              />
            </div>

            <div className="flex flex-col p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#167BC0]">
                {product.category_name || "Washing Powder"}
              </p>
              <h3 className="mt-1.5 text-2xl font-semibold text-[#102B50]">
                {product.name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                {product.short_description}
              </p>

              {activeVariants.length > 0 && (
                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Select Pack Size
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeVariants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          variant.id === selectedVariant?.id
                            ? "border-[#102B50] bg-[#102B50] text-white"
                            : "border-slate-200 bg-white text-[#172B49] hover:border-[#167BC0]"
                        }`}
                      >
                        {variant.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-6">
                <div className="border-t border-slate-100 pt-5">
                <div className="mb-3.5 flex items-baseline justify-between">
                  <p className="text-2xl font-bold tabular-nums text-[#102B50]">
                    {selectedVariant ? formatPkr(selectedVariant.price_pkr) : "—"}
                  </p>
                  <span
                    className={`text-xs font-medium ${
                      inStock ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {inStock ? "In Stock" : "Out of Stock"}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!inStock}
                    onClick={() => {
                      handleAddToCart();
                      setQuickViewOpen(false);
                    }}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#102B50] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#167BC0] disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {inStock ? "Add to Cart" : "Out of Stock"}
                  </button>
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => setQuickViewOpen(false)}
                    className="flex h-11 w-full items-center justify-center rounded-lg border border-slate-200 px-5 text-sm font-medium text-[#172B49] transition-colors hover:border-[#102B50] hover:text-[#102B50]"
                  >
                    View Full Details
                  </Link>
                </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ShopCatalogClient({
  initialProducts,
  categories,
  initialQuery = "",
}: ShopCatalogClientProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc">(
    "featured"
  );

  const filtered = useMemo(() => {
    let list = [...initialProducts];

    if (selectedCategory !== "all") {
      list = list.filter((p) => p.category_slug === selectedCategory);
    }

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.short_description.toLowerCase().includes(q) ||
          p.variants.some(
            (v) =>
              v.label.toLowerCase().includes(q) ||
              v.sku.toLowerCase().includes(q)
          )
      );
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => getLowestActivePrice(a) - getLowestActivePrice(b));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => getLowestActivePrice(b) - getLowestActivePrice(a));
    }

    return list;
  }, [initialProducts, query, selectedCategory, sortBy]);

  const hasActiveFilters = query.trim().length > 0 || selectedCategory !== "all";

  return (
    <div>
      {/* Controls Toolbar */}
      <div className="mb-8 rounded-2xl border border-slate-200/80 bg-[#F4F9FC] p-3.5 sm:p-4">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Search */}
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, pack sizes, or SKU..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-[#172B49] outline-none transition-colors focus:border-[#167BC0]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#102B50]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Categories & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  selectedCategory === "all"
                    ? "border-[#102B50] bg-[#102B50] text-white"
                    : "border-slate-200 bg-white text-[#172B49] hover:border-[#167BC0] hover:text-[#167BC0]"
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    selectedCategory === cat.slug
                      ? "border-[#102B50] bg-[#102B50] text-white"
                      : "border-slate-200 bg-white text-[#172B49] hover:border-[#167BC0] hover:text-[#167BC0]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#167BC0]" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "featured" | "price-asc" | "price-desc"
                  )
                }
                aria-label="Sort products"
                className="bg-transparent pr-1 text-xs font-semibold text-[#172B49] outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Result Count Line */}
        <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs text-[#64748B]">
          <span>
            Showing{" "}
            <strong className="font-semibold tabular-nums text-[#102B50]">
              {filtered.length}
            </strong>{" "}
            {filtered.length === 1 ? "product" : "products"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="font-semibold text-[#167BC0] hover:text-[#102B50]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F4F9FC]/60 px-6 py-16 text-center">
          <h3 className="text-lg font-semibold text-[#102B50]">
            No matching products found
          </h3>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Try clearing your search or selecting another category.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-xs font-semibold text-[#102B50] transition-colors hover:border-[#102B50]"
            >
              Show All Products
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {filtered.map((product) => (
            <ShopProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
