'use client';

import React, { useState, useMemo } from 'react';
import { Candle } from '@/lib/types';
import { runBacktest, StrategyType, BacktestResult } from '@/lib/backtester';
import { BarChart3 } from 'lucide-react';
import { clsx } from 'clsx';

interface StrategyBacktesterProps {
  candles: Candle[];
  activeTicker: string;
}

export function StrategyBacktester({ candles, activeTicker }: StrategyBacktesterProps) {
  const [strategy, setStrategy] = useState<StrategyType>('rsi_reversal');
  const [capital, setCapital] = useState<number>(500000);
  const [riskPct, setRiskPct] = useState<number>(2.0);

  const result: BacktestResult = useMemo(() => {
    return runBacktest(candles, strategy, capital, riskPct / 100);
  }, [candles, strategy, capital, riskPct]);

  const cleanTicker = activeTicker.split('_')[0];

  // Generate SVG path for equity curve
  const equityPoints = result.equityCurve;
  const svgWidth = 600;
  const svgHeight = 120;
  const minEquity = Math.min(...equityPoints.map((p) => p.equity)) * 0.995;
  const maxEquity = Math.max(...equityPoints.map((p) => p.equity)) * 1.005;
  const eqRange = maxEquity - minEquity || 1;

  const pointsString = equityPoints
    .map((p, idx) => {
      const x = (idx / (equityPoints.length - 1 || 1)) * svgWidth;
      const y = svgHeight - ((p.equity - minEquity) / eqRange) * svgHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="w-full flex flex-col gap-4 font-mono text-xs">
      {/* Strategy Selector & Parameters Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
          <h4 className="font-bold text-[var(--ink)] uppercase tracking-wider">
            Quant Strategy Backtester — {cleanTicker}
          </h4>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as StrategyType)}
            className="px-3 py-1.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] text-[var(--ink)] font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="rsi_reversal">RSI Mean Reversion (14/35/70)</option>
            <option value="ema_crossover">Golden Cross (EMA 20/50)</option>
            <option value="vwap_breakout">VWAP Intraday Momentum</option>
            <option value="bollinger_bounce">Bollinger Band Squeeze</option>
          </select>

          <div className="flex items-center gap-1.5 bg-[var(--surface-raised)] border border-[var(--line)] px-2 py-1 rounded-xl">
            <span className="text-[10px] text-[var(--ink-faint)]">Capital:</span>
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value))}
              className="w-20 bg-transparent text-[var(--ink)] font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] text-right"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-[var(--surface-raised)] border border-[var(--line)] px-2 py-1 rounded-xl">
            <span className="text-[10px] text-[var(--ink-faint)]">Risk%:</span>
            <input
              type="number"
              step="0.5"
              value={riskPct}
              onChange={(e) => setRiskPct(Number(e.target.value))}
              className="w-12 bg-transparent text-[var(--ink)] font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] text-right"
            />
          </div>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-1">
          <span className="text-[10px] text-[var(--ink-faint)] uppercase">Net Return</span>
          <span
            className={clsx(
              'text-lg font-bold tabular-nums',
              result.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            )}
          >
            {result.netProfit >= 0 ? '+' : ''}₹{result.netProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span className="text-[10px] text-[var(--ink-faint)]">
            {result.totalReturnPct >= 0 ? '+' : ''}
            {result.totalReturnPct.toFixed(2)}%
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-1">
          <span className="text-[10px] text-[var(--ink-faint)] uppercase">Win Rate</span>
          <span className="text-lg font-bold text-[var(--ink)] tabular-nums">
            {result.winRate.toFixed(1)}%
          </span>
          <span className="text-[10px] text-emerald-400">
            {result.winTrades} W / {result.lossTrades} L
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-1">
          <span className="text-[10px] text-[var(--ink-faint)] uppercase">Profit Factor</span>
          <span
            className={clsx(
              'text-lg font-bold tabular-nums',
              result.profitFactor >= 1.5 ? 'text-emerald-400' : 'text-amber-400'
            )}
          >
            {result.profitFactor}x
          </span>
          <span className="text-[10px] text-[var(--ink-faint)]">Gross P/L Ratio</span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-1">
          <span className="text-[10px] text-[var(--ink-faint)] uppercase">Max Drawdown</span>
          <span className="text-lg font-bold text-rose-400 tabular-nums">
            -{result.maxDrawdownPct.toFixed(2)}%
          </span>
          <span className="text-[10px] text-[var(--ink-faint)]">Peak-to-Trough</span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] text-[var(--ink-faint)] uppercase">Total Trades</span>
          <span className="text-lg font-bold text-cyan-300 tabular-nums">
            {result.totalTrades}
          </span>
          <span className="text-[10px] text-[var(--ink-faint)]">Signals Executed</span>
        </div>
      </div>

      {/* Equity Curve SVG */}
      <div className="p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] flex flex-col gap-2">
        <div className="flex justify-between text-[10px] text-[var(--ink-faint)] uppercase">
          <span>Cumulative Equity Curve</span>
          <span>Final: ₹{result.finalCapital.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
        </div>
        <div className="w-full h-28 relative">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible">
            <polyline
              fill="none"
              stroke={result.netProfit >= 0 ? '#10b981' : '#f43f5e'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pointsString}
            />
          </svg>
        </div>
      </div>

      {/* Trade Ledger Table */}
      <div className="overflow-x-auto w-full max-h-56 overflow-y-auto border border-[var(--line)] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-[var(--surface)] z-10 border-b border-[var(--line)] text-[10px] text-[var(--ink-faint)] uppercase">
            <tr>
              <th className="py-2 px-3">Trade #</th>
              <th className="py-2 px-2">Type</th>
              <th className="py-2 px-2 text-right">Shares</th>
              <th className="py-2 px-2 text-right">Entry</th>
              <th className="py-2 px-2 text-right">Exit</th>
              <th className="py-2 px-2 text-right">PnL (₹)</th>
              <th className="py-2 px-2 text-right">Return %</th>
              <th className="py-2 px-3 text-center">Exit Trigger</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {result.trades.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[var(--ink-faint)]">
                  No signals triggered for this strategy in the current candle sample.
                </td>
              </tr>
            ) : (
              result.trades.map((t) => (
                <tr key={t.id} className="hover:bg-[var(--surface-raised)]">
                  <td className="py-2 px-3 text-[var(--ink-faint)] font-bold">{t.id}</td>
                  <td className="py-2 px-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-400">
                      {t.side}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right text-[var(--ink-muted)]">{t.shares}</td>
                  <td className="py-2 px-2 text-right text-[var(--ink-muted)]">₹{t.entryPrice.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right text-[var(--ink)]">₹{t.exitPrice.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right">
                    <span className={clsx('font-bold', t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {t.pnl >= 0 ? '+' : ''}₹{t.pnl.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right">
                    <span className={clsx('font-bold', t.pnlPct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {t.pnlPct >= 0 ? '+' : ''}{t.pnlPct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={clsx(
                        'px-1.5 py-0.5 rounded text-[9px] font-semibold',
                        t.exitReason === 'TARGET'
                          ? 'bg-emerald-950/80 text-emerald-400'
                          : t.exitReason === 'STOP_LOSS'
                          ? 'bg-rose-950/80 text-rose-400'
                          : 'bg-[var(--surface-raised)] text-[var(--ink-muted)]'
                      )}
                    >
                      {t.exitReason}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
