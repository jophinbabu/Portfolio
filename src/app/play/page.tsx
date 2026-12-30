import type { Metadata } from "next";
import Link from "next/link";
import Film from "@/components/Film";
import { DEMOS } from "@/lib/demos";

const title = "The problem behind each demo";
const description = `${DEMOS.length} small demos by Jophin Babu, each with the problem it is about and how it solves it.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play" },
  openGraph: { title, description, url: "/play", siteName: "Jophin Babu", type: "website", images: ["/play/bloodlink.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/play/bloodlink.jpg"] },
};

export default function Page() {
  return (
    <main id="main" className="wrap reasons">
      <h1>The problem behind each demo</h1>
      <p className="reasons-lede">I start with something that goes wrong in real work, then build a small thing that fixes it. The people and the data are invented. Each demo says at the end what it does not do.</p>
      <ol>
        {DEMOS.map((d) => (
          <li key={d.slug} id={d.slug}>
            <Link href={`/play/${d.slug}`} prefetch={false} className="reasons-film" tabIndex={-1} aria-hidden="true"><Film slug={d.slug} /></Link>
            <div>
              <h2><Link href={`/play/${d.slug}`} prefetch={false}>{d.title}</Link></h2>
              <h3>Problem</h3>
              <p>{d.problem}</p>
              <h3>Solution</h3>
              <p>{d.solution}</p>
              <Link className="arrow-link" href={`/play/${d.slug}`} prefetch={false} aria-label={`Try it: ${d.title}`}>Try it</Link>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
