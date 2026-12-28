"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from "lucide-react";
import type { Product, Review } from "@/types";
import { formatDate, formatPkr } from "@/lib/format";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";

interface ProductDetailClientProps {
  product: Product;
  reviews: Review[];
}

export function ProductDetailClient({
  product,
  reviews,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const { hasItem, toggleItem } = useWishlist();
  const isSaved = hasItem(product.id);
  const [sharedCopied, setSharedCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const activeVariants = product.variants.filter((v) => v.is_active);
  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: "fallback",
            product_id: product.id,
            url: "/images/brinzaa-packshot.jpg",
            alt_text: product.name,
            sort_order: 1,
          },
        ];

  const primaryImageUrl = images[0].url;
  const [selectedImage, setSelectedImage] = useState(primaryImageUrl);
  React.useEffect(() => {
    setSelectedImage((prev) =>
      images.some((img) => img.url === prev) ? prev : primaryImageUrl
    );
  }, [primaryImageUrl, product.images]);
  const [selectedVariantId, setSelectedVariantId] = useState(
    activeVariants[0]?.id || ""
  );
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Review submission state
  const [authorName, setAuthorName] = useState("");
  const [city, setCity] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) || activeVariants[0];
  const inStock = (selectedVariant?.stock_quantity ?? 0) > 0;
  const maxQty = selectedVariant?.stock_quantity || 1;
  const hasRealReviews = reviews.length > 0;
  const avgRating = hasRealReviews
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  const handleAddToCart = (openDrawer = true) => {
    if (!selectedVariant || !inStock) return;
    addItem(
      {
        productId: product.id,
        variantId: selectedVariant.id,
        slug: product.slug,
        productName: product.name,
        variantLabel: selectedVariant.label,
        sku: selectedVariant.sku,
        pricePkr: selectedVariant.price_pkr,
        compareAtPricePkr: selectedVariant.compare_at_price_pkr,
        imageUrl: images[0].url,
        quantity,
        maxStock: selectedVariant.stock_quantity,
      },
      openDrawer
    );
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1600);
  };

  const handleBuyNow = () => {
    if (!selectedVariant || !inStock) return;
    handleAddToCart(false);
    router.push("/checkout");
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewNotice(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          author_name: authorName,
          city,
          rating,
          title,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewNotice({
          type: "error",
          text: data.error || "Could not submit review.",
        });
      } else {
        setReviewNotice({
          type: "success",
          text: data.message,
        });
        setAuthorName("");
        setCity("");
        setTitle("");
        setComment("");
        setRating(5);
      }
    } catch {
      setReviewNotice({ type: "error", text: "Network error." });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div>
      {/* Main Product Grid */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-square overflow-hidden rounded-[2rem] border border-slate-100 bg-[#F4F9FC] shadow-sm">
            <img
              src={selectedImage}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition ${
                    selectedImage === img.url
                      ? "border-[#167BC0]"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.alt_text || product.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
            {product.category_name || "Washing Powder"}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
            {product.name}
          </h1>

          {/* Rating ONLY when genuine approved reviews exist */}
          {hasRealReviews && avgRating !== null && (
            <div className="mt-3 flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= Math.round(avgRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm font-semibold text-[#102B50]">
                {avgRating.toFixed(1)}
              </span>
              <span className="text-sm text-[#64748B]">
                ({reviews.length} verified{" "}
                {reviews.length === 1 ? "review" : "reviews"})
              </span>
            </div>
          )}

          {/* Price */}
          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#102B50]">
              {selectedVariant ? formatPkr(selectedVariant.price_pkr) : "—"}
            </span>
            {selectedVariant?.compare_at_price_pkr &&
              selectedVariant.compare_at_price_pkr >
                selectedVariant.price_pkr && (
                <span className="text-lg text-[#64748B] line-through">
                  {formatPkr(selectedVariant.compare_at_price_pkr)}
                </span>
              )}
          </div>

          {/* Stock & SKU */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
            <span
              className={`rounded-full px-3 py-1 font-bold ${
                inStock
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {inStock
                ? `In Stock (${selectedVariant?.stock_quantity} available)`
                : "Out of Stock"}
            </span>
            {selectedVariant && (
              <span className="text-[#64748B]">SKU: {selectedVariant.sku}</span>
            )}
          </div>

          <p className="mt-5 text-base leading-relaxed text-[#64748B]">
            {product.description}
          </p>

          {/* Pack size selector */}
          {activeVariants.length > 0 && (
            <div className="mt-7">
              <p className="text-xs font-bold uppercase tracking-wider text-[#172B49]">
                Pack Size
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {activeVariants.map((variant) => {
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
                        active
                          ? "border-[#102B50] bg-[#102B50] text-white shadow-sm"
                          : "border-slate-200 bg-[#F4F9FC] text-[#172B49] hover:border-[#167BC0]"
                      }`}
                    >
                      {variant.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex h-12 items-center justify-between rounded-full border border-slate-200 bg-[#F4F9FC] px-2 sm:w-36">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#102B50] hover:bg-white"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-[#102B50]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                aria-label="Increase quantity"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#102B50] hover:bg-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => handleAddToCart(true)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#167BC0] px-6 text-sm font-bold text-white transition hover:bg-[#102B50] disabled:bg-slate-200 disabled:text-slate-500"
            >
              {addedFeedback ? (
                <>
                  <Check className="h-4 w-4" />
                  Added to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={handleBuyNow}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#102B50] px-7 text-sm font-bold text-white transition hover:bg-[#167BC0] disabled:bg-slate-200 disabled:text-slate-500"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
          </div>

          {/* Save & Share Actions */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => toggleItem(product.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition ${
                isSaved
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 bg-white text-[#172B49] hover:border-rose-300 hover:text-rose-600"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isSaved ? "fill-rose-500" : ""}`} />
              {isSaved ? "Saved in Wishlist" : "Save to Wishlist"}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#172B49] transition hover:border-[#167BC0] hover:text-[#167BC0]"
            >
              {sharedCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Link Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share Product
                </>
              )}
            </button>
          </div>

          {/* Verified Features */}
          {product.verified_features.length > 0 && (
            <div className="mt-8 rounded-2xl border border-slate-100 bg-[#F4F9FC] p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#102B50]">
                Product Highlights
              </h2>
              <ul className="mt-3 space-y-2">
                {product.verified_features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-[#172B49]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#167BC0]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Delivery & Order Confidence Strip */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-xs font-bold text-[#102B50]">
                  Cash on Delivery Across Pakistan
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Pay when your parcel arrives. Track anytime with your order number.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-xs font-bold text-[#102B50]">
                  Direct Factory Packaging
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Freshly packed and sealed directly by BRINZAA before dispatch.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Reviews Section */}
      <div className="mt-20 border-t border-slate-100 pt-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-extrabold text-[#102B50]">
              Customer Reviews
            </h2>
            {reviews.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 p-8 text-sm text-[#64748B]">
                There are no published reviews for this product yet. Share your
                experience using the form to help future shoppers.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-2xl border border-slate-100 bg-[#F4F9FC]/50 p-5"
                  >
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-4 w-4 ${
                            s <= rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                    {rev.title && (
                      <h3 className="mt-2 text-base font-bold text-[#102B50]">
                        {rev.title}
                      </h3>
                    )}
                    <p className="mt-1.5 text-sm text-[#64748B]">
                      {rev.comment}
                    </p>
                    <p className="mt-3 text-xs text-[#64748B]">
                      <span className="font-bold text-[#102B50]">
                        {rev.author_name}
                      </span>
                      {rev.city ? ` • ${rev.city}` : ""} •{" "}
                      {formatDate(rev.created_at)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6"
            >
              <h3 className="text-lg font-bold text-[#102B50]">
                Write a Review
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Submitted reviews are approved by an administrator before
                publishing.
              </p>

              <div className="mt-4 space-y-3.5">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star}`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <input
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name *"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (optional)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Headline (optional)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your honest feedback *"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
              </div>

              {reviewNotice && (
                <p
                  className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                    reviewNotice.type === "success"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  {reviewNotice.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingReview}
                className="mt-4 w-full rounded-full bg-[#102B50] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
              >
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
