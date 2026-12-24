'use client';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
const candles = [[94,75,103,64],[75,82,88,62],[82,65,89,52],[65,54,74,43],[54,70,78,42],[70,44,76,35],[44,52,60,32],[52,38,63,25],[38,23,48,15],[23,34,40,13],[34,21,46,12],[21,16,31,8],[16,27,31,8],[27,18,35,7]];
export function TerminalMockup() {
 return <div className="orion-panel min-w-0 overflow-hidden" aria-label="Illustrative ORION terminal preview">
  <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3"><div className="flex items-center gap-2"><span className="orion-brand grid size-7 place-items-center rounded-lg text-sm font-bold">O</span><span className="text-sm font-medium">Terminal preview</span></div><span className="rounded-full border border-[var(--line)] px-2 py-1 text-[11px] text-[var(--ink-muted)]">Simulated data</span></div>
  <div className="p-4 sm:p-6">
   <div className="flex flex-wrap items-baseline justify-between gap-3"><div><p className="font-mono text-xs text-[var(--ink-faint)]">RELI · NSE</p><p className="mt-1 text-2xl font-semibold tabular-nums">₹1,288.50</p></div><span className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-sm text-[var(--success)]">+0.81%</span></div>
   <div className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3"><svg viewBox="0 0 400 184" role="img" aria-label="Sample rising candlestick chart" className="w-full h-auto">
    {[24,60,96,132,168].map(y=><line key={y} x1="10" x2="365" y1={y} y2={y} stroke="var(--line)"/>)}
    {candles.map(([open,close,low,high],i)=>{const x=24+i*25,up=close<open,c=up?'var(--success)':'var(--danger)';return <g key={i}><line x1={x} x2={x} y1={high+24} y2={low+24} stroke={c} strokeWidth="1.5"/><rect x={x-5} y={Math.min(open,close)+24} width="10" height={Math.max(2,Math.abs(open-close))} rx="1.5" fill={c}/><rect x={x-5} y={166-((i*7)%24+8)} width="10" height={(i*7)%24+8} rx="1" fill={c} opacity=".25"/></g>})}
    <path d="M16 113 Q94 105 126 87 T235 53 T358 48" fill="none" stroke="var(--accent)" strokeWidth="1.7" strokeDasharray="5 4"/>
    <text x="367" y="30" fontSize="9" fill="var(--ink-faint)">1300</text><text x="367" y="100" fontSize="9" fill="var(--ink-faint)">1275</text><text x="367" y="168" fontSize="9" fill="var(--ink-faint)">1250</text>
   </svg></div>
   <div className="mt-4 grid grid-cols-2 gap-3">{[['Paper portfolio','₹10,00,000'],['Order mode','Simulated'],['Instrument','NSE / BSE'],['Workspace','Chart + research']].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-[var(--line)] p-3"><p className="text-xs text-[var(--ink-faint)]">{label}</p><p className="mt-1 text-sm font-medium break-words">{value}</p></div>)}</div>
   <Link href="/terminal" className="mt-4 flex items-center justify-between gap-2 text-sm font-medium text-[var(--accent)]">Try the interactive terminal <ArrowUpRight size={16}/></Link>
  </div>
 </div>
}
