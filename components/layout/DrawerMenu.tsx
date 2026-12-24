'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Activity, Brain, LineChart, Newspaper, Gauge, Home, Search, ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import { useToast } from '@/components/ui/Toast';

interface DrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  currentPath?: string;
  activeTicker?: string;
  onTickerSelect?: (ticker: string) => void;
}

const MENU_ITEMS = [
  { href: '/', label: 'Overview', icon: <Home className="w-5 h-5" /> },
  { href: '/terminal', label: 'Terminal', icon: <Activity className="w-5 h-5" />, badge: 'LIVE' },
  { href: '/analyst', label: 'AI Analyst', icon: <Brain className="w-5 h-5" />, badge: 'GEMINI' },
  { href: '/screener', label: 'Screener', icon: <LineChart className="w-5 h-5" /> },
  { href: '/news', label: 'News Feed', icon: <Newspaper className="w-5 h-5" /> },
  { href: '/telemetry', label: 'Wire Telemetry', icon: <Gauge className="w-5 h-5" /> },
];

export function DrawerMenu({ isOpen, onClose, currentPath = '/', activeTicker, onTickerSelect }: DrawerMenuProps) {
  const router = useRouter();
  const { success } = useToast();
  const [search, setSearch] = useState('');

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    const clean = search.trim().toUpperCase();
    const formatted = clean.includes('_') ? clean : `${clean}_NSE`;
    if (onTickerSelect) onTickerSelect(formatted);
    if (typeof window !== 'undefined') localStorage.setItem('orion_active_ticker', formatted);
    setSearch('');
    onClose();
    success(`Switched active ticker to ${formatted}`);
    if (currentPath !== '/terminal') {
      router.push('/terminal');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Dark Blurred Backdrop */}
      <div
        className="fixed inset-0 bg-black/70  animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over Drawer Body */}
      <div className="relative z-10 w-full max-w-sm sm:max-w-md h-full bg-[var(--bg)] border-l border-[var(--line)] p-6 sm:p-8 flex flex-col justify-between  animate-in slide-in-from-right duration-250 overflow-y-auto">
        <div className="flex flex-col gap-6">
          {/* Drawer Header with ORION branding */}
          <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[var(--accent)] flex items-center justify-center font-black text-[var(--on-accent)] text-sm">
                O
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans font-black text-sm tracking-[2px] uppercase text-[var(--ink)]">
                  ORION
                </span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  4.0
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--ink)] border border-[var(--line)] hover:border-[var(--accent)] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors"
              aria-label="Close navigation drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Ticker Search in Drawer */}
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticker (e.g. TCS, RELIANCE)..."
              className="w-full pl-10 pr-4 py-3 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-mono text-[var(--ink)] placeholder-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] focus:border-[var(--accent)]"
            />
          </form>

          {/* Navigation Links with Proportional Dynamic Sizing */}
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-mono tracking-widest text-[var(--text-muted)] uppercase px-2">
              Platform Navigation
            </p>
            <nav className="flex flex-col gap-1.5">
              {MENU_ITEMS.map((item) => {
                const isActive = currentPath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={clsx(
                      'flex items-center justify-between px-4 py-3.5 rounded-full font-mono text-xs font-semibold transition-all min-h-[48px]',
                      isActive
                        ? 'bg-[rgba(80,200,120,0.18)] text-[var(--accent)] border border-[rgba(80,200,120,0.35)] '
                        : 'text-[var(--text-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-raised)] bg-[var(--surface)]/60 border border-[var(--line)]'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={isActive ? 'text-[var(--accent)]' : 'text-[var(--matrix)]'}>{item.icon}</span>
                      <span className="text-sm">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] text-[9px] font-bold border border-[var(--accent)]/30">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Drawer Footer with Quick CTA & Telemetry State */}
        <div className="pt-4 border-t border-[var(--line)] flex flex-col gap-3 mt-6">
          <Link
            href="/terminal"
            onClick={onClose}
            className="w-full py-3.5 rounded-full bg-[var(--accent)] text-[var(--on-accent)] font-mono font-bold text-xs flex items-center justify-center gap-2 hover:bg-[var(--accent-hover)] transition-all  cursor-pointer"
          >
            <span>Launch Live Trading Terminal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="flex justify-between items-center text-xs font-mono px-2">
            <span className="text-[var(--text-muted)]">ACTIVE TICKER</span>
            <span className="text-[var(--accent)] font-bold">{activeTicker || 'TCS_NSE'}</span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] px-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
              <span className="text-emerald-400 font-semibold">ORION Stream Active</span>
            </div>
            <span>v4.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}