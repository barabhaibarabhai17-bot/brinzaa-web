"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";
import type { Product } from "@/types";
import { useWishlist } from "@/components/WishlistContext";
import { ProductCard } from "@/components/ProductCard";

export default function WishlistPage() {
  const { productIds, isHydrated, clearWishlist } = useWishlist();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => setProducts(data.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const saved = products.filter((p) => productIds.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
            Saved Items
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
            My Wishlist
          </h1>
        </div>
        {saved.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="text-xs font-bold text-[#64748B] underline hover:text-rose-600"
          >
            Clear All
          </button>
        )}
      </div>

      {!isHydrated || loading ? (
        <div className="py-16 text-center text-sm text-[#64748B]">
          Loading saved products...
        </div>
      ) : saved.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC] px-6 py-20 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#167BC0] shadow-sm">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-[#102B50]">
            No saved products yet
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Tap the heart icon on any product to save it here for later.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
          >
            Browse Products
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
