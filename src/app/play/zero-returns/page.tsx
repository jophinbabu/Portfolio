import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/rubik/index.css";
import Column from "@/app/demos/zero-returns/Column";
import Day from "@/app/demos/zero-returns/Day";
import Plans from "@/app/demos/zero-returns/Plans";
import { trial } from "@/app/demos/zero-returns/lib/plan.ts";
import { PYTHON } from "@/app/demos/zero-returns/lib/python.ts";
import styles from "@/app/demos/zero-returns/zero.module.css";

const title = "Zero returns is not good news, a shelf that hides its lost customers";
const description = "Twenty bottles of juice, all sold, none came back. Then the people who came too late return to the shelf. A demo by Jophin Babu.";
const STUDY = "https://arxiv.org/abs/2505.16319";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play/zero-returns" },
  openGraph: { title, description, url: "/play/zero-returns", siteName: "Jophin Babu", type: "website", images: ["/play/zero-returns.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/zero-returns.jpg"] },
};

const percent = (x: number) => `${Math.round(x * 100)}%`;

export default function Page() {
  const plain = trial(0), careful = trial(2);
  const every = (n: number) => (n === plain.shops ? `all ${plain.shops.toLocaleString("en-US")}` : `${n} of ${plain.shops.toLocaleString("en-US")}`);
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>Made by <Link href="/">Jophin Babu</Link>. The shop, the customers and the sales are invented.</p>
      <Day />
      <Plans />
      <Column />
      <section className={styles.proof} aria-labelledby="proofTitle">
        <h2 id="proofTitle">Is it only this one shop?</h2>
        <div className={styles.two}>
          <div>
            <h3>1,000 invented shops</h3>
            <p>This time both plans start with the right number. After eight weeks, plan A serves {percent(plain.servedSales)} of the customers and plan B serves {percent(plain.servedClock)}. Plan A sold less in {every(plain.soldMore)} shops, and its forecast looked better in {every(plain.looksWorse)}.</p>
            <p>With two extra bottles a day the gap is smaller. Plan B still sold more in {every(careful.soldMore)}.</p>
            <p>Plan B is not free. For each extra bottle that came back, it sold {(plain.moreSold / plain.moreBack).toFixed(1)} more. If one returned bottle costs more than {(plain.moreSold / plain.moreBack).toFixed(1)} sold ones earn, plan A is the better one.</p>
          </div>
          <div>
            <h3>898 real shops</h3>
            <p>A <a href={STUDY} target="_blank" rel="noopener noreferrer">public study</a> followed fresh food in 898 shops in 18 Chinese cities. After the morning delivery, less than 2% of items were sold out. By 8 PM it was up to 26%.</p>
            <p>A forecast that learned from the plain sales came out about 7% too low. When the hidden customers were counted, that error almost disappeared.</p>
            <p>Researchers call this censored demand. I did not discover it. I wanted to show it in one minute.</p>
          </div>
        </div>
      </section>
      <section className={styles.rule} aria-labelledby="ruleTitle">
        <div>
          <h2 id="ruleTitle">The whole rule fits in eight lines</h2>
          <p>On a day with bottles left over, the sales are the truth. On a day when the shelf ran empty, the plan asks how much of the day was still to come.</p>
          <p>It is plain arithmetic, not an AI model. An AI model can take its place later, but it needs the same extra column first.</p>
        </div>
        <pre tabIndex={0} aria-label="The rule in Python"><code>{PYTHON}</code></pre>
      </section>
      <section className={styles.honest} aria-label="What is checked and what is assumed">
        <div>
          <h2>Checked</h2>
          <ul>
            <li>Both plans see the same customers and use the same rule. The only difference is what they believe about a day that sold out.</li>
            <li>Automatic tests play all 1,000 shops, and compare the Python lines with the code of this page.</li>
          </ul>
        </div>
        <div>
          <h2>Assumed</h2>
          <ul>
            <li>This is not the plan of a real juice company.</li>
            <li>Here every bottle left at night goes back. Real juice can be sold for some days, so fewer would come back. Some people take something else, so fewer would leave with nothing.</li>
            <li>Supermarkets may send only daily totals. A company&apos;s own shops and website already know the time of each sale, so I would start there.</li>
          </ul>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, three.js and a little Python by Jophin Babu, together with Claude Code.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <Link href="/play">More demos, and the problem behind each</Link>
        </p>
      </section>
    </main>
  );
}
