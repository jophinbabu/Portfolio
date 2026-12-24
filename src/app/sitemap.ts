import type { MetadataRoute } from "next";

const DEMOS = ["bloodlink", "guilty-part", "the-shadow-stays", "quiet-shelf", "unroll-the-cup", "still-waiting", "wrong-person", "does-your-agent-leak", "draw-your-key", "wet-hours"];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: "https://jophinbabu.in", lastModified, changeFrequency: "monthly", priority: 1 },
    { url: "https://jophinbabu.in/resume.pdf", lastModified, changeFrequency: "monthly", priority: 0.8 },
    ...DEMOS.map((d) => ({ url: `https://jophinbabu.in/play/${d}`, lastModified, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
