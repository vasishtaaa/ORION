'use client';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import {useRef} from 'react';
import type {VortexSnapshot} from '@/lib/types';
export function TerminalMockup({snapshot}:{snapshot:VortexSnapshot}){
 const ref=useRef<HTMLDivElement>(null);
 const data=snapshot.candles.slice(-26),low=Math.min(...data.map(c=>c.l)),high=Math.max(...data.map(c=>c.h)),span=high-low||1;
 const y=(p:number)=>18+(high-p)/span*132;
 const color=snapshot.change_pct>=0?'var(--success)':'var(--danger)';
 return <div ref={ref} className="orion-panel orion-hero-terminal min-w-0 overflow-hidden" aria-label="ORION terminal preview" onPointerMove={e=>{if(!window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches)return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--px',((e.clientX-r.left)/r.width*100)+'%');e.currentTarget.style.setProperty('--py',((e.clientY-r.top)/r.height*100)+'%');}} onPointerLeave={()=>{ref.current?.style.removeProperty('--px');ref.current?.style.removeProperty('--py');}}>
 <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3"><div className="flex items-center gap-2"><span className="orion-brand grid size-7 place-items-center rounded-lg text-sm font-bold">O</span><span className="text-sm font-medium">Market terminal</span></div><span className="orion-chip">{snapshot.source==='engine'?'Engine':'SIMULATION'}</span></div>
 <div className="p-4 sm:p-6">
 <div className="flex flex-wrap items-baseline justify-between gap-3"><div><p className="font-mono text-xs text-[var(--ink-faint)]">{snapshot.ticker.replace('_',' · ')}</p><p className="mt-1 text-3xl font-semibold font-mono tabular-nums" data-testid="hero-quote" data-ticker={snapshot.ticker} data-price={snapshot.mid.toFixed(2)}>₹{snapshot.mid.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</p></div><span className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-sm" style={{color}}>{snapshot.change_pct>=0?'+':''}{snapshot.change_pct.toFixed(2)}%</span></div>
 <div className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3"><svg viewBox="0 0 450 198" role="img" aria-label="Candlestick chart of simulated quotes" className="w-full h-auto">
 {[18,51,84,117,150].map(yy=><line key={yy} x1="8" x2="388" y1={yy} y2={yy} stroke="var(--line)"/>)}
 {data.map((c,i)=>{const x=12+i*(370/Math.max(1,data.length-1));const col=c.c>=c.o?'var(--success)':'var(--danger)';return <g key={i}><line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth="1.2"/><rect x={x-4} y={Math.min(y(c.o),y(c.c))} width="8" height={Math.max(2,Math.abs(y(c.o)-y(c.c)))} fill={col}/><rect x={x-4} y={194-Math.min(30,(c.v||1000)/2000)} width="8" height={Math.min(30,(c.v||1000)/2000)} fill={col} opacity=".35"/></g>})}
 <line x1="8" x2="388" y1={y(snapshot.mid)} y2={y(snapshot.mid)} stroke="var(--accent)" strokeDasharray="4 4"/>
 {[0,.5,1].map(t=><text key={t} x="395" y={y(low+t*span)+3} fontSize="9" fill="var(--ink-faint)">{(low+t*span).toFixed(0)}</text>)}
 </svg></div>
 <div className="mt-4 grid grid-cols-2 gap-3">{[['Bid','₹'+snapshot.bid.toFixed(2)],['Ask','₹'+snapshot.ask.toFixed(2)],['Paper capital','₹10,00,000'],['Orders','Simulation only']].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-[var(--line)] p-3"><p className="text-xs text-[var(--ink-faint)]">{label}</p><p className="mt-1 text-sm font-medium font-mono break-words">{value}</p></div>)}</div>
 <Link href="/terminal" className="mt-4 flex items-center justify-between gap-2 text-sm font-medium text-[var(--accent)]">Explore the interactive terminal <ArrowUpRight size={16}/></Link></div></div>
}