import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { FirebaseProvider } from "@/components/FirebaseProvider";
import { CartProvider } from "@/components/CartContext";
import { WishlistProvider } from "@/components/WishlistContext";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CartDrawer } from "@/components/CartDrawer";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { FloatingActions } from "@/components/FloatingActions";
import { getSiteSettings } from "@/lib/db";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#102B50",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "BRINZAA — Official Store | Washing Powder & Home Care Pakistan",
    template: "%s | BRINZAA",
  },
  description:
    "Discover BRINZAA Washing Powder — Powerful Cleaning. Freshness You Can Feel. Order directly from the official BRINZAA online store with Cash on Delivery across Pakistan.",
  keywords: [
    "BRINZAA",
    "BRINZAA Washing Powder",
    "BRINZAA Official Website",
    "BRINZAA Detergent",
    "washing powder Pakistan",
    "home care Pakistan",
    "laundry detergent Pakistan",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: SITE_URL,
    siteName: "BRINZAA",
    title: "BRINZAA — A New Standard of Clean",
    description:
      "Official online store for BRINZAA Washing Powder in Pakistan. Cash on Delivery nationwide.",
    images: [
      {
        url: "/images/brinzaa-hero.jpg",
        width: 1200,
        height: 675,
        alt: "BRINZAA Washing Powder Official Packaging",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BRINZAA — Official Washing Powder Store",
    description: "Powerful Cleaning. Freshness You Can Feel.",
    images: ["/images/brinzaa-hero.jpg"],
  },
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
  alternates: {
    canonical: "/",
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  const activeTheme = settings.theme_preset || "signature-blue";

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "BRINZAA",
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    contactPoint: {
      "@type": "ContactPoint",
      email: settings.contact_email,
      telephone: settings.contact_phone,
      contactType: "customer support",
      areaServed: "PK",
    },
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "BRINZAA",
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/shop?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html
      lang="en"
      data-theme={activeTheme}
      className={`${plusJakarta.variable} ${playfairDisplay.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-white text-[#14263E]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <FirebaseProvider>
          <WishlistProvider>
            <CartProvider>
              <SiteHeader
                announcementText={settings.announcement_text}
                announcementEnabled={settings.announcement_enabled}
              />
              <CartDrawer
                shippingFeePkr={settings.shipping_fee_pkr}
                freeShippingThresholdPkr={settings.free_shipping_threshold_pkr}
              />
              <main className="flex-1">{children}</main>
              <SiteFooter settings={settings} />
              <FloatingActions whatsappNumber={settings.whatsapp_number || ""} />
              <MobileBottomNav />
            </CartProvider>
          </WishlistProvider>
        </FirebaseProvider>
      </body>
    </html>
  );
}
