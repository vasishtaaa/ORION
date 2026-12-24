'use client';
import Link from 'next/link';
import { ArrowRight, BarChart3, Brain, ShieldCheck, Activity } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import { Footer } from '@/components/landing/Footer';
import { MarketRibbon } from '@/components/landing/MarketRibbon';
import { TerminalMockup } from '@/components/landing/TerminalMockup';
import { useVortexSocket } from '@/lib/websocket';

const workspaces = [
  { href:'/terminal', number:'01', title:'Trading workspace', text:'Explore candlestick charts, order books and indicators. Place simulated orders without risking real money.', icon:BarChart3 },
  { href:'/screener', number:'02', title:'Market screener', text:'Compare equities by momentum, price movement and quantitative signals.', icon:Activity },
  { href:'/analyst', number:'03', title:'Research desk', text:'Explore rule-based explanations of technical indicators and risk scenarios.', icon:Brain },
];
export default function LandingPage() {
  const {status, activeTicker, selectTicker}=useVortexSocket();
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <AppHeader wsStatus={status} activeTicker={activeTicker} currentPath="/" onTickerSelect={selectTicker}/>
      <main id="main-content" className="w-full">
        <section className="landing-hero px-4 sm:px-8">
          <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[.85fr_1.15fr] lg:gap-12">
            <div className="min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 text-sm text-[var(--accent)]"><span className="h-2 w-2 rounded-full bg-[var(--accent)]"/> Market research · Paper trading</div>
              <h1 className="orion-hero-heading text-[clamp(2.75rem,6vw,5.5rem)]">See the signal.<br/><span className="text-[var(--accent)]">Move with clarity.</span></h1>
              <p className="max-w-lg text-base sm:text-lg leading-relaxed text-[var(--ink-muted)]">Study Indian equities, explore technical indicators and practice trading in one thoughtfully organized workspace.</p>
              <div className="flex flex-wrap gap-3"><Link href="/terminal" className="orion-primary">Open terminal <ArrowRight size={18}/></Link><Link href="/screener" className="orion-secondary">Explore markets</Link></div>
              <p className="flex items-start gap-2 text-sm text-[var(--ink-faint)]"><ShieldCheck size={18} className="mt-0.5 shrink-0"/> This public demo uses simulated market data. No real trades or financial advice.</p>
            </div>
            <TerminalMockup/>
          </div>
        </section>
        <div className="border-y border-[var(--line)] bg-[var(--surface-muted)]"><MarketRibbon/></div>
        <section className="landing-section px-4 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl"><p className="text-sm text-[var(--accent)]">The workspace</p><h2 className="orion-hero-heading mt-3 text-3xl sm:text-5xl">One desk. Three ways to explore.</h2><p className="mt-4 text-[var(--ink-muted)]">Follow the same workflow used in the terminal: discover, analyze, simulate and review.</p></div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">{workspaces.map(({href,number,title,text,icon:Icon})=><Link key={href} href={href} className="orion-panel group flex flex-col p-6 transition-colors hover:border-[var(--accent)]"><div className="flex items-center justify-between text-[var(--ink-faint)]"><span className="font-mono text-sm">{number}</span><Icon size={22}/></div><h3 className="mt-9 text-xl font-semibold">{title}</h3><p className="mt-3 flex-1 leading-relaxed text-[var(--ink-muted)]">{text}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">Open workspace <ArrowRight size={16}/></span></Link>)}</div>
          </div>
        </section>
        <section className="px-4 sm:px-8 pb-16"><div className="orion-panel mx-auto max-w-7xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6"><div className="max-w-2xl"><h2 className="orion-hero-heading text-3xl sm:text-4xl">Build confidence without placing real orders.</h2><p className="mt-3 text-[var(--ink-muted)]">Paper trading lets you test your ideas with a fictional portfolio and inspect the outcome.</p></div><Link href="/terminal" className="orion-primary shrink-0">Launch ORION <ArrowRight size={18}/></Link></div></section>
      </main><Footer/>
    </div>
  );
}
