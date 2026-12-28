import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/firebaseServerConfig";
import { listProducts } from "@/lib/firestoreRepository";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getPublicSiteUrl();
  let products: Product[] = [];

  try {
    products = await listProducts({ includeInactive: false });
  } catch (err) {
    console.error("[SSR sitemap] Unable to load products from Firestore", {
      message: err instanceof Error ? err.message : "unknown",
    });
  }

  const staticRoutes = [
    "",
    "/shop",
    "/about",
    "/contact",
    "/track-order",
    "/privacy",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency:
      route === "" || route === "/shop" ? ("daily" as const) : ("monthly" as const),
    priority: route === "" ? 1 : route === "/shop" ? 0.9 : 0.6,
  }));

  const productRoutes = products.map((product) => ({
    url: `${baseUrl}/products/${product.slug}`,
    lastModified: new Date(product.updated_at || Date.now()),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...productRoutes];
}
