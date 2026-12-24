'use client';
import Link from 'next/link';
import type {ScreenerItem} from '@/lib/types';
export function MarketRibbon({items}:{items:ScreenerItem[]}){
 return <div className="orion-ribbon" aria-label="Simulated quote strip"><div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto px-4 py-4 sm:px-8">
 <span className="shrink-0 text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">Quote board</span>
 {items.filter(s=>s.ticker.endsWith('_NSE')).slice(0,12).map(s=><Link href="/screener" key={s.ticker} className="shrink-0 min-w-[8rem] border-l border-[var(--line)] pl-4 text-xs"><span className="block text-[var(--ink-muted)]">{s.ticker.split('_')[0]}</span><span className="font-mono font-semibold" data-quote={s.ticker} data-price={s.price.toFixed(2)}>₹{s.price.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</span> <span className={s.change_pct>=0?'text-[var(--success)]':'text-[var(--danger)]'}>{s.change_pct>0?'+':''}{s.change_pct.toFixed(2)}%</span></Link>)}
 </div></div>
}