import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BRINZAA — Official Home Care & Washing Powder Store",
    short_name: "BRINZAA",
    description:
      "Powerful Cleaning. Freshness You Can Feel. Official BRINZAA online store in Pakistan.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F9FC",
    theme_color: "#102B50",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
