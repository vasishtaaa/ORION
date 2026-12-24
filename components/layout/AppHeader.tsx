'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { KeyboardShortcutsModal } from '@/components/ui/KeyboardShortcutsModal';
import { NotificationCenter } from '@/components/ui/NotificationCenter';
import { toggleAudio, isAudioEnabled, audio } from '@/lib/audio';
import { BASE_PRICES } from '@/lib/websocket';
import { BarChart2, Activity, Brain, Newspaper, Cpu, ChevronDown, Compass, TrendingUp, Calendar, Clock, Star, LayoutDashboard, Menu, X, Search, Sun, Moon, Radio, Volume2, VolumeX, HelpCircle } from 'lucide-react';

const links = [
  {label:'Terminal',href:'/terminal',icon:BarChart2},
  {label:'Screener',href:'/screener',icon:Activity},
  {label:'Analyst',href:'/analyst',icon:Brain},
  {label:'News',href:'/news',icon:Newspaper},
  {label:'Telemetry',href:'/telemetry',icon:Cpu},
];
const markets = [
  {label:'Overview dashboard',href:'/dashboard',icon:LayoutDashboard},
  {label:'Market overview',href:'/markets',icon:Activity},
  {label:'Stocks',href:'/stocks',icon:BarChart2},
  {label:'Market movers',href:'/movers',icon:TrendingUp},
  {label:'Sector analysis',href:'/sectors',icon:Compass},
  {label:'Corporate earnings',href:'/earnings',icon:Calendar},
  {label:'Economic events',href:'/economic-events',icon:Clock},
  {label:'My watchlist',href:'/watchlist',icon:Star},
];
interface AppHeaderProps {
  wsStatus:'connecting'|'connected'|'disconnected';
  activeTicker?:string;
  currentPath?:string;
  onTickerSelect?:(ticker:string)=>void;
}
export default function AppHeader({wsStatus,currentPath='/',onTickerSelect}:AppHeaderProps){
  const router=useRouter();
  const {info,success}=useToast();
  const [menu,setMenu]=useState(false);
  const [marketOpen,setMarketOpen]=useState(false);
  const [searchOpen,setSearchOpen]=useState(false);
  const [shortcuts,setShortcuts]=useState(false);
  const [theme,setTheme]=useState<'dark'|'light'>('dark');
  const [audioActive,setAudioActive]=useState(false);
  const [pulseActive,setPulseActive]=useState(false);
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const searchDialog=useRef<HTMLDialogElement>(null);
  const searchInput=useRef<HTMLInputElement>(null);
  const marketRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    setTheme(document.documentElement.dataset.theme==='light'?'light':'dark');
    setAudioActive(isAudioEnabled());
    setPulseActive(audio.isPulseRunning());
    const handler=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(v=>!v);return;}
      if(e.key==='Escape'){setMenu(false);setMarketOpen(false);setSearchOpen(false);}
      if(e.key==='?'&&!['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)){e.preventDefault();setShortcuts(v=>!v);}
    };
    window.addEventListener('keydown',handler);
    return()=>window.removeEventListener('keydown',handler);
  },[]);
  useEffect(()=>{
    const el=searchDialog.current;
    if(!el)return;
    if(searchOpen&&!el.open){el.showModal();searchInput.current?.focus();}
    if(!searchOpen&&el.open)el.close();
  },[searchOpen]);
  useEffect(()=>{
    if(!marketOpen)return;
    const close=(e:PointerEvent)=>{if(!marketRef.current?.contains(e.target as Node))setMarketOpen(false)};
    document.addEventListener('pointerdown',close);
    return()=>document.removeEventListener('pointerdown',close);
  },[marketOpen]);
  function changeTheme(){
    const next=theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem('orion_theme',next)}catch{}
    setTheme(next);
  }
  const openSearch=()=>{setMenu(false);setError('');setSearchOpen(true)};
  function selectTicker(value:string){
    const clean=value.trim().toUpperCase();
    const formatted=(clean==='RELIANCE'?'RELI_NSE':clean.includes('_')?clean:clean+'_NSE');
    if(!BASE_PRICES[formatted]){setError('Choose a supported NSE/BSE ticker from the list.');return;}
    onTickerSelect?.(formatted);
    try{localStorage.setItem('orion_active_ticker',formatted)}catch{}
    setSearchOpen(false);setQuery('');setError('');
    success('Selected '+formatted);
    if(currentPath!=='/terminal')router.push('/terminal');
  }
  function toggleSound(){const next=toggleAudio();setAudioActive(next);info(next?'Acoustic audio enabled':'Acoustic audio muted')}
  function togglePulse(){const next=audio.togglePulse();setPulseActive(next);info(next?'Market pulse enabled':'Market pulse muted')}
  const navLink=({label,href,icon:Icon}:typeof links[number])=><Link key={href} href={href} className="orion-nav-link" aria-current={currentPath===href?'page':undefined} onClick={()=>{setMenu(false);setMarketOpen(false)}}><Icon size={17} aria-hidden="true"/>{label}</Link>;
  return <>
    <header className="sticky top-0 z-40 w-full bg-[var(--bg)] border-b border-[var(--line)]">
      <div className="mx-auto max-w-[1720px] min-w-0 flex items-center justify-between gap-2 px-3 sm:px-6 py-2">
        <Link href="/" aria-label="ORION home" className="flex items-center gap-2 shrink-0">
          <span className="orion-brand grid size-10 place-items-center rounded-[.85rem] font-semibold text-xl">O</span><span className="hidden min-[380px]:inline text-base font-semibold tracking-tight">ORION</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden min-[1440px]:flex items-center gap-1">
          {links.map(navLink)}
          <div className="relative" ref={marketRef}>
            <button type="button" className="orion-nav-link" onClick={()=>setMarketOpen(v=>!v)} aria-expanded={marketOpen} aria-controls="orion-market-menu">Markets <ChevronDown size={16}/></button>
            {marketOpen&&<div id="orion-market-menu" className="orion-panel absolute top-full right-0 mt-2 w-64 p-2 grid gap-1">{markets.map(navLink)}</div>}
          </div>
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <button className="orion-icon-button" aria-label="Search ticker" title="Search ticker (Ctrl/⌘ K)" onClick={openSearch}><Search size={19}/></button>
          <button className="orion-icon-button" aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'} onClick={changeTheme} title="Switch color theme">{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
          <div className="hidden sm:block"><NotificationCenter/></div>
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Toggle audio" aria-pressed={audioActive} onClick={toggleSound}>{audioActive?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Toggle market pulse" aria-pressed={pulseActive} onClick={togglePulse}><Radio size={18}/></button>
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Keyboard shortcuts" onClick={()=>setShortcuts(true)}><HelpCircle size={18}/></button>
          <button className="orion-icon-button min-[1440px]:hidden" aria-expanded={menu} aria-controls="orion-mobile-menu" aria-label={menu?'Close navigation':'Open navigation'} onClick={()=>setMenu(v=>!v)}>{menu?<X size={22}/>:<Menu size={22}/>}</button>
          <span className="orion-status hidden md:inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs whitespace-nowrap"><span className="size-2 rounded-full" style={{background:wsStatus==='connected'?'var(--success)':'var(--accent)'}}/>{wsStatus==='connected'?'Live stream':wsStatus==='connecting'?'Connecting':'Demo mode'}</span>
        </div>
      </div>
      {menu&&<nav id="orion-mobile-menu" aria-label="Workspace navigation" className="min-[1440px]:hidden mx-auto max-h-[70dvh] overflow-y-auto border-t border-[var(--line)] p-3 sm:p-5">
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 gap-1">{links.map(navLink)}{markets.map(navLink)}</div>
        <div className="mt-3 border-t border-[var(--line)] pt-3 flex flex-wrap gap-2">
          <button type="button" className="orion-secondary" aria-label="Toggle audio" aria-pressed={audioActive} onClick={toggleSound}>{audioActive?<Volume2 size={17}/>:<VolumeX size={17}/>} Audio</button>
          <button type="button" className="orion-secondary" aria-pressed={pulseActive} onClick={togglePulse}><Radio size={17}/> Pulse</button>
          <button type="button" className="orion-secondary" onClick={()=>{setMenu(false);setShortcuts(true)}}><HelpCircle size={17}/> Shortcuts</button>
          <div className="sm:hidden"><NotificationCenter/></div>
        </div>
      </nav>}
      {wsStatus!=='connected'&&<p className="orion-demo-bar" role="status"><strong>Demo mode.</strong> Prices and signals are simulated. No real trades.</p>}
    </header>
    <dialog ref={searchDialog} aria-labelledby="orion-search-title" onClose={()=>setSearchOpen(false)} onCancel={()=>setSearchOpen(false)} onClick={e=>{if(e.target===e.currentTarget)setSearchOpen(false)}} className="orion-panel fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg max-h-[85dvh] overflow-y-auto p-0 text-[var(--ink)] backdrop:bg-black/60">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2"><h2 id="orion-search-title" className="text-lg font-semibold">Find a ticker</h2><button className="orion-icon-button" aria-label="Close search" onClick={()=>setSearchOpen(false)}><X size={20}/></button></div>
        <form onSubmit={e=>{e.preventDefault();selectTicker(query)}} className="flex gap-2">
          <input ref={searchInput} value={query} onChange={e=>{setQuery(e.target.value);setError('')}} placeholder="TCS, RELI, INFY..." aria-label="Ticker symbol" className="min-w-0 flex-1 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm"/>
          <button type="submit" className="orion-primary">Open</button>
        </form>
        {error&&<p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 max-h-[40dvh] overflow-y-auto">
          {Object.entries(BASE_PRICES).filter(([symbol,item])=>!query||symbol.includes(query.toUpperCase())||item.name.toUpperCase().includes(query.toUpperCase())).map(([symbol,item])=><button key={symbol} className="text-left rounded-lg border border-[var(--line)] hover:border-[var(--accent)] p-3" onClick={()=>selectTicker(symbol)}><span className="block text-sm font-semibold">{symbol}</span><span className="block text-xs text-[var(--ink-faint)]">{item.name}</span></button>)}
        </div>
      </div>
    </dialog>
    <KeyboardShortcutsModal isOpen={shortcuts} onClose={()=>setShortcuts(false)}/>
  </>
}
