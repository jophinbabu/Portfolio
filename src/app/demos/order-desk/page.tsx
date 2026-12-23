import type { Metadata } from "next";
import "@fontsource/saira-stencil-one/latin-400.css";
import OrderDesk from "./OrderDesk";
import styles from "./desk.module.css";

const title = "Order desk, a concept for SIDCO Foods";
const description = "Paste a WhatsApp order and get a draft to check. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/order-desk" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/order-desk", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for SIDCO Foods. This is not an official SIDCO page.
      </p>
      <header className={styles.head}>
        <h1>Order desk</h1>
        <p>Paste a restaurant&apos;s WhatsApp order. It becomes a draft in cartons, with the unclear items ready to ask about.</p>
      </header>

      <OrderDesk />

      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">About this demo</h2>
        <div className={styles.aboutText}>
          <p>
            Your wholesale list has many items that differ only by size, cut or brand. Fries at 9 mm come from three brands.
            I guessed that restaurant orders often arrive as chat messages, and that someone types them in again by hand.
          </p>
          <p>
            Product names, cartons, prices, stock and delivery rules are a sample from your public website on 23 December 2026.
            The customers and messages are invented. What you type stays in your browser.
          </p>
          <p>
            This version reads text with fixed rules, and a person confirms every order.
            Next I would add an AI model for photos and voice notes, live stock and prices from your ERP, and each customer&apos;s usual brands.
          </p>
        </div>
        <p className={styles.contact}>
          Built with React, TypeScript and Claude Code by Jophin Babu.{" "}
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>{" "}
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>{" "}
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
