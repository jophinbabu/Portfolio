import type { MetadataRoute } from "next";
import { DEMOS } from "@/lib/demos";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: "https://jophinbabu.in", lastModified, changeFrequency: "monthly", priority: 1 },
    { url: "https://jophinbabu.in/resume.pdf", lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: "https://jophinbabu.in/play", lastModified, changeFrequency: "monthly", priority: 0.8 },
    ...DEMOS.map((d) => ({ url: `https://jophinbabu.in/play/${d.slug}`, lastModified, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
