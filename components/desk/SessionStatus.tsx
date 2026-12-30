"use client";

import { useEffect, useState } from "react";
import type { sessions } from "@/app/api/sessions/status";
import { useLocal } from "./state";

type Snapshot = Awaited<ReturnType<typeof sessions>>;
const ist = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export function SessionStatus() {
  const [lite] = useLocal("lite", false);
  const [data, set] = useState<Snapshot | null>();
  useEffect(() => {
    if (lite) return;
    let controller: AbortController | undefined;
    let expiry: ReturnType<typeof setTimeout>;
    async function check() {
      controller?.abort();
      if (document.hidden) return;
      const lifecycle = new AbortController();
      controller = lifecycle;
      const request = new AbortController();
      const onAbort = () => request.abort();
      lifecycle.signal.addEventListener("abort", onAbort, { once: true });
      const timeout = setTimeout(() => request.abort(), 11500);
      try {
        const res = await fetch("/api/sessions", {
          cache: "no-store",
          signal: request.signal,
        });
        if (!res.ok) throw Error();
        const snapshot: Snapshot = await res.json();
        if (lifecycle.signal.aborted) return;
        const now = Date.now();
        const until = Math.min(
          snapshot.checked + 75000,
          (snapshot.verifiedAt ?? snapshot.checked) + 180000,
        );
        if (!(now < until) || snapshot.checked > now + 10000) throw Error();
        clearTimeout(expiry);
        expiry = setTimeout(() => set(null), until - now);
        set(snapshot);
      } catch {
        if (!lifecycle.signal.aborted) set(null);
      } finally {
        clearTimeout(timeout);
        lifecycle.signal.removeEventListener("abort", onAbort);
      }
    }
    const first = setTimeout(check, 250);
    const timer = setInterval(check, 45000);
    const abort = () => controller?.abort();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", abort);
    return () => {
      controller?.abort();
      clearTimeout(first);
      clearTimeout(expiry);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", abort);
    };
  }, [lite]);
  if (lite) return <small>Session checks paused</small>;
  if (!data)
    return (
      <small>
        {data === null ? "Market status unknown" : "Checking sessions…"}
      </small>
    );
  return (
    <details style={{ minWidth: 0 }}>
      <summary>NSE · {data.state}</summary>
      <small>
        NSE capital market · Checked {ist(data.checked)} IST · BSE status
        unknown
      </small>
    </details>
  );
}
