"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Eye, Heart, ShoppingBag, Star, X, Check } from "lucide-react";
import type { Product } from "@/types";
import { formatPkr } from "@/lib/format";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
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
      <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-[0_8px_30px_rgba(16,43,80,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#28A9E8]/30 hover:shadow-[0_16px_40px_rgba(22,123,192,0.1)]">
        {/* Image Frame */}
        <div className="relative aspect-square overflow-hidden bg-[#F4F9FC]">
          <Link href={`/products/${product.slug}`} className="block h-full w-full">
            <img
              src={primaryImage}
              alt={product.images[0]?.alt_text || product.name}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </Link>

          {/* Availability Pill */}
          <span
            className={`absolute left-4 top-4 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide ${
              inStock
                ? "bg-white/95 text-[#102B50] shadow-sm"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {inStock ? "In Stock" : "Out of Stock"}
          </span>

          {/* Wishlist + Quick View Buttons */}
          <div className="absolute right-3.5 top-3.5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleItem(product.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition ${
                isSaved
                  ? "bg-rose-500 text-white"
                  : "bg-white/95 text-[#102B50] hover:bg-rose-50 hover:text-rose-600"
              }`}
              aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
            >
              <Heart className={`h-4 w-4 ${isSaved ? "fill-white" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#102B50] opacity-100 shadow-sm transition hover:bg-[#102B50] hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
              aria-label={`Quick view ${product.name}`}
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#167BC0]">
              {product.category_name || "Washing Powder"}
            </p>
            {hasRealReviews && (
              <div className="flex items-center gap-1 text-xs font-semibold text-[#102B50]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{product.average_rating?.toFixed(1)}</span>
                <span className="text-[#64748B]">
                  ({product.approved_review_count})
                </span>
              </div>
            )}
          </div>

          <Link href={`/products/${product.slug}`} className="mt-1.5">
            <h3 className="text-lg font-bold text-[#102B50] transition group-hover:text-[#167BC0]">
              {product.name}
            </h3>
          </Link>

          <p className="mt-1.5 line-clamp-2 text-sm text-[#64748B]">
            {product.short_description}
          </p>

          {/* Pack size selector pills */}
          {activeVariants.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {activeVariants.map((variant) => {
                const active = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-[#102B50] bg-[#102B50] text-white"
                        : "border-slate-200 bg-[#F4F9FC] text-[#172B49] hover:border-[#167BC0]"
                    }`}
                  >
                    {variant.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Price & CTA */}
          <div className="mt-auto pt-5">
            <div className="mb-3.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#102B50]">
                {selectedVariant ? formatPkr(selectedVariant.price_pkr) : "—"}
              </span>
              {selectedVariant?.compare_at_price_pkr &&
                selectedVariant.compare_at_price_pkr >
                  selectedVariant.price_pkr && (
                  <span className="text-sm text-[#64748B] line-through">
                    {formatPkr(selectedVariant.compare_at_price_pkr)}
                  </span>
                )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleAddToCart}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#167BC0] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#102B50] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added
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
                className="flex items-center justify-center rounded-full border border-slate-200 px-4 py-3 text-sm font-semibold text-[#172B49] transition hover:border-[#102B50] hover:text-[#102B50]"
              >
                Details
              </Link>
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
            className="fixed inset-0 bg-[#102B50]/50 backdrop-blur-sm"
            onClick={() => setQuickViewOpen(false)}
          />
          <div className="relative z-10 grid w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">
            <button
              type="button"
              onClick={() => setQuickViewOpen(false)}
              aria-label="Close quick view"
              className="absolute right-4 top-4 z-10 rounded-full bg-white/90 p-2 text-slate-600 shadow hover:bg-[#F4F9FC]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="bg-[#F4F9FC]">
              <img
                src={primaryImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#167BC0]">
                {product.category_name || "Washing Powder"}
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-[#102B50]">
                {product.name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                {product.short_description}
              </p>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#172B49]">
                  Select Pack Size
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeVariants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        variant.id === selectedVariant?.id
                          ? "border-[#102B50] bg-[#102B50] text-white"
                          : "border-slate-200 bg-[#F4F9FC] text-[#172B49]"
                      }`}
                    >
                      {variant.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-auto pt-6">
                <p className="mb-3 text-2xl font-extrabold text-[#102B50]">
                  {selectedVariant ? formatPkr(selectedVariant.price_pkr) : "—"}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!inStock}
                    onClick={() => {
                      handleAddToCart();
                      setQuickViewOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#102B50] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0] disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {inStock ? "Add to Cart" : "Out of Stock"}
                  </button>
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => setQuickViewOpen(false)}
                    className="flex w-full items-center justify-center rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#172B49] hover:border-[#167BC0]"
                  >
                    View Full Details
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
