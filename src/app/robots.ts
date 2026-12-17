import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://jophinbabu.in/sitemap.xml",
    host: "https://jophinbabu.in",
  };
}
