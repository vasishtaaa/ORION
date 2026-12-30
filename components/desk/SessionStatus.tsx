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
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const res = await fetch("/api/sessions", {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
        });
        if (!res.ok) throw Error();
        const snapshot: Snapshot = await res.json();
        if (signal.aborted) return;
        const now = Date.now();
        const boundaries = snapshot.exchanges
          .flatMap((r) => [
            ...(r.hours?.flat() ?? []),
            ...(r.verifiedAt ? [r.verifiedAt + 180000] : []),
          ])
          .filter((ms) => ms > snapshot.checked);
        const until = Math.min(snapshot.checked + 75000, ...boundaries);
        if (!(now < until) || snapshot.checked > now + 10000) throw Error();
        clearTimeout(expiry);
        expiry = setTimeout(() => set(null), until - now);
        set(snapshot);
      } catch {
        if (!signal.aborted) set(null);
      }
    }
    const first = setTimeout(check, 250);
    const timer = setInterval(check, 45000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller?.abort();
      clearTimeout(first);
      clearTimeout(expiry);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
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
      <summary>
        {data.exchanges.map((r) => r.exchange + " · " + r.state).join(" / ")}
      </summary>
      <small>
        Checked{" "}
        {new Date(data.checked).toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
        })}{" "}
        · {ist(data.checked)} IST
      </small>
      {data.exchanges.map((r) => (
        <small key={r.exchange}>
          {r.exchange} ·{" "}
          {r.verifiedAt
            ? "NSE report " + ist(r.verifiedAt) + " IST"
            : "Live status unverified"}
          {" · Upstox schedule "}
          {r.hours === null
            ? "unavailable"
            : !r.hours.length
              ? "· No session today"
              : r.hours
                  .map(([a, b]) => ist(a) + "–" + ist(b) + " IST")
                  .join(", ")}
        </small>
      ))}
    </details>
  );
}
