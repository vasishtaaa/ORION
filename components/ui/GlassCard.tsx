'use client';
import React, { HTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'subtle' | 'elevated' | 'glow';
  hoverEffect?: boolean;
}

export function GlassCard({
  className,
  variant = 'default',
  hoverEffect = false,
  children,
  ...props
}: GlassCardProps) {
  const baseStyles = 'orion-liquid-panel rounded-2xl relative overflow-hidden border border-[var(--line)] bg-[var(--surface)] transition-colors';
  const variants = {
    default: '',
    subtle: 'bg-[var(--surface-muted)]',
    elevated: 'bg-[var(--surface-raised)]',
    glow: 'border-[var(--accent)]',
  };
  const hoverStyles = hoverEffect ? 'hover:border-[var(--line-strong)]' : '';

  return (
    <div className={twMerge(clsx(baseStyles, variants[variant], hoverStyles, className))} {...props}>
      {children}
    </div>
  );
}

export function GlassCardHeader({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={twMerge(clsx('p-4 md:p-5 border-b border-[rgba(80,200,120,0.12)] flex items-center justify-between gap-4', className))} {...props}>
      {children}
    </div>
  );
}

export function GlassCardContent({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={twMerge(clsx('p-4 md:p-5', className))} {...props}>
      {children}
    </div>
  );
}
