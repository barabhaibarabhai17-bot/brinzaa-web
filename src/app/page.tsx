import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Factory,
  Headphones,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { loadHomePageDataSSR } from "@/lib/storefrontData";
import { ProductCard } from "@/components/ProductCard";
import { FaqAccordion } from "@/components/FaqAccordion";
import { ReviewsSection } from "@/components/ReviewsSection";
import { NewsletterSection } from "@/components/NewsletterSection";
import { StorefrontDataNotice } from "@/components/StorefrontDataNotice";

export const dynamic = "force-dynamic";

const WHY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Product Quality",
    description:
      "Consistent everyday laundry performance prepared with careful attention to quality at every batch stage.",
  },
  {
    icon: Factory,
    title: "Own Manufacturing",
    description:
      "Produced directly in BRINZAA's own manufacturing operation for direct oversight and dependable supply.",
  },
  {
    icon: PackageCheck,
    title: "Protective Packaging",
    description:
      "Packed in clean, sealed pouches designed to keep washing powder neat, dry, and easy to store at home.",
  },
  {
    icon: Headphones,
    title: "Customer Support",
    description:
      "Direct assistance from our team for order confirmation, tracking updates, and product inquiries.",
  },
];

export default async function HomePage() {
  const { settings, products, reviews, faqs, errorMessage } =
    await loadHomePageDataSSR();

  const featuredProducts = products.some((p) => p.is_featured)
    ? products.filter((p) => p.is_featured)
    : products;

  const faqJsonLd =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        }
      : null;

  return (
    <div>
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      {/* C. Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/60 bg-gradient-to-br from-[#F4F9FC] via-white to-[#EEF5FA]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-24">
          <div className="animate-fade-up lg:col-span-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#167BC0]">
              Powerful Cleaning · Freshness You Can Feel
            </p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#102B50] sm:text-5xl lg:text-6xl">
              {settings.hero_headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C6E84] sm:text-lg">
              {settings.hero_subtext}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-8 py-4 text-xs font-bold uppercase tracking-[0.14em] text-white shadow-lg shadow-[#102B50]/15 transition hover:bg-[#167BC0]"
              >
                Shop Collection
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-4 text-xs font-bold uppercase tracking-[0.14em] text-[#102B50] transition hover:border-[#102B50]"
              >
                Our Story
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200/80 pt-6 text-xs font-medium text-[#5C6E84]">
              <span>Direct Manufacturing</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>Nationwide Cash on Delivery</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>JazzCash, EasyPaisa &amp; Bank Transfer</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-[2rem] border border-slate-200/60 bg-white p-2 shadow-[0_24px_60px_rgba(14,34,61,0.08)]">
              <img
                src="/images/brinzaa-hero.jpg"
                alt="BRINZAA Washing Powder commercial packaging surrounded by clear water splash"
                className="aspect-[16/10] w-full rounded-[1.5rem] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* D. Featured Products */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#167BC0]">
                Official Catalog
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
                Signature Products
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 border-b border-[#167BC0]/40 pb-1 text-xs font-bold uppercase tracking-[0.14em] text-[#167BC0] transition hover:border-[#102B50] hover:text-[#102B50]"
            >
              View Full Catalog
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {errorMessage ? (
            <StorefrontDataNotice
              className="mt-10"
              title="Products temporarily unavailable"
              message={errorMessage}
            />
          ) : featuredProducts.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC] p-12 text-center text-sm text-[#64748B]">
              No active products published yet. Add products from the Admin
              Dashboard.
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* E. Why Choose BRINZAA */}
      <section className="border-y border-slate-200/60 bg-[#F4F9FC] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#167BC0]">
              Our Commitment
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
              Why Choose BRINZAA
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6E84] sm:text-base">
              Built around straightforward values: dependable quality, direct
              manufacturing oversight, clean packaging, and responsive support.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-3xl border border-slate-200/60 bg-white p-7 transition duration-300 hover:border-[#167BC0]/35"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F9FC] text-[#167BC0]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-base font-bold text-[#102B50]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C6E84]">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* F. Brand Story */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[2rem] border border-slate-200/60 bg-[#F4F9FC]">
              <img
                src="/images/brinzaa-story.jpg"
                alt="Clean modern home-care detergent production and packaging facility"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#167BC0]">
              Our Brand Story
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
              {settings.about_headline}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#5C6E84]">
              {settings.about_body}
            </p>
            <div className="mt-8">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#167BC0]"
              >
                About BRINZAA
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* G. Customer Reviews */}
      <ReviewsSection reviews={reviews} products={products} />

      {/* H. FAQ Section */}
      <section id="faq" className="bg-white pb-20 pt-6 sm:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#167BC0]">
              Support &amp; Answers
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#102B50] sm:text-4xl">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-10">
            <FaqAccordion faqs={faqs} />
          </div>
        </div>
      </section>

      {/* I. Newsletter Section */}
      <NewsletterSection />
    </div>
  );
}
