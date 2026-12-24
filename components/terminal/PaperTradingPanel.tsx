'use client';

import React, { useState } from 'react';
import { usePaperTrading } from '@/lib/usePaperTrading';
import { Briefcase, Download, RefreshCw, XCircle, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';

interface PaperTradingPanelProps {
  currentPrice: number;
  activeTicker: string;
  paperTrading: ReturnType<typeof usePaperTrading>;
}

export function PaperTradingPanel({ currentPrice, activeTicker, paperTrading }: PaperTradingPanelProps) {
  const {
    portfolio,
    metrics,
    executeOrder,
    closePosition,
    resetAccount,
    exportJournalCsv,
  } = paperTrading;

  const [activeTab, setActiveTab] = useState<'positions' | 'orders'>('positions');
  const [orderShares, setOrderShares] = useState<number>(100);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const handlePlaceOrder = (side: 'BUY' | 'SELL') => {
    if (orderShares <= 0) {
      setStatusMsg({ text: 'Shares must be greater than 0', error: true });
      return;
    }
    const res = executeOrder({
      ticker: activeTicker,
      side,
      shares: orderShares,
      price: currentPrice,
      type: 'MARKET',
    });

    setStatusMsg({ text: res.message, error: !res.success });
    setTimeout(() => setStatusMsg(null), 4000);
  };

  return (
    <div className="w-full flex flex-col gap-4 font-mono text-xs">
      {/* Portfolio Header Metric Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#50C878]/10 text-[var(--accent)] border border-[var(--accent)]/20">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] text-[var(--ink-faint)] font-semibold tracking-wider uppercase">Virtual Portfolio Equity</div>
            <div className="text-xl font-bold text-[var(--ink)] tracking-tight flex items-center gap-2">
              <span>₹{metrics.totalEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span
                className={clsx(
                  'text-xs px-2 py-0.5 rounded font-bold',
                  metrics.totalReturn >= 0 ? 'bg-emerald-950/80 text-emerald-400' : 'bg-rose-950/80 text-rose-400'
                )}
              >
                {metrics.totalReturn >= 0 ? '+' : ''}
                {metrics.totalReturnPct.toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
          <div>
            <span className="text-[10px] text-[var(--ink-faint)] block">AVAILABLE CASH</span>
            <span className="text-[var(--ink)] font-bold">₹{metrics.cash.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
          <div>
            <span className="text-[10px] text-[var(--ink-faint)] block">UNREALIZED P&L</span>
            <span className={clsx('font-bold', metrics.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {metrics.unrealizedPnl >= 0 ? '+' : ''}₹{metrics.unrealizedPnl.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-[var(--ink-faint)] block">REALIZED P&L</span>
            <span className={clsx('font-bold', metrics.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {metrics.realizedPnl >= 0 ? '+' : ''}₹{metrics.realizedPnl.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-[var(--ink-faint)] block">WIN RATE</span>
            <span className="text-cyan-300 font-bold">{metrics.winRate.toFixed(0)}% ({metrics.closedTradesCount} trades)</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportJournalCsv}
            title="Export Trade Journal to CSV"
            className="p-2 rounded-lg bg-[var(--surface-raised)] border border-[var(--line)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-raised)] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (window.confirm('Reset virtual portfolio to initial ₹10,00,000 balance?')) {
                resetAccount();
              }
            }}
            title="Reset Portfolio"
            className="p-2 rounded-lg bg-[var(--surface-raised)] border border-[var(--line)] text-[var(--ink-faint)] hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Order Ticket Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--line)]">
        <div className="flex items-center gap-2">
          <span className="text-[var(--ink-faint)] text-xs">Direct Order:</span>
          <span className="text-[var(--ink)] font-bold">{activeTicker.split('_')[0]}</span>
          <span className="text-[var(--ink-faint)]">@ ₹{currentPrice.toFixed(2)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            value={orderShares}
            onChange={(e) => setOrderShares(Math.max(1, parseInt(e.target.value) || 0))}
            className="w-24 px-2 py-1 rounded bg-[var(--surface-muted)] border border-[var(--line)] text-[var(--ink)] text-xs text-right font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] focus:border-[var(--accent)]"
            placeholder="Shares" aria-label="Paper order shares"
          />
          <button
            onClick={() => {
              handlePlaceOrder('BUY');
            }}
            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors cursor-pointer"
          >
            BUY MKT
          </button>
          <button
            onClick={() => {
              handlePlaceOrder('SELL');
            }}
            className="px-4 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-[var(--ink)] font-bold text-xs transition-colors cursor-pointer"
          >
            SELL MKT
          </button>
        </div>

        {statusMsg && (
          <div className={clsx('text-xs flex items-center gap-1.5', statusMsg.error ? 'text-rose-400' : 'text-emerald-400')}>
            {statusMsg.error ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-[var(--line)] pb-2">
        <button
          onClick={() => setActiveTab('positions')}
          className={clsx(
            'px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors',
            activeTab === 'positions' ? 'bg-[var(--accent)] text-[var(--on-accent)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink)]'
          )}
        >
          Open Positions ({portfolio.positions.length})
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={clsx(
            'px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors',
            activeTab === 'orders' ? 'bg-[var(--accent)] text-[var(--on-accent)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink)]'
          )}
        >
          Trade Log ({portfolio.orderHistory.length})
        </button>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto w-full">
        {activeTab === 'positions' ? (
          portfolio.positions.length === 0 ? (
            <div className="py-8 text-center text-[var(--ink-faint)]">No active positions. Execute a BUY or SELL order to start paper trading.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-[var(--ink-faint)] text-[10px] uppercase">
                  <th className="py-2 px-2">Ticker</th>
                  <th className="py-2 px-2">Side</th>
                  <th className="py-2 px-2 text-right">Shares</th>
                  <th className="py-2 px-2 text-right">Entry</th>
                  <th className="py-2 px-2 text-right">Current</th>
                  <th className="py-2 px-2 text-right">Unrealized P&L</th>
                  <th className="py-2 px-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {portfolio.positions.map((pos) => {
                  const pnl =
                    pos.side === 'BUY'
                      ? (currentPrice - pos.entryPrice) * pos.shares
                      : (pos.entryPrice - currentPrice) * pos.shares;
                  const pnlPct = (pnl / (pos.entryPrice * pos.shares)) * 100;

                  return (
                    <tr key={pos.id} className="hover:bg-[var(--surface-raised)]">
                      <td className="py-2 px-2 font-bold text-[var(--ink)]">{pos.ticker.split('_')[0]}</td>
                      <td className="py-2 px-2">
                        <span
                          className={clsx(
                            'px-1.5 py-0.5 rounded text-[10px] font-bold',
                            pos.side === 'BUY' ? 'bg-emerald-950 text-emerald-400' : 'bg-rose-950 text-rose-400'
                          )}
                        >
                          {pos.side}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right text-[var(--ink)]">{pos.shares}</td>
                      <td className="py-2 px-2 text-right text-[var(--ink-muted)]">₹{pos.entryPrice.toFixed(2)}</td>
                      <td className="py-2 px-2 text-right text-[var(--ink)]">₹{currentPrice.toFixed(2)}</td>
                      <td className="py-2 px-2 text-right">
                        <span className={clsx('font-bold', pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                          {pnl >= 0 ? '+' : ''}₹{pnl.toFixed(2)} ({pnl >= 0 ? '+' : ''}
                          {pnlPct.toFixed(2)}%)
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          onClick={() => closePosition(pos.id, currentPrice)}
                          className="px-2 py-0.5 rounded bg-[var(--surface-raised)] hover:bg-rose-600 hover:text-[var(--ink)] text-[var(--ink-muted)] text-[10px] transition-colors cursor-pointer"
                        >
                          Close
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : portfolio.orderHistory.length === 0 ? (
          <div className="py-8 text-center text-[var(--ink-faint)]">No order history recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] text-[var(--ink-faint)] text-[10px] uppercase">
                <th className="py-2 px-2">Time</th>
                <th className="py-2 px-2">Ticker</th>
                <th className="py-2 px-2">Side</th>
                <th className="py-2 px-2 text-right">Shares</th>
                <th className="py-2 px-2 text-right">Price</th>
                <th className="py-2 px-2 text-right">Realized P&L</th>
                <th className="py-2 px-2 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {portfolio.orderHistory.slice(0, 15).map((ord) => (
                <tr key={ord.id} className="hover:bg-[var(--surface-raised)]">
                  <td className="py-2 px-2 text-[var(--ink-faint)] text-[10px]">
                    {new Date(ord.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2 px-2 font-bold text-[var(--ink)]">{ord.ticker.split('_')[0]}</td>
                  <td className="py-2 px-2">
                    <span
                      className={clsx(
                        'px-1.5 py-0.5 rounded text-[10px] font-bold',
                        ord.side === 'BUY' ? 'bg-emerald-950 text-emerald-400' : 'bg-rose-950 text-rose-400'
                      )}
                    >
                      {ord.side}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right text-[var(--ink)]">{ord.shares}</td>
                  <td className="py-2 px-2 text-right text-[var(--ink-muted)]">₹{ord.price.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right">
                    {ord.realizedPnl !== undefined ? (
                      <span className={clsx('font-bold', ord.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                        {ord.realizedPnl >= 0 ? '+' : ''}₹{ord.realizedPnl.toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-[var(--ink-faint)]">—</span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-center">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 font-semibold">
                      {ord.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
