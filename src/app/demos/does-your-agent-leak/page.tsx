import type { Metadata } from "next";
import "@fontsource-variable/funnel-display";
import "@fontsource-variable/funnel-sans";
import Leak from "./Leak";
import { Ask, Growth } from "./More";
import styles from "./leak.module.css";

const title = "Does your agent leak? A concept for TrueFoundry";
const description = "Pick the tools of your AI agent, or paste your MCP config. See if a stranger can make it leak your data, and get the fix as a file for the TrueFoundry gateway. A concept demo by Jophin Babu.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demos/does-your-agent-leak" },
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/demos/does-your-agent-leak", siteName: "Jophin Babu", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return (
    <main id="main" className={styles.page}>
      <p className={styles.strip}>
        Concept demo made by <a href="https://jophinbabu.in">Jophin Babu</a> for TrueFoundry. This is not an official TrueFoundry page. The leaked data is invented.
      </p>
      <Leak />
      <Ask />
      <Growth />
      <section className={styles.about} aria-labelledby="about">
        <h2 id="about">What is behind it</h2>
        <div>
          <p>
            The three kinds come from Simon Willison, who called them the <a href="https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/" target="_blank" rel="noopener noreferrer">lethal trifecta</a> in June 2025. Meta made a similar rule in October 2025: an agent should have at most two such powers in one session.
            Your own blog gives the same advice, to <a href="https://www.truefoundry.com/blog/prompt-injection-defense-llm-gateway" target="_blank" rel="noopener noreferrer">split the powers at the gateway</a>. This page does that split for you.
          </p>
          <p>
            It has happened to real products. In May 2025, researchers showed that one public GitHub issue could make an agent <a href="https://invariantlabs.ai/blog/mcp-github-vulnerability" target="_blank" rel="noopener noreferrer">publish data from private repositories</a>.
          </p>
        </div>
        <div>
          <h3>What it does not do</h3>
          <p>
            The check calls no AI model. It works with fixed rules, so the same tools always give the same answer. I tested the split on all 65,536 combinations of these 16 servers: no agent leaks and no tool gets lost. But it trusts the names of the tools and does not look into the code of a server.
            It is about leaks. A stranger could still make an agent change or delete something, so important actions should ask a person.
          </p>
          <p>
            Work that needs all three kinds at once, such as answering a stranger&apos;s email with private data, needs a person in between. I built the page with Claude Code.
          </p>
        </div>
        <p className={styles.contact}>
          <span>Built with TypeScript, React, Next.js, Node.js, MCP and WebGL by Jophin Babu.</span>
          <a href="mailto:jophin735@gmail.com">jophin735@gmail.com</a>
          <a href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</a>
          <a href="https://jophinbabu.in">More of my work</a>
        </p>
      </section>
    </main>
  );
}
