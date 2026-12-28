'use client';
import {BrandMark} from '@/components/ui/BrandMark';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {createPortal} from 'react-dom';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { KeyboardShortcutsModal } from '@/components/ui/KeyboardShortcutsModal';
import {Modal} from '@/components/ui/Modal';
import {LiquidLens} from '@/components/ui/LiquidLens';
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
  dataSource?:'demo'|'engine';
  updatedAt?:number|null;
  voiceControl?:React.ReactNode;
  activeTicker?:string;
  currentPath?:string;
  onTickerSelect?:(ticker:string)=>void;
}
export default function AppHeader({voiceControl,currentPath='/',onTickerSelect}:AppHeaderProps){
  const router=useRouter();
  const {info,success}=useToast();
  const [menu,setMenu]=useState(false);
  const [marketOpen,setMarketOpen]=useState(false);
  const [marketPosition,setMarketPosition]=useState<{left:number;top:number}|null>(null);
  const [searchOpen,setSearchOpen]=useState(false);
  const [shortcuts,setShortcuts]=useState(false);
  const [theme,setTheme]=useState<'dark'|'light'>('dark');
  const [audioActive,setAudioActive]=useState(false);
  const [pulseActive,setPulseActive]=useState(false);
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const marketRef=useRef<HTMLDivElement>(null);
  const marketButton=useRef<HTMLButtonElement>(null);
  const marketPopover=useRef<HTMLDivElement>(null);
  const menuRef=useRef<HTMLElement>(null);
  const menuTrigger=useRef<HTMLButtonElement>(null);
  const headerRef=useRef<HTMLElement>(null);
  useEffect(()=>{
    const header=headerRef.current;if(!header)return;
    const root=document.documentElement;
    let compact=false,scrolling=false,frame=0,idle:ReturnType<typeof setTimeout>|undefined,last=-1;
    // Use the first 180px of scroll for the entire morph, not a binary
    // width jump. Quantisation avoids rewriting styles outside that range.
    const apply=()=>{
      frame=0;
      const progress=Math.round(Math.max(0,Math.min(1,window.scrollY/180))*1000)/1000;
      if(progress!==last){last=progress;header.style.setProperty('--island-progress',String(progress));}
      const next=progress>=.72;
      if(next!==compact){compact=next;header.dataset.compact=String(compact);}
    };
    const getLens=()=>header.querySelector<HTMLElement>(':scope > .orion-real-lens');
    const settle=()=>{
      scrolling=false;header.dataset.scrolling='false';delete root.dataset.orionScrolling;
      const lens=getLens();
      if(lens){lens.style.removeProperty('-webkit-backdrop-filter');lens.style.removeProperty('backdrop-filter');const filter=lens.dataset.lensFilter;if(filter)lens.style.setProperty('backdrop-filter',filter);}
      window.dispatchEvent(new Event('orion-lens-settled'));
    };
    const onScroll=()=>{
      if(!scrolling){
        scrolling=true;header.dataset.scrolling='true';root.dataset.orionScrolling='true';
        const lens=getLens();lens?.style.setProperty('backdrop-filter','none','important');lens?.style.setProperty('-webkit-backdrop-filter','none','important');
      }
      if(!frame)frame=requestAnimationFrame(apply);
      if(idle)clearTimeout(idle);
      idle=setTimeout(settle,360);
    };
    window.addEventListener('scroll',onScroll,{passive:true});apply();
    return()=>{window.removeEventListener('scroll',onScroll);cancelAnimationFrame(frame);if(idle)clearTimeout(idle);delete root.dataset.orionScrolling;};
  },[]);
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
    if(!marketOpen)return;
    const close=(e:PointerEvent)=>{const node=e.target as Node;if(!marketRef.current?.contains(node)&&!marketPopover.current?.contains(node))setMarketOpen(false)};
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMarketOpen(false);marketButton.current?.focus();}};
    let pending=0;
    const place=()=>{pending=0;const anchor=marketButton.current,header=headerRef.current;if(!anchor||!header)return;
      if(!window.matchMedia('(min-width:1440px)').matches){setMarketOpen(false);return;}
      const a=anchor.getBoundingClientRect(),b=header.getBoundingClientRect(),width=Math.min(272,window.innerWidth-24);
      const top=Math.max(12,b.bottom+10),left=Math.max(12,Math.min(window.innerWidth-width-12,a.right-width));
      setMarketPosition(prev=>prev?.left===left&&prev.top===top?prev:{left,top});
    };
    const schedule=()=>{if(!pending)pending=requestAnimationFrame(place)};
    document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);
    window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
    const observer=new ResizeObserver(schedule);if(headerRef.current)observer.observe(headerRef.current);
    place();return()=>{observer.disconnect();document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);window.removeEventListener('resize',schedule);window.removeEventListener('scroll',schedule);cancelAnimationFrame(pending);};
  },[marketOpen]);
  useEffect(()=>{
    if(!menu)return;
    const close=(e:PointerEvent)=>{const target=e.target as Node;if(!menuRef.current?.contains(target)&&!menuTrigger.current?.contains(target))setMenu(false)};
    document.addEventListener('pointerdown',close);
    return()=>document.removeEventListener('pointerdown',close);
  },[menu]);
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
  const navLink=({label,href,icon:Icon}:typeof links[number])=><Link key={href} href={href} prefetch={false} className="orion-nav-link" aria-current={currentPath===href?'page':undefined} onClick={()=>{setMenu(false);setMarketOpen(false)}}><Icon size={17} aria-hidden="true"/>{label}</Link>;
  return <>
    <header className="orion-glass-header orion-refractive-header sticky z-40" data-glass ref={headerRef} data-compact="false" data-scrolling="false" data-island-expanded={menu||marketOpen?"true":"false"}>
      <LiquidLens/>
      <div className="orion-nav-row mx-auto min-w-0 flex items-center justify-between gap-2 px-3 sm:px-6 py-2">
        <Link href="/" prefetch={false} aria-label="ORION home" className="flex items-center gap-2 shrink-0">
          <BrandMark className="size-10 shrink-0"/><span className="hidden min-[380px]:inline text-base font-semibold tracking-tight">ORION</span>
        </Link>
        <nav aria-label="Main navigation" className="orion-main-links hidden min-[1440px]:flex items-center gap-1">
          {links.map(navLink)}
          <div className="relative" ref={marketRef}>
            <button ref={marketButton} type="button" className="orion-nav-link" onClick={()=>{setMenu(false);setMarketOpen(v=>!v)}} aria-expanded={marketOpen} aria-controls="orion-market-menu">Markets <ChevronDown size={16}/></button>
          </div>
        </nav>
        <div className="orion-nav-controls flex items-center gap-1 sm:gap-2">
          <button className="orion-icon-button" aria-label="Search ticker" title="Search ticker (Ctrl/⌘ K)" onClick={openSearch}><Search size={19}/></button>
          <button className="orion-icon-button" aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'} onClick={changeTheme} title="Switch color theme">{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
          <NotificationCenter/>
          {voiceControl}
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Toggle audio" aria-pressed={audioActive} onClick={toggleSound}>{audioActive?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Toggle market pulse" aria-pressed={pulseActive} onClick={togglePulse}><Radio size={18}/></button>
          <button className="orion-icon-button hidden xl:inline-flex" aria-label="Keyboard shortcuts" onClick={()=>setShortcuts(true)}><HelpCircle size={18}/></button>
          <button ref={menuTrigger} className="orion-icon-button" aria-expanded={menu} aria-controls="orion-mobile-menu" aria-label={menu?'Close navigation':'Open navigation'} onClick={()=>{setMarketOpen(false);setMenu(v=>!v)}}>{menu?<X size={22}/>:<Menu size={22}/>}</button>
        </div>
      </div>
      {menu&&<nav ref={menuRef} id="orion-mobile-menu" aria-label="Workspace navigation" className="orion-mobile-menu mx-auto overflow-y-auto border-t border-[var(--line)] p-3 sm:p-5">
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 gap-1">{links.map(navLink)}{markets.map(navLink)}</div>
        <div className="mt-3 border-t border-[var(--line)] pt-3 flex flex-wrap gap-2">
          <button type="button" className="orion-secondary" aria-label="Toggle audio" aria-pressed={audioActive} onClick={toggleSound}>{audioActive?<Volume2 size={17}/>:<VolumeX size={17}/>} Audio</button>
          <button type="button" className="orion-secondary" aria-pressed={pulseActive} onClick={togglePulse}><Radio size={17}/> Pulse</button>
          <button type="button" className="orion-secondary" onClick={()=>{setMenu(false);setShortcuts(true)}}><HelpCircle size={17}/> Shortcuts</button>
        </div>
      </nav>}
    </header>
    {marketOpen&&marketPosition&&typeof document!=='undefined'&&createPortal(<div ref={marketPopover} id="orion-market-menu" aria-label="Markets navigation" className="orion-market-popover orion-real-overlay" style={{left:marketPosition.left,top:marketPosition.top}}><LiquidLens/><nav className="relative grid gap-1 p-2" aria-label="Market destinations">{markets.map(navLink)}</nav></div>,document.body)}
    <Modal isOpen={searchOpen} onClose={()=>setSearchOpen(false)} title="Find a ticker" closeLabel="Close search"><div className="space-y-4">
        <form onSubmit={e=>{e.preventDefault();selectTicker(query)}} className="flex flex-wrap sm:flex-nowrap gap-2">
          <input value={query} onChange={e=>{setQuery(e.target.value);setError('')}} placeholder="TCS, RELI, INFY..." aria-label="Ticker symbol" className="min-w-0 basis-40 flex-1 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm"/>
          <button type="submit" className="orion-primary">Open</button>
        </form>
        {error&&<p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 max-h-[40dvh] overflow-y-auto">
          {Object.entries(BASE_PRICES).filter(([symbol,item])=>!query||symbol.includes(query.toUpperCase())||item.name.toUpperCase().includes(query.toUpperCase())).map(([symbol,item])=><button key={symbol} className="text-left rounded-lg border border-[var(--line)] hover:border-[var(--accent)] p-3" onClick={()=>selectTicker(symbol)}><span className="block text-sm font-semibold">{symbol}</span><span className="block text-xs text-[var(--ink-faint)]">{item.name}</span></button>)}
        </div>
      </div></Modal>
    <KeyboardShortcutsModal isOpen={shortcuts} onClose={()=>setShortcuts(false)}/>
  </>
}
