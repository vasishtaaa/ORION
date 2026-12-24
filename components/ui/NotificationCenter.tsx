'use client';

import React, { useState, useEffect } from 'react';
import { Bell, BellRing, Trash2 } from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import { audio, PriceAlert } from '@/lib/audio';
import { clsx } from 'clsx';

export interface OrionNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'price_alert' | 'order_fill' | 'signal_flip' | 'system';
}

const STORAGE_KEY = 'orion_notifications_v1';

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications,setNotifications] = useState<OrionNotification[]>([]);
  const [desktopEnabled,setDesktopEnabled] = useState(false);
  const [loaded,setLoaded] = useState(false);
  useEffect(()=>{
    try {
      const stored=localStorage.getItem(STORAGE_KEY);
      if(stored){const parsed=JSON.parse(stored);if(Array.isArray(parsed))setNotifications(parsed.filter((n:OrionNotification)=>n.id!=='init-1'));}
    }catch{}
    if('Notification' in window)setDesktopEnabled(Notification.permission==='granted');
    setLoaded(true);
  },[]);
  useEffect(()=>{
    if(!loaded)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(notifications));}catch{}
  },[notifications,loaded]);

  // Hook into AudioEngine price alerts
  useEffect(() => {
    const unsub = audio.onAlertTriggered((alert: PriceAlert, currentPrice: number) => {
      const newNotif: OrionNotification = {
        id: `notif-${Date.now()}`,
        title: `Price Alert Pierced: ${alert.ticker.split('_')[0]}`,
        message: `${alert.ticker.split('_')[0]} traded at ₹${currentPrice.toFixed(2)}, crossing your ₹${alert.targetPrice} target level.`,
        time: new Date().toLocaleTimeString(),
        read: false,
        type: 'price_alert',
      };

      setNotifications((prev) => [newNotif, ...prev]);

      // Fire desktop browser notification if permitted
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(newNotif.title, {
            body: newNotif.message,
            icon: '/favicon.ico',
          });
        } catch {}
      }
    });

    return () => unsub();
  }, []);

  const requestDesktopPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try { const perm = await Notification.requestPermission(); setDesktopEnabled(perm === 'granted'); } catch { setDesktopEnabled(false); }
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative font-mono text-xs">
      {/* Trigger Bell Button */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && unreadCount > 0) {
            markAllRead();
          }
        }}
        className={clsx(
          'orion-icon-button relative transition-colors cursor-pointer',
          unreadCount > 0
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 '
            : 'bg-[var(--surface)] text-[var(--ink-faint)] border-[var(--line)] hover:text-[var(--ink)]'
        )}
        title="Alerts and Notifications" aria-label="Alerts and notifications" aria-expanded={isOpen}
      >
        {unreadCount > 0 ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[var(--ink)] font-bold text-[9px] flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      <Modal isOpen={isOpen} onClose={()=>setIsOpen(false)} title="Alert Center" closeLabel="Close alerts">
        <div className="space-y-4">
          {notifications.length > 0 && (<div className="flex justify-end"><button type="button" className="orion-secondary" onClick={clearAll}><Trash2 size={16}/> Clear all</button></div>)}
            {/* Browser Permission Banner */}
            {!desktopEnabled && (
              <div className="p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-800/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-cyan-300">Enable OS desktop notifications</span>
                <button
                  onClick={requestDesktopPermission}
                  className="orion-primary"
                >
                  Enable
                </button>
              </div>
            )}

            {/* Notification List */}
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-[var(--ink-faint)]">No notifications logged yet.</div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={clsx(
                      'p-2.5 rounded-xl border flex flex-col gap-1 transition-colors',
                      n.read ? 'bg-[var(--surface-raised)] border-[var(--line)]' : 'bg-emerald-950/20 border-emerald-500/20'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-[var(--ink)] text-[11px]">{n.title}</span>
                      <span className="text-[9px] text-[var(--ink-faint)]">{n.time}</span>
                    </div>
                    <p className="text-[var(--ink-muted)] text-xs leading-relaxed break-words">{n.message}</p>
                    <button type="button" className="orion-close-button self-end" aria-label={`Dismiss notification: ${n.title}`} onClick={()=>setNotifications(prev=>prev.filter(item=>item.id!==n.id))}><Trash2 size={15}/> Dismiss</button>
                  </div>
                ))
              )}
            </div>
        </div>
      </Modal>
    </div>
  );
}
