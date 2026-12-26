import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Factory, PackageCheck, ShieldCheck } from "lucide-react";
import { loadSiteSettingsSSR } from "@/lib/storefrontData";

export const metadata: Metadata = {
  title: "About BRINZAA",
  description:
    "Learn about BRINZAA, a Pakistani home-care brand operating its own washing powder manufacturing operation.",
  alternates: { canonical: "/about" },
};

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { settings } = await loadSiteSettingsSSR();

  return (
    <div>
      <section className="bg-[#F4F9FC] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
              About BRINZAA
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-5xl">
              {settings.about_headline}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#64748B]">
              {settings.about_body}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
              >
                Shop BRINZAA
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-[#102B50] transition hover:border-[#167BC0]"
              >
                Contact Our Team
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[2rem] bg-white p-2 shadow-xl shadow-[#102B50]/10">
              <img
                src="/images/brinzaa-story.jpg"
                alt="Modern clean detergent manufacturing facility"
                className="aspect-[16/10] w-full rounded-[1.5rem] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Factory,
                title: "Direct Manufacturing",
                text: "We oversee production inside our own facility, allowing practical quality focus and direct distribution to Pakistani homes.",
              },
              {
                icon: ShieldCheck,
                title: "Honest Brand Standards",
                text: "Clear PKR pricing, straightforward product information, and genuine customer feedback on every order.",
              },
              {
                icon: PackageCheck,
                title: "Built to Grow",
                text: "Starting with BRINZAA Washing Powder, our digital storefront is designed to support future home-care categories cleanly.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-slate-100 bg-[#F4F9FC] p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#167BC0] shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="mt-5 text-lg font-bold text-[#102B50]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
