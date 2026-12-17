import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://jophinbabu.in", lastModified: new Date(), changeFrequency: "monthly", priority: 1 },
    { url: "https://jophinbabu.in/resume.pdf", lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
  ];
}
