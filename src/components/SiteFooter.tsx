import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { BrinzaaLogo } from "./BrinzaaLogo";
import type { SiteSettings } from "@/types";

interface SiteFooterProps {
  settings: SiteSettings;
}

export function SiteFooter({ settings }: SiteFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#102B50] text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <BrinzaaLogo variant="dark" />
            <p className="max-w-xs text-sm leading-relaxed text-slate-300/90">
              Powerful Cleaning. Freshness You Can Feel. A Pakistani home-care
              brand dedicated to dependable everyday laundry washing powder from
              our own manufacturing operation.
            </p>
            {(settings.instagram_url || settings.facebook_url) && (
              <div className="flex items-center gap-3 pt-2">
                {settings.instagram_url && (
                  <a
                    href={settings.instagram_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#28A9E8] hover:text-[#28A9E8]"
                  >
                    Instagram
                  </a>
                )}
                {settings.facebook_url && (
                  <a
                    href={settings.facebook_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#28A9E8] hover:text-[#28A9E8]"
                  >
                    Facebook
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#28A9E8]">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="transition hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-white">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="transition hover:text-white"
                >
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          {/* Shopping */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#28A9E8]">
              Shopping
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/shop" className="transition hover:text-white">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/cart" className="transition hover:text-white">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link
                  href="/track-order"
                  className="transition hover:text-white"
                >
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link href="/account" className="transition hover:text-white">
                  Customer Account
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#28A9E8]">
              Customer Support
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#28A9E8]" />
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="transition hover:text-white"
                >
                  {settings.contact_email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#28A9E8]" />
                <a
                  href={`tel:${settings.contact_phone.replace(/\s+/g, "")}`}
                  className="transition hover:text-white"
                >
                  {settings.contact_phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#28A9E8]" />
                <span>{settings.contact_address}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {year} BRINZAA. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms &amp; Conditions
            </Link>
            <Link href="/admin" className="transition hover:text-white">
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
