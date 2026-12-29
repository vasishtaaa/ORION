import { useEffect, useState } from "react";
import type { Listing } from "@/app/api/instruments/catalog";
import { date, cash } from "./market";
import { useLocal, flip } from "./state";
import { Star } from "lucide-react";
type Page = { items: Listing[]; time: number; total: number };
function Preview({ listing: x }: { listing: Listing }) {
  const [quote, show] = useState("");
  return (
    <details>
      <summary>{x.type === "Index" ? x.name : x.symbol}</summary>
      <small>
        {x.name}
        {x.expiry ? " · Expires " + date(x.expiry) + " · Lot " + x.lot : ""}
      </small>
      <button
        onClick={async () => {
          show("Checking quote…");
          try {
            const res = await fetch(
              "/api/upstox/quote?instrument=" + encodeURIComponent(x.id),
              { cache: "no-store" },
            );
            const { price, time, state } = await res.json();
            show(
              state === "connected"
                ? (x.type === "Index"
                    ? price.toLocaleString("en-IN") + " pts"
                    : cash(price)) +
                    " · " +
                    new Date(time).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    }) +
                    " IST · May be delayed"
                : state === "disconnected"
                  ? "Connect Upstox in Terminal first."
                  : "Quote unavailable.",
            );
          } catch {
            show("Quote unavailable.");
          }
        }}
      >
        Check Upstox quote
      </button>
      <small role="status">{quote}</small>
    </details>
  );
}
export function Instruments({ q, group }: { q: string; group: string }) {
  const [page, update] = useState<Page | null>(),
    [stars, star] = useLocal<string[]>("nseStars", []),
    [lite] = useLocal("lite", false);
  useEffect(() => {
    if (lite) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          "/api/instruments?" + new URLSearchParams({ q, group }),
          { signal: controller.signal },
        );
        if (!res.ok) throw Error();
        update(await res.json());
      } catch {
        if (!controller.signal.aborted) update(null);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, group, lite]);
  if (lite) return <small>NSE catalog paused in low bandwidth mode.</small>;
  if (!page)
    return (
      <small role="status">
        {page === null ? "NSE directory unavailable" : "Searching NSE…"}
      </small>
    );
  return (
    <>
      <small>
        Upstox · NSE · Retrieved {date(page.time)} · {page.items.length} of{" "}
        {page.total} results. Refine by expiry or strike. Quotes only.
      </small>
      {[...page.items]
        .sort(
          (a, b) => Number(stars.includes(b.id)) - Number(stars.includes(a.id)),
        )
        .map((x) => (
          <div className="record" key={x.id}>
            <Preview listing={x} />
            <button
              aria-label={"Pin " + x.symbol}
              aria-pressed={stars.includes(x.id)}
              onClick={() => star(flip(stars, x.id))}
            >
              <Star />
            </button>
          </div>
        ))}
    </>
  );
}
