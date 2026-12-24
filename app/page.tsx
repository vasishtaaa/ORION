'use client';
import Link from 'next/link';
import { ArrowRight, BarChart3, Brain, ShieldCheck, Activity } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import {QuoteDisclosure} from '@/components/ui/QuoteDisclosure';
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
  const {status, activeTicker, selectTicker, snapshot }=useVortexSocket();
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <AppHeader wsStatus={status} dataSource={snapshot?.source} updatedAt={snapshot?.updatedAt} activeTicker={activeTicker} currentPath="/" onTickerSelect={selectTicker}/>
      <main id="main-content" className="w-full">
      <QuoteDisclosure source={snapshot?.source} updatedAt={snapshot?.updatedAt} status={status}/>
        <section className="landing-hero orion-landing-hero relative isolate px-4 sm:px-8">
          <div className="landing-grid absolute inset-0 -z-10 pointer-events-none"/><div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[.85fr_1.15fr] lg:gap-12">
            <div className="min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 text-sm text-[var(--accent)]"><span className="h-2 w-2 rounded-full bg-[var(--accent)]"/> Market research · Paper trading</div>
              <h1 className="orion-hero-heading text-[clamp(2.75rem,6vw,5.5rem)]">Read the market.<br/><span className="text-[var(--accent)]">Trade the idea.</span></h1>
              <p className="max-w-lg text-base sm:text-lg leading-relaxed text-[var(--ink-muted)]">A research terminal for curious traders. Track every simulated price movement, compare NSE and BSE instruments, and test a strategy before risking a rupee.</p>
              <div className="flex flex-wrap gap-3"><Link href="/terminal" className="orion-primary">Open terminal <ArrowRight size={18}/></Link><Link href="/screener" className="orion-secondary">Explore markets</Link></div>
              <p className="flex items-start gap-2 text-sm text-[var(--ink-faint)]"><ShieldCheck size={18} className="mt-0.5 shrink-0"/> This public demo uses simulated market data. No real trades or financial advice.</p>
            </div>
            <TerminalMockup snapshot={snapshot}/>
          </div>
        </section>
        <div className="border-y border-[var(--line)] bg-[var(--surface-muted)]"><MarketRibbon items={snapshot.screener}/></div>
        <section className="landing-section orion-scroll-section px-4 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl"><p className="text-sm text-[var(--accent)]">The workspace</p><h2 className="orion-hero-heading mt-3 text-3xl sm:text-5xl">One desk. Three ways to explore.</h2><p className="mt-4 text-[var(--ink-muted)]">Follow the same workflow used in the terminal: discover, analyze, simulate and review.</p></div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">{workspaces.map(({href,number,title,text,icon:Icon})=><Link key={href} href={href} className="orion-panel orion-feature group flex flex-col p-6 transition-colors hover:border-[var(--accent)]"><div className="flex items-center justify-between text-[var(--ink-faint)]"><span className="font-mono text-sm">{number}</span><Icon size={22}/></div><h3 className="mt-9 text-xl font-semibold">{title}</h3><p className="mt-3 flex-1 leading-relaxed text-[var(--ink-muted)]">{text}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">Open workspace <ArrowRight size={16}/></span></Link>)}</div>
          </div>
        </section>
        <section className="orion-scroll-section px-4 sm:px-8 pb-16"><div className="mx-auto max-w-7xl grid gap-6 lg:grid-cols-[.8fr_1.2fr] items-start"><div><p className="text-sm text-[var(--accent)]">Research in motion</p><h2 className="orion-hero-heading mt-3 text-3xl sm:text-5xl">A view beyond the last price.</h2><p className="mt-4 text-[var(--ink-muted)]">Track momentum and market breadth as the simulation updates. Select a workspace to inspect its signals and practice your next move.</p><Link href="/dashboard" className="orion-secondary mt-6">Open market dashboard <ArrowRight size={18}/></Link></div><div className="orion-panel p-4 sm:p-6"><div className="flex justify-between gap-3 border-b border-[var(--line)] pb-4"><h3 className="font-semibold">Market breadth</h3><span className="orion-chip">Simulated</span></div><div className="mt-6 grid grid-cols-2 gap-4"><div><p className="text-sm text-[var(--ink-muted)]">Advancing instruments</p><p className="font-mono text-3xl text-[var(--success)]">{snapshot.screener.filter(s=>s.change_pct>=0).length}</p></div><div><p className="text-sm text-[var(--ink-muted)]">Declining instruments</p><p className="font-mono text-3xl text-[var(--danger)]">{snapshot.screener.filter(s=>s.change_pct<0).length}</p></div></div><div className="mt-5 flex h-3 overflow-hidden rounded-full bg-[var(--danger)]"><div className="bg-[var(--success)]" style={{width:(100*snapshot.screener.filter(s=>s.change_pct>=0).length/Math.max(1,snapshot.screener.length))+'%'}}/></div><p className="mt-5 text-xs text-[var(--ink-faint)]">Synthetic data only. For official market prices, see <a className="underline" href="https://www.nseindia.com/" target="_blank" rel="noopener noreferrer">NSE India</a>.</p></div></div></section>
        <section className="orion-scroll-section px-4 sm:px-8 pb-16"><div className="orion-panel mx-auto max-w-7xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6"><div className="max-w-2xl"><h2 className="orion-hero-heading text-3xl sm:text-4xl">Build confidence without placing real orders.</h2><p className="mt-3 text-[var(--ink-muted)]">Paper trading lets you test your ideas with a fictional portfolio and inspect the outcome.</p></div><Link href="/terminal" className="orion-primary shrink-0">Launch ORION <ArrowRight size={18}/></Link></div></section>
      </main><Footer/>
    </div>
  );
}
