import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  ChartNoAxesCombined,
  ScanSearch,
  Wallet,
  Plus,
} from "lucide-react";
import { OrionReveal } from "@/components/layout/OrionReveal";
import { Aperture, HomeMenu } from "@/components/layout/Aperture";
import "./entrance.css";

const chapters = [
  [
    ScanSearch,
    "Find the companies worth a closer look.",
    "Start with a sector, a name, or a question. Screen Indian equities by price and volume, then read the company’s financial statements alongside dated news and filings.",
  ],
  [
    ChartNoAxesCombined,
    "See what changed, session by session.",
    "Pin a trading day and inspect its price and volume. Compare up to five companies over the same dates, then save your group for the next review.",
  ],
  [
    Wallet,
    "Rehearse the decision.",
    "Choose your limits, review a paper order at the latest available close, and follow the position in a portfolio stored in this browser. No money changes hands.",
  ],
] as const;
const questions = [
  [
    "Can I start without an account?",
    "Yes. Open the terminal as a guest. Watchlists, notes and paper trades are stored in this browser. Clearing site data removes those records.",
  ],
  [
    "Where does the market data come from?",
    "ORION uses dated, unadjusted BSE daily prices from Alpha Vantage. Each company shows its latest available session. Reports come from Screener.in, and news links back to the original publishers.",
  ],
  [
    "Does ORION send orders to a broker?",
    "No. Every trade is a paper exercise using a daily close. Real orders, automatic exits and live execution are unavailable.",
  ],
  [
    "What happens to my research?",
    "Notes and imported statement checks stay on your device. Optional voice input can use your browser’s speech provider. If you explicitly choose Gemini, only your question and prior topic labels are sent.",
  ],
];
export default function LandingPage() {
  return (
    <>
      <OrionReveal />
      <main id="main-content" className="orion-front">
        <div className="opening" id="start">
          <header className="front-bar">
            <a className="signature" href="#start">
              <i aria-hidden="true" />
              ORION
            </a>
            <nav aria-label="Explore ORION">
              <a href="#workspace">Workspace</a>
              <a href="#approach">Approach</a>
              <a href="#questions">FAQ</a>
            </nav>
            <Link prefetch={false} href="/terminal" className="open-link">
              Open terminal <ArrowUpRight size={16} />
            </Link>
            <HomeMenu />
          </header>
          <section className="hero-copy">
            <div className="pitch">
              <p className="overline">
                <i />
                Indian equity research
              </p>
              <h1>
                Read the market.
                <br />
                <em>Trade the idea.</em>
              </h1>
              <p className="lead">
                Research Indian companies, compare their performance and
                practise a trade before you risk a rupee.
              </p>
              <div className="hero-actions">
                <Link href="/terminal" className="front-cta" prefetch={false}>
                  Enter ORION <ArrowUpRight size={19} />
                </Link>
                <a href="#workspace">
                  Explore the workspace <ArrowDown size={15} />
                </a>
              </div>
            </div>
            <Aperture />
          </section>
          <div className="opening-foot">
            <span>
              Guest access <i /> No sign-up required
            </span>
            <span>Paper trading only</span>
          </div>
        </div>
        <section className="front-section tour" id="workspace">
          <div className="tour-label">
            <p className="overline">The workspace</p>
            <h2>
              From a question
              <br />
              to a <em>decision.</em>
            </h2>
          </div>
          <div className="chapters">
            {chapters.map(([Icon, title, body], i) => (
              <article key={title}>
                <span>
                  <Icon size={24} strokeWidth={1.45} /> 0{i + 1}
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="principles" id="approach">
          <svg
            className="engraving"
            aria-hidden="true"
            viewBox="0 0 600 600"
            fill="none"
          >
            <defs>
              <linearGradient id="copper-light" x1="0" y1="1" x2="1" y2="0">
                <stop stopColor="#8f6251" />
                <stop offset=".48" stopColor="#ffcf98" />
                <stop offset="1" stopColor="#ad7861" />
              </linearGradient>
            </defs>
            {Array.from({ length: 64 }, (_, i) => (
              <ellipse
                key={i}
                cx="300"
                cy="300"
                rx="246"
                ry={114 + i * 0.87}
                stroke="url(#copper-light)"
                strokeWidth=".86"
                transform={"rotate(" + (i * 2.24 - 98) + " 300 300)"}
              />
            ))}
          </svg>
          <div className="front-section">
            <p className="overline">Our approach</p>
            <h2>
              Know the source.
              <br />
              <em>Keep the controls.</em>
            </h2>
            <p>
              Every price has a trading date. Every headline leads back to its
              publisher. Every paper order waits for your confirmation.
            </p>
            <Link prefetch={false} href="/telemetry" className="open-link">
              See data coverage <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
        <section id="questions" className="front-section questions">
          <h2>
            Before you <em>begin.</em>
          </h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={18} aria-hidden="true" />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <footer className="front-section">
          <a className="signature" href="#start">
            <i aria-hidden="true" />
            ORION
          </a>
          <small>For research and practice only. No investment advice.</small>
          <Link prefetch={false} href="/terminal">
            Open workspace <ArrowUpRight size={16} />
          </Link>
        </footer>
      </main>
    </>
  );
}
