'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { orionVoice, OrionVoiceState, OrionVoiceContext } from '@/lib/orionVoice';
import { Mic, Volume2, Sparkles } from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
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
      text: "ORION neural voice interface ready. Standing by for voice commands.",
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
  const handleCommandChip = (cmdText:string)=>orionVoice.processCommand(cmdText,context);
  const isListening=state==='LISTENING';
  const isSpeaking=state==='SPEAKING';
  const isProcessing=state==='PROCESSING';
  return (
    <div className="orion-assistant-inline">
      <button type="button" aria-label="Open voice assistant" title="Voice assistant (J)" className="orion-icon-button orion-assistant-button" onClick={()=>setIsExpanded(true)}><Sparkles size={19} aria-hidden="true"/></button>
      <Modal isOpen={isExpanded} onClose={closeAssistant} title="ORION voice assistant" closeLabel="Close voice assistant">
        <div className="flex flex-col gap-3 font-mono text-xs">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] " />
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
                : 'STANDBY (PRESS J OR TALK TO ORION)'}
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
          <button type="button" className="orion-primary mt-2" aria-label={isListening?'Stop listening':'Talk to ORION'} onClick={toggleListening}>{isSpeaking?<Volume2 size={18}/>:<Mic size={18}/>} {isListening?'Stop listening':'Talk to ORION'}</button>
        </div>
      </Modal>
    </div>
  );
}
