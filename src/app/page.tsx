import Image from "next/image";
import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import Play from "@/components/Play";
import Gallery from "@/components/Gallery";
import TrackedLink from "@/components/TrackedLink";
import Window from "@/components/Window";
import { portfolioAssets } from "@/lib/portfolioAssets";
import { shots } from "@/lib/shots";

const { bloodlink } = portfolioAssets.projects;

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

/** Each skill with the work it was used in. Each name links to it. */
const skills: [string, [name: string, href: string][]][] = [
  ["React Native", [["BloodLink", "#bloodlink"], ["Hospital HR app", "#hr"]]],
  ["React", [["ShopChat", "#shopchat"], ["BigChat", "#bigchat"], ["RoadGuard AI", "#roadguard"], ["Tata Trading AI", "#trading"]]],
  ["TypeScript", [["ShopChat", "#shopchat"], ["the demos", "/play"]]],
  ["Next.js and three.js", [["This website and its demos", "/play"]]],
  ["Node.js", [["ShopChat", "#shopchat"], ["BigChat", "#bigchat"], ["Exam Seating", "#seating"]]],
  ["Python and FastAPI", [["RoadGuard AI", "#roadguard"], ["Tata Trading AI", "#trading"]]],
  ["Django", [["Hospital web app at Inmakes", "#experience"]]],
  ["AI and machine learning", [["RoadGuard AI", "#roadguard"], ["Tata Trading AI", "#trading"], ["Gemini Hybrid RAG", "#rag"], ["PaisaWise", "#paisawise"]]],
  ["WebSockets and WebRTC", [["BigChat", "#bigchat"]]],
  ["Docker and AWS", [["RoadGuard AI", "#roadguard"]]],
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

function External({ href, label, children }: { href: string; label?: string; children: React.ReactNode }) {
  return (
    <a className="text-link" href={href} aria-label={label} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

const Arrow = () => <svg className="card-arrow" viewBox="0 0 24 24" aria-hidden><path d="M7 17 17 7M8 7h9v9" /></svg>;

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema).replace(/</g, "\\u003c") }}
      />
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
              <a className="pill pill-dark" href="#work">View work</a>
              <a className="arrow-link" href={portfolioAssets.resume} target="_blank" rel="noopener noreferrer">
                Download résumé
              </a>
            </div>
          </div>
          <Window>
            <Image className="portrait" src="/portrait.png" alt="" width={1000} height={1000} priority sizes="(max-width: 820px) 80vw, 520px" />
          </Window>
        </section>

        <Play />

        <section id="work" className="work wrap" aria-labelledby="work-title">
          <h2 id="work-title">Work</h2>

          <article id="bloodlink" className="panel bloodlink">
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

          <article id="hr" className="panel hr">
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

          <article id="shopchat" className="panel shopchat">
            <div className="shopchat-copy">
              <h3>ShopChat</h3>
              <p>
                Gives a small shop its own order page. Customers pick from the menu and pay by UPI, and the
                order reaches the owner on WhatsApp. A photo of the price board becomes the menu, read by AI.
              </p>
              <p className="stack">React, TypeScript, Node.js, WhatsApp Cloud API, Google Gemini</p>
            <Gallery title="ShopChat" shots={shots.shopchat}>
              <a className="button button-solid" href="https://shopchat-btub.onrender.com" target="_blank" rel="noopener noreferrer">
                Open ShopChat
              </a>
            </Gallery>
            </div>
            <div className="shopchat-stage">
              <div className="window">
                <Image src="/shopchat/landing.png" alt="ShopChat home page with a sample order ticket" width={1360} height={860} sizes="(max-width: 820px) 90vw, 760px" />
              </div>
              <div className="phone stage-phone stage-phone-a"><Image src="/shopchat/store.png" alt="A customer's view of a shop menu" fill sizes="240px" /></div>
              <div className="phone stage-phone stage-phone-b"><Image src="/shopchat/menu.png" alt="Adding a menu from a photo" fill sizes="240px" /></div>
            </div>
          </article>

          <div className="pair">
            <article id="roadguard">
              <div className="shot">
                <Image src="/work/roadguard.jpg" alt="RoadGuard dashboard with 33 confirmed defects on a laptop, beside a phone that has outlined a pothole" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </div>
              <h3>RoadGuard AI</h3>
              <p>
                A phone in a vehicle photographs the road. A YOLOv8 model I trained on 500 hand-labelled images
                finds the damage and puts it on a live map. Tested on real roads in Thrissur.
              </p>
              <p className="stack">YOLOv8, FastAPI, React, Docker, AWS</p>
              <div className="panel-actions">
                <Gallery title="RoadGuard AI" shots={shots.roadguard} />
                <External href="https://github.com/jophinbabu/RoadGuard-AI" label="View RoadGuard AI code">View code</External>
              </div>
            </article>
            <article id="bigchat">
              <div className="shot">
                <Image src="/work/bigchat.jpg" alt="BigChat open on a laptop, showing a conversation with call and video buttons" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </div>
              <h3>BigChat</h3>
              <p>
                Encrypted messaging with video calls, a shared canvas and multiplayer games, all synced in real time.
              </p>
              <p className="stack">React, Node.js, Socket.io, WebRTC</p>
              <div className="panel-actions">
                <Gallery title="BigChat" shots={shots.bigchat} />
                <External href="https://github.com/jophinbabu/bigchat-frontend" label="View BigChat code">View code</External>
              </div>
            </article>
          </div>

          <div className="more">
            <article id="trading">
              <h3><a href="https://tatasteel-ai-prediciton-model.vercel.app" target="_blank" rel="noopener noreferrer">Tata Trading AI<Arrow /></a></h3>
              <p>Trading signals for the Indian stock market from a LightGBM model trained on 33 technical indicators.</p>
              <p className="stack">Python, LightGBM, FastAPI, React</p>
            </article>
            <article id="rag">
              <h3><a href="https://gemini-hybrid-rag.streamlit.app/" target="_blank" rel="noopener noreferrer">Gemini Hybrid RAG<Arrow /></a></h3>
              <p>Answers questions about a PDF and cites the passages it used, combining meaning and keyword search.</p>
              <p className="stack">Python, Google Gemini, Qdrant</p>
            </article>
            <article id="paisawise">
              <h3><a href="https://github.com/jophinbabu/PaisaWise" target="_blank" rel="noopener noreferrer">PaisaWise<Arrow /></a></h3>
              <p>Forecasts an organisation&apos;s budget for the next quarter from its past spending, using a Random Forest model.</p>
              <p className="stack">Python, Scikit-learn</p>
            </article>
            <article id="seating">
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
              <h3>What I used, and where</h3>
              <dl className="skills">
                {skills.map(([skill, used]) => (
                  <div key={skill}>
                    <dt>{skill}</dt>
                    <dd>{used.map(([name, href], i) => <span key={name}><a href={href}>{name}</a>{i < used.length - 1 && ", "}</span>)}</dd>
                  </div>
                ))}
              </dl>
              <p className="also">I also work with JavaScript, HTML, CSS, SQL, MongoDB, REST APIs, GitHub Actions, pytest, Figma, Git and Claude Code.</p>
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
              </div>
              <p>
                  Built the interfaces for two live systems at Amala Hospital:{" "}
                  <a href="#bloodlink">BloodLink</a>, its blood bank, and the <a href="#hr">HR app</a> for
                  attendance, shifts, rosters, salaries and leave. Turned clinical workflows and Figma
                  wireframes into React and React Native screens, and worked with hospital staff to test and
                  fix each release.
              </p>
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
