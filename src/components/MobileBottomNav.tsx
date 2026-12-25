"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, PackageSearch, ShoppingBag, Store } from "lucide-react";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { itemCount, openCart, isHydrated: cartReady } = useCart();
  const { count: wishlistCount, isHydrated: wishReady } = useWishlist();

  // Hide inside admin portal to keep workspace clean
  if (pathname.startsWith("/admin")) return null;

  const isHome = pathname === "/";
  const isShop = pathname.startsWith("/shop") || pathname.startsWith("/products");
  const isWish = pathname.startsWith("/wishlist");
  const isTrack = pathname.startsWith("/track-order");

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="grid h-[64px] grid-cols-5 items-center">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold transition ${
            isHome ? "text-[#167BC0]" : "text-[#64748B]"
          }`}
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </Link>

        <Link
          href="/shop"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold transition ${
            isShop ? "text-[#167BC0]" : "text-[#64748B]"
          }`}
        >
          <Store className="h-5 w-5" />
          <span>Shop</span>
        </Link>

        <Link
          href="/wishlist"
          className={`relative flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold transition ${
            isWish ? "text-[#167BC0]" : "text-[#64748B]"
          }`}
        >
          <Heart className="h-5 w-5" />
          {wishReady && wishlistCount > 0 && (
            <span className="absolute right-[22%] top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#167BC0] px-1 text-[9px] font-extrabold text-white">
              {wishlistCount}
            </span>
          )}
          <span>Saved</span>
        </Link>

        <Link
          href="/track-order"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold transition ${
            isTrack ? "text-[#167BC0]" : "text-[#64748B]"
          }`}
        >
          <PackageSearch className="h-5 w-5" />
          <span>Track</span>
        </Link>

        <button
          type="button"
          onClick={openCart}
          className="relative flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold text-[#102B50]"
          aria-label="Open shopping cart"
        >
          <ShoppingBag className="h-5 w-5" />
          {cartReady && itemCount > 0 && (
            <span className="absolute right-[22%] top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#102B50] px-1 text-[9px] font-extrabold text-white">
              {itemCount}
            </span>
          )}
          <span>Cart</span>
        </button>
      </div>
    </nav>
  );
}
