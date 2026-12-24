'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  const shortcutGroups = [
    {
      title: 'Execution & Trading',
      items: [
        { key: 'B', desc: 'Instant Buy Market Order' },
        { key: 'S', desc: 'Instant Sell Market Order' },
        { key: 'P', desc: 'Toggle Paper Trading Drawer' },
      ],
    },
    {
      title: 'Analysis & Telemetry',
      items: [
        { key: 'J', desc: 'Activate O.R.I.O.N. Voice Interface' },
        { key: 'V', desc: 'Trigger AI Voice Market Brief' },
        { key: 'O', desc: 'Toggle NSE Options Chain' },
        { key: 'T', desc: 'Toggle Strategy Backtester' },
        { key: 'F', desc: 'Toggle Institutional FII/DII Flows' },
        { key: 'M', desc: 'Toggle Audio Synthesizer (Mute/Unmute)' },
        { key: 'D', desc: 'Cycle Canvas Drawing Mode' },
      ],
    },
    {
      title: 'Timeframe Navigation',
      items: [
        { key: '1', desc: 'LIVE Tick Stream' },
        { key: '2', desc: '1 Day Intraday Bars' },
        { key: '3', desc: '1 Week Swing Bars' },
        { key: '4 - 6', desc: '1M, 6M, 1Y Macro Candlesticks' },
      ],
    },
    {
      title: 'System & Modals',
      items: [
        { key: '?', desc: 'Open / Close Shortcuts HUD' },
        { key: 'Esc', desc: 'Dismiss active dialog or drawer' },
      ],
    },
  ];

  return (<Modal isOpen={isOpen} onClose={onClose} title="ORION keyboard shortcuts" closeLabel="Close shortcuts"><div className="font-mono text-xs space-y-4">        {/* Shortcuts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shortcutGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-2 p-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--line)]">
              <span className="text-[10px] text-[var(--matrix-bright)] font-bold tracking-wider uppercase">
                {group.title}
              </span>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span className="text-[11px] text-[var(--ink-faint)]">{item.desc}</span>
                    <kbd className="px-2 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--line)] text-[var(--ink)] font-bold text-[10px] shadow-sm">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

<p className="text-xs text-[var(--ink-faint)]">Press ? to open this help sheet. Press Escape or Close to dismiss it.</p></div></Modal>);
}
