"use client";
import { useEffect, useState } from "react";
import {
  evaluateTickState,
  isValidLiveTick,
  type FeedState,
  type LiveTick,
} from "@/lib/feeds/adapter";
import { supabaseClient } from "./auth";
import { useAuthUserId } from "./AuthGate";

export function useLiveQuote(symbol: string, paused = false): {
  tick: LiveTick | null;
  state: FeedState;
} {
  const userId = useAuthUserId();
  const [tick, setTick] = useState<LiveTick | null>(null);
  const [state, setState] = useState<FeedState>("disconnected");

  useEffect(() => {
    setTick(null);
    setState("disconnected");
    const client = supabaseClient;
    if (!client || !userId || paused || !symbol) return;

    const channel = client.channel(`orion-live:${userId}`, {
      config: { broadcast: { self: false } },
    });
    let latest: LiveTick | null = null;
    channel
      .on("broadcast", { event: "tick" }, ({ payload }) => {
        if (!isValidLiveTick(payload) || payload.symbol !== symbol) return;
        latest = payload;
        setTick(payload);
        setState(evaluateTickState(payload));
      })
      .subscribe();

    const checker = setInterval(() => {
      setState(evaluateTickState(latest));
    }, 1000);

    return () => {
      clearInterval(checker);
      void client.removeChannel(channel);
    };
  }, [userId, symbol, paused]);

  return { tick, state };
}
