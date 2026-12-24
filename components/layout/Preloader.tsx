'use client';
import React, { useState, useEffect } from 'react';
import { Activity } from 'lucide-react';

export function Preloader() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[var(--surface)] flex flex-col items-center justify-center gap-6 animate-out fade-out duration-500">
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-[var(--accent)] flex items-center justify-center font-black text-[var(--on-accent)] text-3xl  animate-pulse">
          V
        </div>
        <div className="absolute -inset-2 rounded-2xl border border-[var(--accent)]/30 animate-ping opacity-30" />
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <h2 className="font-sans font-black text-xl tracking-[6px] uppercase text-[var(--ink)]">
          VORTEX<span className="text-[var(--accent)]">-HF</span>
        </h2>
        <div className="flex items-center gap-2 text-xs font-mono text-[var(--matrix)]">
          <Activity className="w-3.5 h-3.5 animate-spin" />
          <span>Synchronizing telemetry stream...</span>
        </div>
      </div>
    </div>
  );
}
