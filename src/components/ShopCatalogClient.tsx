"use client";

import React, { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { Category, Product } from "@/types";
import { ProductCard } from "./ProductCard";

interface ShopCatalogClientProps {
  initialProducts: Product[];
  categories: Category[];
  initialQuery?: string;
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
      list.sort(
        (a, b) =>
          (a.variants[0]?.price_pkr ?? 0) - (b.variants[0]?.price_pkr ?? 0)
      );
    } else if (sortBy === "price-desc") {
      list.sort(
        (a, b) =>
          (b.variants[0]?.price_pkr ?? 0) - (a.variants[0]?.price_pkr ?? 0)
      );
    }

    return list;
  }, [initialProducts, query, selectedCategory, sortBy]);

  return (
    <div>
      {/* Controls Bar */}
      <div className="mb-8 flex flex-col gap-4 rounded-3xl border border-slate-100 bg-[#F4F9FC] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, pack sizes, or SKU..."
            className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-[#167BC0]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                selectedCategory === "all"
                  ? "bg-[#102B50] text-white"
                  : "bg-white text-[#172B49] hover:text-[#167BC0]"
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition ${
                  selectedCategory === cat.slug
                    ? "bg-[#102B50] text-white"
                    : "bg-white text-[#172B49] hover:text-[#167BC0]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#167BC0]" />
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "featured" | "price-asc" | "price-desc"
                )
              }
              aria-label="Sort products"
              className="bg-transparent text-xs font-semibold text-[#172B49] outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 px-6 py-16 text-center">
          <h3 className="text-lg font-bold text-[#102B50]">
            No matching products found
          </h3>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Try clearing your search or selecting another category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
