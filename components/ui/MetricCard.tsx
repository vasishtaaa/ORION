'use client';
import React from 'react';
import { GlassCard } from './GlassCard';
import { ChangeBadge } from './Badges';
import { clsx } from 'clsx';
import { useGsapNumberTicker } from '@/lib/motion';

export interface MetricCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  change?: number;
  changePct?: number;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  className?: string;
  /** When provided, GSAP will smoothly roll/tick this numeric value instead
   *  of snapping instantly.  The static `value` prop is still used as the
   *  fallback (SSR / no-JS) and for the suffix/unit string. */
  animatedValue?: number;
  /** Formatter for the animated number (default: toFixed(0)).
   *  Return only the numeric portion — the surrounding `value` string is
   *  NOT shown when `animatedValue` is active.  Supply a full formatter
   *  e.g. (v) => `${v.toFixed(0)} μs` for complete control. */
  animatedFormatter?: (v: number) => string;
}

/** Inner component that holds the GSAP ticker ref. Isolated so the hook
 *  only runs when `animatedValue` is actually provided. */
function AnimatedValueSpan({
  animatedValue,
  animatedFormatter,
  fallback,
}: {
  animatedValue: number;
  animatedFormatter: (v: number) => string;
  fallback: string | number;
}) {
  const ref = useGsapNumberTicker(animatedValue, animatedFormatter);
  return (
    <span
      ref={ref}
      className="text-lg sm:text-2xl font-mono font-semibold tracking-tight text-[var(--ink)] truncate"
    >
      {/* Initial SSR/fallback text — GSAP overwrites it on mount */}
      {String(fallback)}
    </span>
  );
}

export function MetricCard({
  title,
  value,
  subValue,
  change,
  changePct,
  icon,
  badge,
  className,
  animatedValue,
  animatedFormatter = (v) => v.toFixed(0),
}: MetricCardProps) {
  return (
    <GlassCard hoverEffect className={clsx('p-4 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 w-full min-w-0 bg-[var(--surface)]/90 border border-[var(--line)]  overflow-visible', className)}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="w-fit max-w-full inline-flex min-w-0 items-center justify-center text-xs font-semibold text-[var(--ink-faint)] break-words">
          {title}
        </span>
        {icon && <span className="text-[var(--matrix)] opacity-80 shrink-0">{icon}</span>}
      </div>

      <div className="flex items-baseline justify-between gap-2 flex-wrap min-w-0">
        <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
          {/* Use GSAP animated span when animatedValue is provided, otherwise
              fall back to the standard static render — zero visual difference */}
          {animatedValue !== undefined ? (
            <AnimatedValueSpan
              animatedValue={animatedValue}
              animatedFormatter={animatedFormatter}
              fallback={value}
            />
          ) : (
            <span className="text-lg sm:text-2xl font-mono font-semibold tracking-tight text-[var(--ink)] truncate">
              {value}
            </span>
          )}
          {subValue && (
            <span className="text-[11px] sm:text-xs font-mono text-[var(--text-muted)] break-words hidden sm:inline">
              {subValue}
            </span>
          )}
        </div>

        {changePct !== undefined || change !== undefined ? (
          <ChangeBadge change={change} changePct={changePct} />
        ) : (
          badge && <div className="shrink-0">{badge}</div>
        )}
      </div>
    </GlassCard>
  );
}
