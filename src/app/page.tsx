import Image from "next/image";
import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import Play from "@/components/Play";
import Gallery from "@/components/Gallery";
import TrackedLink from "@/components/TrackedLink";
import Skill from "@/components/Skill";
import OpenOnHash from "@/components/OpenOnHash";
import { portfolioAssets } from "@/lib/portfolioAssets";
import { shots } from "@/lib/shots";

const { bloodlink, roadguard, tataTrading, bigChat } = portfolioAssets.projects;

const experience = [
  {
    role: "Python Full Stack Intern",
    place: "Inmakes Infotech, remote",
    dates: "May to Jul 2025",
    detail: "Built a hospital management web app with Django and React, from Figma wireframes to the database.",
  },
  {
    role: "Security Intern",
    place: "Red Team Hacker Academy, remote",
    dates: "Aug to Sep 2024",
    detail: "Ran vulnerability assessments and penetration tests on more than five web applications.",
  },
  {
    role: "B.Tech, Computer Science and Engineering",
    place: "Christ College of Engineering, Irinjalakuda",
    dates: "2021 to 2025",
  },
];

const skillGroups: [string, string[]][] = [
  ["Frontend and mobile", ["React", "Next.js", "React Native", "TypeScript", "JavaScript", "HTML", "CSS"]],
  ["Backend and databases", ["Node.js", "Python", "FastAPI", "Django", "REST APIs", "WebSockets", "MongoDB", "SQL"]],
  ["Cloud and tools", ["AWS EC2", "Docker", "GitHub Actions", "pytest", "Figma", "Git", "Claude Code"]],
];

