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
import { HomeMenu } from "@/components/layout/Aperture";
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
    "Practise a trade.",
    "Set your limits and review a paper trade at the latest daily close. To test an idea against earlier sessions, replay historical prices in the playground. Leaving the playground clears the simulation.",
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
    "No. Standard paper trades use the latest daily close. Live paper trading is separate and requires Upstox authentication, a verified open market and a fresh quote. Neither mode sends real orders.",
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
            <Link prefetch={false} href="/login" className="open-link">
              Sign in <ArrowUpRight size={16} />
            </Link>
            <HomeMenu />
          </header>
          <section className="hero-copy">
            <div className="pitch">
              <p className="overline">Indian equity research</p>
              <h1>
                Read the market<span>.</span>
              </h1>
              <p className="lead">
                Compare Indian companies, explore their financials and practise
                trades without risking a rupee.
              </p>
              <div className="hero-actions">
                <Link href="/terminal" className="front-cta" prefetch={false}>
                  Enter ORION <ArrowUpRight size={19} />
                </Link>
                <a href="#workspace">
                  Explore <ArrowDown size={15} />
                </a>
              </div>
            </div>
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
            <h2>Choose your workspace</h2>
          </div>
          <div className="chapters">
            {chapters.map(([Icon, title, body], i) => (
              <article key={title}>
                <span>
                  <Icon size={24} strokeWidth={1.45} /> 0{i + 1}
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
                <Link
                  prefetch={false}
                  href={["/screener", "/terminal", "/playground"][i]}
                  className="open-link"
                >
                  {["Screen stocks", "Inspect charts", "Open playground"][i]}{" "}
                  <ArrowUpRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="principles" id="approach">
          <div className="front-section coverage">
            <div>
              <p className="overline">Our approach</p>
              <h2>
                What powers
                <br />
                <em>your research?</em>
              </h2>
              <Link prefetch={false} href="/telemetry" className="open-link">
                See data coverage <ArrowUpRight size={17} />
              </Link>
            </div>
            <dl>
              <dt>
                Listings <span>BSE + NSE</span>
              </dt>
              <dd>
                Search the exchanges’ equity directories, including NSE SME
                listings, by company, symbol or ISIN.
              </dd>
              <dt>
                Daily charts <span>Alpha Vantage</span>
              </dt>
              <dd>
                Compare dated BSE closes for the 12 companies with price
                history. Check their financial statements from Screener.in.
              </dd>
              <dt>
                Trading practice <span>Paper only</span>
              </dt>
              <dd>
                Replay past sessions in the playground. With Upstox connected,
                practise at a verified fresh price during an open session. No
                order goes to a broker.
              </dd>
            </dl>
          </div>
        </section>
        <section id="questions" className="front-section questions">
          <h2>FAQ</h2>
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
