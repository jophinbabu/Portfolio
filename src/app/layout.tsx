import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { GoogleAnalytics } from "@next/third-parties/google";
import Navigation from "@/components/Navigation";

const title = "Jophin Babu | Frontend Developer, React and Next.js";
const description =
  "Jophin Babu is a frontend developer working in React, Next.js and React Native. See ShopChat, BloodLink, RoadGuard AI and more.";

export const metadata: Metadata = {
  metadataBase: new URL("https://jophinbabu.in"),
  title,
  description,
  alternates: { canonical: "/" },
  icons: { icon: "/logo.svg", apple: "/logo.svg" },
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Jophin Babu",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Jophin Babu, frontend developer" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export const viewport: Viewport = { themeColor: "#123d2e" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <Navigation />
        {children}
        <Analytics />
      </body>
      <GoogleAnalytics gaId="G-MFV8LZK6L4" />
    </html>
  );
}