const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Jophin Babu",
  url: "https://jophinbabu.in",
  image: "https://jophinbabu.in/profile.jpg",
  jobTitle: "Frontend Developer",
  description:
    "Frontend developer working in React, Next.js and React Native. Built BloodLink and the HR app used by more than 1,000 staff at Amala Hospital.",
  address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Christ College of Engineering, Irinjalakuda" },
  knowsAbout: ["React", "Next.js", "React Native", "TypeScript", "Node.js", "Python", "FastAPI"],
  sameAs: ["https://www.linkedin.com/in/jophinbabu007", "https://github.com/jophinbabu"],
};

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema).replace(/</g, "\\u003c") }}
      />
      <OpenOnHash />
      <main id="main">
        <section className="hero wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="status">Open to work in Bengaluru, Kochi and the UAE</p>
            <h1 id="hero-title"><span className="line"><span>Jophin</span></span><span className="line"><span>Babu</span></span></h1>
            <p className="hero-lede">
              Software engineer building web and mobile apps. Systems I built are used daily by 1,000+ staff
              at Amala Hospital.
            </p>
            <div className="button-row">
              <a className="pill pill-dark" href="#selected-title">View work</a>
              <a className="arrow-link" href={portfolioAssets.resume} target="_blank" rel="noopener noreferrer">
                Download résumé
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden>
            <span className="sun" />
            <svg className="orbit orbit-back" viewBox="0 0 400 120"><ellipse cx="200" cy="60" rx="196" ry="48" pathLength={1} /></svg>
            <Image className="portrait" src="/portrait.png" alt="" width={1000} height={1000} priority sizes="(max-width: 820px) 90vw, 560px" />
            <svg className="orbit orbit-front" viewBox="0 0 400 120"><path d="M4 60 A196 48 0 0 0 396 60" pathLength={1} /></svg>
            <svg className="spark" viewBox="0 0 24 24"><path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0z" /></svg>
          </div>
        </section>

        <Play />

        <section className="selected wrap" aria-labelledby="selected-title">
          <div className="selected-head">
            <h2 id="selected-title">Selected work</h2>
            <a className="arrow-link" href="#work">See all projects</a>
          </div>
          <ul className="cards">
            {[
              { href: "#bloodlink", title: "BloodLink", note: "Blood bank system at Amala Hospital", img: "/work/bloodlink.jpg", alt: "BloodLink sign-in screen on a phone" },
              { href: "#hr", title: "Hospital HR", note: "Attendance, shifts and leave for 1,000+ staff", img: "/work/hospital-hr.jpg", alt: "Hospital HR app showing today's attendance on a phone" },
              { href: "#shopchat", title: "ShopChat", note: "WhatsApp ordering for small shops", img: "/work/shopchat.jpg", alt: "A shop's menu in ShopChat on a phone" },
            ].map((c) => (
              <li key={c.title}>
                <a className="card" href={c.href}>
                  <span className="card-stage"><Image src={c.img} alt={c.alt} fill sizes="(max-width: 820px) 92vw, 400px" /></span>
                  <span className="card-title">{c.title}<svg className="card-arrow" viewBox="0 0 24 24" aria-hidden><path d="M7 17 17 7M8 7h9v9" /></svg></span>
                  <span className="card-note">{c.note}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="work" className="work wrap" aria-labelledby="work-title">
          <h2 id="work-title">All projects</h2>

          <details id="shopchat" className="project-details">
            <summary><span className="sum-title">ShopChat</span><span className="sum-note">WhatsApp ordering for small shops</span><span className="sum-toggle" aria-hidden /></summary>
            <article className="shopchat">
            <div className="shopchat-copy">
              <h3>ShopChat</h3>
              <p>
                Gives a small shop its own order page. Customers pick from the menu and pay by UPI, and the
                order reaches the owner on WhatsApp. A photo of the price board becomes the menu, read by AI.
              </p>
              <p className="stack">React, TypeScript, Node.js, WhatsApp Cloud API, Google Gemini</p>
            </div>
            <div className="shopchat-stage">
              <div className="window">
                <Image src="/shopchat/landing.png" alt="ShopChat home page with a sample order ticket" width={1360} height={860} sizes="(max-width: 820px) 90vw, 760px" />
              </div>
              <div className="phone stage-phone stage-phone-a"><Image src="/shopchat/store.png" alt="A customer's view of a shop menu" fill sizes="240px" /></div>
              <div className="phone stage-phone stage-phone-b"><Image src="/shopchat/menu.png" alt="Adding a menu from a photo" fill sizes="240px" /></div>
            </div>
            <Gallery title="ShopChat" shots={shots.shopchat} preview={[5, 6, 2]}>
              <a className="button button-solid" href="https://shopchat-btub.onrender.com" target="_blank" rel="noopener noreferrer">
                Open ShopChat
              </a>
            </Gallery>
          </article>
          </details>

          <details id="bloodlink" className="project-details">
            <summary><span className="sum-title">BloodLink</span><span className="sum-note">Blood bank system at Amala Hospital</span><span className="sum-toggle" aria-hidden /></summary>
            <article className="bloodlink">
            <div className="bloodlink-copy">
              <h3>BloodLink</h3>
              <p>
                A blood bank system live at Amala Hospital. It replaced manual records and follows every
                unit from donor registration to issue.
              </p>
              <dl className="facts">
                <div><dt>Staff using it daily</dt><dd>50+</dd></div>
                <div><dt>Donors on record</dt><dd>2,000+</dd></div>
                <div><dt>Less admin work</dt><dd>30%</dd></div>
              </dl>
              <p className="stack">React Native, Spring Boot</p>
              <Gallery title="BloodLink" shots={shots.bloodlink}>
                <Link className="button button-try" href="/play/bloodlink">Try a small version</Link>
              </Gallery>
            </div>
            <div className="phones">
              <div className="phone phone-front"><Image src={bloodlink[0]} alt="BloodLink sign-in screen" fill sizes="320px" /></div>
              <div className="phone"><Image src={bloodlink[1]} alt="BloodLink component separation record" fill sizes="280px" /></div>
            </div>
          </article>
          </details>

          <details id="hr" className="project-details">
            <summary><span className="sum-title">Hospital HR app</span><span className="sum-note">Attendance, shifts and leave for 1,000+ staff</span><span className="sum-toggle" aria-hidden /></summary>
            <article className="hr">
            <div className="hr-stage">
              <div className="phone hr-phone"><Image src="/hr/home.png" alt="HR app home screen with its modules" fill sizes="320px" /></div>
              <Image className="hr-detail hr-detail-trend" src="/hr/detail-trend.png" alt="Attendance trend rising from 72% to 84% over a week" width={636} height={362} sizes="420px" />
              <Image className="hr-detail hr-detail-count" src="/hr/detail-count.png" alt="Daily attendance count, with more than 1,000 people present each day" width={636} height={346} sizes="420px" />
            </div>
            <div className="hr-copy">
              <h3>Hospital HR app</h3>
              <p>
                Runs the working day at Amala Hospital. Staff punch in from their phones, managers plan shifts
                and duty rosters, and HR handles hiring, leave, salaries and reports.
              </p>
              <p className="stack">React Native, REST APIs</p>
              <Gallery title="Hospital HR app" shots={shots.hr} />
            </div>
          </article>
          </details>

          <article className="roadguard">
            <div className="road-photo">
              <Image src="/roadguard-photo.jpg" alt="" fill sizes="(max-width: 820px) 100vw, 42vw" />
              <Image className="road-detected" src={roadguard[1]} alt="A broken road with the damage outlined by the detection model" fill sizes="(max-width: 820px) 100vw, 42vw" />
              <span className="road-scan" aria-hidden />
            </div>
            <div className="roadguard-copy">
              <h3>RoadGuard AI</h3>
              <p>
                A phone mounted in a vehicle photographs the road. A YOLOv8 model I trained on 500 hand-labelled
                images finds the damage, and each defect appears on a live map with its GPS position.
                Tested on real roads in Thrissur.
              </p>
              <p className="stack">YOLOv8, FastAPI, React, Docker, AWS</p>
              <div className="road-map">
                <Image src="/work/roadguard.jpg" alt="RoadGuard dashboard with 33 confirmed defects on a laptop, beside a phone that has outlined a pothole" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </div>
              <div className="panel-actions">
                <Gallery title="RoadGuard AI" shots={shots.roadguard} />
                <External href="https://github.com/jophinbabu/RoadGuard-AI">View RoadGuard AI code</External>
              </div>
            </div>
          </article>

          <div className="pair">
            <article>
              <div className="shot shot-cover">
                <Image src="/work/bigchat.jpg" alt="BigChat open on a laptop, showing a conversation with call and video buttons" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </div>
              <h3>BigChat</h3>
              <p>
                Encrypted messaging with video calls, a shared canvas and multiplayer games, all synced in real time.
              </p>
              <p className="stack">React, Node.js, Socket.io, WebRTC</p>
              <div className="panel-actions">
                <Gallery title="BigChat" shots={shots.bigchat} />
                <External href="https://github.com/jophinbabu/bigchat-frontend">View BigChat code</External>
              </div>
            </article>
            <article>
              <div className="shot shot-trading">
                <Image src={tataTrading} alt="Tata Trading AI performance chart and signal feed" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </div>
              <h3>Tata Trading AI</h3>
              <p>
                Trading signals for the Indian stock market from a LightGBM model trained on 33 technical indicators.
              </p>
              <p className="stack">Python, LightGBM, FastAPI, React</p>
              <div className="panel-actions">
                <Gallery title="Tata Trading AI" shots={shots.trading} />
                <External href="https://tatasteel-ai-prediciton-model.vercel.app">Open Tata Trading AI</External>
              </div>
            </article>
          </div>

          <div className="more">
            <article>
              <h3>Gemini Hybrid RAG</h3>
              <p>Answers questions about a PDF and cites the passages it used, combining meaning and keyword search.</p>
              <p className="stack">Python, Google Gemini, Qdrant</p>
              <p><External href="https://gemini-hybrid-rag.streamlit.app/">Open Gemini Hybrid RAG</External></p>
            </article>
            <article>
              <h3>PaisaWise</h3>
              <p>Forecasts an organisation&apos;s budget for the next quarter from its past spending, using a Random Forest model.</p>
              <p className="stack">Python, Scikit-learn</p>
              <p><External href="https://github.com/jophinbabu/PaisaWise">View PaisaWise code</External></p>
            </article>
            <article>
              <h3>Automatic Exam Seating</h3>
              <p>Assigns exam seats by room capacity and branch, taking the planning from days down to minutes.</p>
              <p className="stack">React, Node.js, MongoDB</p>
            </article>
          </div>
        </section>

        <section id="about" className="about wrap" aria-labelledby="about-title">
          <h2 id="about-title">About</h2>
          <div className="about-grid">
            <div className="about-copy">
              <p>
                I&apos;m a software engineer from Thrissur, Kerala, now based in Bengaluru. I finished my B.Tech in
                Computer Science at Christ College of Engineering in 2025, then spent over a year at Jescon
                Technologies building the mobile apps behind Amala Hospital&apos;s blood bank and HR.
              </p>
              <p>
                Most of what I build is used by people at work: staff punching in for a shift, a blood bank
                tracking every unit, a shop owner getting an order on WhatsApp. Lately I&apos;ve been adding AI to
                that, from a YOLOv8 model that finds potholes to a Gemini assistant that answers questions from PDFs.
              </p>
              <p>I speak English, Malayalam and Tamil, and I&apos;m open to roles in Bengaluru, Kochi and the UAE.</p>
            </div>
            <div className="about-skills">
              {skillGroups.map(([area, items]) => (
                <div key={area}>
                  <h3>{area}</h3>
                  <ul className="skill-list">{items.map((n) => <Skill key={n} name={n} />)}</ul>
                </div>
              ))}
              <div>
                <h3>Certifications</h3>
                <ul className="cert-list">
                  <li><a href="https://www.hackerrank.com/certificates/a3a8efbd4368" target="_blank" rel="noopener noreferrer">Java (Basic), HackerRank, 2026</a></li>
                  <li>GitHub Actions for CI/CD, LinkedIn Learning, 2026</li>
                  <li>Python Full Stack Development, Inmakes, 2025</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="experience" className="experience" aria-labelledby="experience-title">
          <div className="wrap">
            <h2 id="experience-title">Experience</h2>
            <div className="lead-job">
              <div>
                <p className="job-dates">Jul 2025 to Oct 2026</p>
                <h3>Software Developer, Jescon Technologies</h3>
                <p>
                  Built the interfaces for two live systems at Amala Hospital:{" "}
                  <a href="#bloodlink">BloodLink</a>, its blood bank, and the <a href="#hr">HR app</a> for
                  attendance, shifts, rosters, salaries and leave. Turned clinical workflows and Figma
                  wireframes into React and React Native screens, and worked with hospital staff to test and
                  fix each release.
                </p>
              </div>
              <p className="lead-figure"><strong>1,000+</strong> hospital employees use them every day</p>
            </div>
            <ol className="jobs">
              {experience.map((job) => (
                <li key={job.role}>
                  <p className="job-dates">{job.dates}</p>
                  <h3>{job.role}</h3>
                  <p className="job-place">{job.place}</p>
                  {job.detail && <p>{job.detail}</p>}
                </li>
              ))}
            </ol>

          </div>
        </section>
      </main>

      <footer id="contact" className="contact">
        <div className="wrap contact-grid">
          <div>
            <h2>Let&apos;s talk</h2>
            <p>I&apos;m looking for frontend and full-stack roles, in Bengaluru, Kochi or the UAE, or remote, and can start immediately.</p>
            <ul className="contact-links">
              <li><TrackedLink event="contact_email" href="mailto:jophin735@gmail.com">jophin735@gmail.com</TrackedLink></li>
              <li><TrackedLink event="contact_whatsapp" href="https://wa.me/917356066391" target="_blank" rel="noopener noreferrer">WhatsApp +91 73560 66391</TrackedLink></li>
              <li><TrackedLink event="contact_linkedin" href="https://www.linkedin.com/in/jophinbabu007" target="_blank" rel="noopener noreferrer">LinkedIn</TrackedLink></li>
              <li><TrackedLink event="contact_github" href="https://github.com/jophinbabu" target="_blank" rel="noopener noreferrer">GitHub</TrackedLink></li>
            </ul>
          </div>
          <ContactForm />
        </div>
        <p className="wrap copyright">© {new Date().getFullYear()} Jophin Babu</p>
      </footer>
    </>
  );
}
