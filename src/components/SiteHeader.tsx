"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  ArrowRight,
} from "lucide-react";
import { BrinzaaLogo } from "./BrinzaaLogo";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";

interface SiteHeaderProps {
  announcementText: string;
  announcementEnabled: boolean;
}

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({
  announcementText,
  announcementEnabled,
}: SiteHeaderProps) {
  const { itemCount, openCart, isHydrated } = useCart();
  const { count: wishlistCount, isHydrated: wishReady } = useWishlist();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const pathname = usePathname();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Slim Announcement Bar */}
      {announcementEnabled && announcementText.trim().length > 0 && (
        <div className="bg-[#102B50] px-3 py-2 text-center text-[11px] font-medium leading-snug tracking-wide text-white/95 sm:px-4 sm:text-xs">
          <div className="mx-auto max-w-7xl">{announcementText}</div>
        </div>
      )}

      {/* Main Navigation Bar */}
      <div className="border-b border-slate-200/70 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Mobile menu toggle + Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl p-2 text-[#102B50] transition hover:bg-[#F4F9FC] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" aria-label="BRINZAA Home">
              <BrinzaaLogo variant="light" />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav
            className="hidden items-center gap-8 md:flex"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[13px] font-semibold tracking-[0.02em] transition ${
                    active
                      ? "text-[#167BC0]"
                      : "text-[#172B49] hover:text-[#167BC0]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/track-order"
              className={`text-[13px] font-semibold tracking-[0.02em] transition ${
                pathname.startsWith("/track-order")
                  ? "text-[#167BC0]"
                  : "text-[#64748B] hover:text-[#167BC0]"
              }`}
            >
              Track Order
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="rounded-full p-2.5 text-[#172B49] transition hover:bg-[#F4F9FC] hover:text-[#167BC0]"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              href="/wishlist"
              aria-label="Saved products wishlist"
              className="relative hidden rounded-full p-2.5 text-[#172B49] transition hover:bg-[#F4F9FC] hover:text-[#167BC0] sm:inline-flex"
            >
              <Heart className="h-5 w-5" />
              {wishReady && wishlistCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#167BC0] px-1 text-[9px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/account"
              aria-label="Customer account"
              className="rounded-full p-2.5 text-[#172B49] transition hover:bg-[#F4F9FC] hover:text-[#167BC0]"
            >
              <User className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label="Open shopping cart"
              className="relative flex items-center gap-1.5 rounded-full bg-[#F4F9FC] px-3.5 py-2 text-[#102B50] transition hover:bg-[#102B50] hover:text-white"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="text-xs font-bold tabular-nums">
                {isHydrated ? itemCount : 0}
              </span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-slate-100 bg-[#F4F9FC] px-4 py-3 sm:px-6">
            <form
              onSubmit={handleSearch}
              className="mx-auto flex max-w-2xl items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search BRINZAA washing powder, pack size, or SKU..."
                  autoFocus
                  className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-[#172B49] outline-none transition focus:border-[#167BC0] focus:ring-2 focus:ring-[#28A9E8]/20"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#102B50] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#167BC0]"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="rounded-full p-2 text-slate-500 hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <div
            className="fixed inset-0 bg-[#102B50]/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
              <BrinzaaLogo variant="light" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="rounded-full p-2 text-slate-500 hover:bg-[#F4F9FC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSearch} className="border-b border-slate-100 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full rounded-full border border-slate-200 bg-[#F4F9FC] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#167BC0]"
                />
              </div>
            </form>

            <nav className="flex-1 space-y-1 p-4">
              {[
                ...NAV_LINKS,
                { href: "/wishlist", label: "Saved / Wishlist" },
                { href: "/track-order", label: "Track Order" },
                { href: "/account", label: "My Account" },
                { href: "/cart", label: "Shopping Cart" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-xl px-4 py-3 text-base font-semibold text-[#172B49] transition hover:bg-[#F4F9FC] hover:text-[#167BC0]"
                >
                  {link.label}
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </nav>

            <div className="border-t border-slate-100 p-4">
              <Link
                href="/shop"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center rounded-full bg-[#102B50] px-5 py-3 text-sm font-bold text-white"
              >
                Shop BRINZAA
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
