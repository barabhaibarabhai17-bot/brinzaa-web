import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { loadSiteSettingsSSR } from "@/lib/storefrontData";
import { ContactFormClient } from "@/components/ContactFormClient";

export const metadata: Metadata = {
  title: "Contact Customer Support",
  description:
    "Contact BRINZAA customer support for order inquiries, product information, and business communication.",
  alternates: { canonical: "/contact" },
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const { settings } = await loadSiteSettingsSSR();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
          Get in Touch
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
          Contact BRINZAA
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
          Have a question about an order, pack size, or distribution? Reach out
          directly using the details below or send us a message.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          {[
            {
              icon: Mail,
              label: "Email Support",
              value: settings.contact_email,
              href: `mailto:${settings.contact_email}`,
            },
            {
              icon: Phone,
              label: "Phone Support",
              value: settings.contact_phone,
              href: `tel:${settings.contact_phone.replace(/\s+/g, "")}`,
            },
            {
              icon: MapPin,
              label: "Business Address",
              value: settings.contact_address,
              href: null,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-start gap-4 rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#167BC0] shadow-sm">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    {item.label}
                  </p>
                  {item.href ? (
                    <a
                      href={item.href}
                      className="mt-1 block text-base font-bold text-[#102B50] hover:text-[#167BC0]"
                    >
                      {item.value}
                    </a>
                  ) : (
                    <p className="mt-1 text-base font-bold text-[#102B50]">
                      {item.value}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          <ContactFormClient />
        </div>
      </div>
    </div>
  );
}
