'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { orionVoice, OrionVoiceState, OrionVoiceContext } from '@/lib/orionVoice';
import { Mic, Volume2, Sparkles, X } from 'lucide-react';
import { clsx } from 'clsx';

interface OrionOrbProps {
  context: OrionVoiceContext;
}

export function OrionOrb({ context }: OrionOrbProps) {
  const [state, setState] = useState<OrionVoiceState>('STANDBY');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [handsFree, setHandsFree] = useState<boolean>(false);
  const [transcriptLog, setTranscriptLog] = useState<{ text: string; speaker: 'user' | 'orion'; time: string }[]>([
    {
      text: "ORION neural voice interface online, sir. Standing by for voice commands.",
      speaker: 'orion',
      time: 'Ready',
    },
  ]);

  const closeAssistant=useCallback(()=>{orionVoice.stopListening();setIsExpanded(false)},[]);
  useEffect(()=>{if(!isExpanded)return;const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')closeAssistant()};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle)},[isExpanded,closeAssistant]);
  const toggleListening = useCallback(() => {
    if (state === 'LISTENING') {
      orionVoice.stopListening();
    } else {
      orionVoice.startListening(context, handsFree);
      setIsExpanded(true);
    }
  }, [state, context, handsFree]);

  useEffect(() => {
    const unsubState = orionVoice.onStateChange((newState) => {
      setState(newState);
    });

    const unsubTranscript = orionVoice.onTranscript((text, speaker) => {
      setTranscriptLog((prev) => [
        ...prev.slice(-8),
        { text, speaker, time: new Date().toLocaleTimeString() },
      ]);
    });

    // Global 'J' hotkey to activate ORION
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        toggleListening();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unsubState();
      unsubTranscript();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toggleListening]);

  const handleCommandChip = (cmdText: string) => {
    orionVoice.processCommand(cmdText, context);
  };

  const isListening = state === 'LISTENING';
  const isSpeaking = state === 'SPEAKING';
  const isProcessing = state === 'PROCESSING';

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end gap-3 font-mono text-xs select-none pointer-events-auto">
      {/* Expanded Holographic HUD Drawer */}
      {isExpanded && (
        <div role="dialog" aria-label="ORION voice assistant" className="orion-voice-panel rounded-2xl bg-[var(--surface)]/95 border border-[var(--accent)]/30  p-4  flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-5 duration-200">
          {/* Header */}
          <div className="orion-voice-header">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] animate-ping" />
              <span className="font-bold text-[var(--success)] uppercase tracking-widest text-xs flex items-center gap-1.5">
                <span>O.R.I.O.N. Voice Core</span>
                <span className="text-[10px] text-[var(--ink-faint)] font-normal">v4.0</span>
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setHandsFree(!handsFree)}
                className={clsx(
                  'px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer',
                  handsFree
                    ? 'bg-emerald-500/20 text-[var(--success)] border-emerald-500/50'
                    : 'bg-[var(--surface-raised)] text-[var(--ink-faint)] border-[var(--line)] hover:text-[var(--ink)]'
                )}
                title="Continuous Listening Mode"
              >
                {handsFree ? 'Hands-Free: ON' : 'Hands-Free: OFF'}
              </button>
              <button
                onClick={closeAssistant}
                type="button" aria-label="Close voice assistant" className="orion-close-button"
              >
                <X className="w-4 h-4" aria-hidden="true"/> Close
              </button>
            </div>
          </div>

          {/* Holographic Status Indicator */}
          <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-950/20 border border-emerald-500/15 text-[11px]">
            <span className="text-[var(--ink-faint)]">Status:</span>
            <span
              className={clsx(
                'font-bold tracking-wider',
                isListening
                  ? 'text-cyan-300 animate-pulse'
                  : isSpeaking
                  ? 'text-emerald-400 animate-pulse'
                  : isProcessing
                  ? 'text-amber-400 animate-pulse'
                  : 'text-[var(--ink-faint)]'
              )}
            >
              {state === 'LISTENING'
                ? 'ORION IS LISTENING…'
                : state === 'SPEAKING'
                ? 'ORION IS SPEAKING…'
                : state === 'PROCESSING'
                ? 'NEURAL REASONING…'
                : 'STANDBY (PRESS J OR CLICK ORB)'}
            </span>
          </div>

          {/* Transcript Dialogue Box */}
          <div className="h-44 overflow-y-auto space-y-2 pr-1 text-[11px]">
            {transcriptLog.map((log, idx) => (
              <div
                key={idx}
                className={clsx(
                  'p-2 rounded-xl flex flex-col gap-0.5 leading-relaxed',
                  log.speaker === 'user'
                    ? 'bg-[var(--surface-raised)] border border-[var(--line)] text-[var(--ink)] ml-6'
                    : 'bg-emerald-950/30 border border-emerald-500/20 text-emerald-200 mr-4'
                )}
              >
                <div className="flex justify-between items-center text-[9px] text-[var(--ink-faint)] uppercase font-semibold">
                  <span className={log.speaker === 'orion' ? 'text-[var(--success)] font-bold' : 'text-[var(--ink-muted)]'}>
                    {log.speaker === 'orion' ? 'ORION' : 'You'}
                  </span>
                  <span>{log.time}</span>
                </div>
                <p className="break-words">{log.text}</p>
              </div>
            ))}
          </div>

          {/* Quick Vocal Commands Chips */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--line)]">
            <span className="text-[10px] text-[var(--ink-faint)] uppercase tracking-wider">Example Voice Commands:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Analyze this stock',
                'Buy 50 shares',
                'Switch to Reliance',
                'Show options chain',
                'Run a backtest',
                'Activate pulse',
              ].map((cmd) => (
                <button
                  key={cmd}
                  onClick={() => handleCommandChip(cmd)}
                  className="px-2 py-0.5 rounded-full bg-[var(--surface-raised)] hover:bg-emerald-500/20 border border-[var(--line)] hover:border-emerald-500/30 text-[10px] text-[var(--ink-muted)] hover:text-[var(--success)] transition-colors cursor-pointer"
                >
                  &ldquo;{cmd}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Glowing Arc-Reactor AI Orb */}
      <div className="flex items-center gap-3">
        {!isExpanded && (
          <button type="button" aria-label="Open voice assistant panel"
            onClick={() => setIsExpanded(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface)]/90 border border-[var(--accent)]/30 shadow-lg text-[var(--success)] text-xs  cursor-pointer hover:border-[var(--accent)] transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--success)]" />
            <span>ORION Ready</span>
            <kbd className="px-1.5 py-0.2 bg-[var(--surface-muted)] rounded border border-[var(--accent)]/20 text-[10px] font-bold text-[var(--ink)]">
              J
            </kbd>
          </button>
        )}

        <button
          onClick={()=>isExpanded?toggleListening():setIsExpanded(true)}
          aria-label={!isExpanded?"Open voice assistant":isListening?"Stop listening":"Talk to ORION"}
          className={clsx(
            'relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer shadow-2xl group',
            isListening
              ? 'bg-cyan-500/20 border-2 border-cyan-400  scale-110'
              : isSpeaking
              ? 'bg-emerald-500/20 border-2 border-emerald-400  scale-105'
              : isProcessing
              ? 'bg-amber-500/20 border-2 border-amber-400 '
              : 'bg-[var(--surface)] border border-[var(--accent)]/40 hover:border-[var(--accent)] hover:'
          )}
          title={!isExpanded?'Open voice assistant':isListening?'Click to stop listening':'Talk to ORION (Press J)'}
        >
          {/* Animated SVG Gyroscope Rings */}
          <svg className="absolute inset-0 w-full h-full p-1 overflow-visible" viewBox="0 0 100 100">
            {/* Outer Ring */}
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={isListening ? '#06b6d4' : isSpeaking ? '#10b981' : '#50C878'}
              strokeWidth="1.5"
              strokeDasharray={isListening ? '6 4' : '12 8'}
              className={clsx(
                'origin-center',
                isListening
                  ? 'animate-[spin_4s_linear_infinite]'
                  : isProcessing
                  ? 'animate-[spin_1.5s_linear_infinite]'
                  : 'animate-[spin_12s_linear_infinite]'
              )}
            />
            {/* Inner Counter Ring */}
            <circle
              cx="50"
              cy="50"
              r="34"
              fill="none"
              stroke={isSpeaking ? '#00ff87' : '#047857'}
              strokeWidth="1.2"
              strokeDasharray="4 6"
              className={clsx(
                'origin-center',
                isListening
                  ? 'animate-[spin_3s_linear_infinite_reverse]'
                  : 'animate-[spin_16s_linear_infinite_reverse]'
              )}
            />
          </svg>

          {/* Center Glowing Core Icon */}
          <div className="relative z-10 text-[var(--ink)]">
            {isListening ? (
              <Mic className="w-6 h-6 text-cyan-300 animate-pulse" />
            ) : isSpeaking ? (
              <Volume2 className="w-6 h-6 text-emerald-300 animate-pulse" />
            ) : (
              <Sparkles className="w-6 h-6 text-[var(--success)] group-hover:scale-110 transition-transform" />
            )}
          </div>

          {/* Soundwave Ripple rings when active */}
          {isListening && (
            <span className="absolute inset-0 rounded-full border border-cyan-400 animate-ping opacity-75" />
          )}
        </button>
      </div>
    </div>
  );
}
