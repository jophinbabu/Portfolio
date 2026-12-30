import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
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
  verification: { google: "c7_fJiu7wfwL-eQShLCz7myTnPmbaRNumAjvwHCIKy0" },
  icons: { icon: "/logo.svg", apple: "/apple-icon.png" },
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Jophin Babu",
    type: "website",
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "Jophin Babu, frontend developer" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/share.jpg"] },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <Navigation />
        {children}
        <Analytics />
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "ztzauz6urx");`}
        </Script>
      </body>
      <GoogleAnalytics gaId="G-MFV8LZK6L4" />
    </html>
  );
}
