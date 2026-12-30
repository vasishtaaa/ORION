"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { QuoteReader } from "./Wire";
import { flip, useLocal } from "./state";
import styles from "./StockDirectory.module.css";

type Exchange = "BSE" | "NSE";
type Search = { q: string; exchange: Exchange | "All" };
type Equity = {
  name: string;
  symbol: string;
  exchange: Exchange;
  isin: string;
  series?: string;
  code?: string;
};
type Page = { time: number; items: Equity[]; total: number; stale: boolean };
const pageSize = 25;
const pinLimit = 50;
const timestamp = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "medium",
  }) + " IST";

export function StockDirectory({ q, exchange }: Search) {
  const [lite] = useLocal("lite", false);
  const [hidden] = useLocal("privacy", false);
  const [pins, setPins] = useLocal<string[]>("equityPins", []);
  const [only, filter] = useState(false);
  const pinned = only && !hidden;
  if (lite)
    return (
      <small role="status">Stock directory paused in low bandwidth mode.</small>
    );
  return (
    <section className={styles.directory} aria-label="Stock directory">
      <div className="flexrow">
        <strong>Listed equities</strong>
        {!hidden && (
          <button
            type="button"
            aria-pressed={pinned}
            onClick={() => filter(!only)}
          >
            <Star aria-hidden /> Pinned only · {pins.length}
          </button>
        )}
      </div>
      {!hidden && pins.length >= pinLimit && (
        <small>Pin limit reached. Unpin a stock to add another.</small>
      )}
      {pinned && pins.length === 0 ? (
        <small role="status">
          No pins yet. Turn off Pinned only and select a star to save a listing
          on this device.
        </small>
      ) : (
        <Results
          key={JSON.stringify([q, exchange, pinned && pins])}
          q={q}
          exchange={exchange}
          pinned={pinned}
          pins={pins}
          toggle={
            hidden
              ? undefined
              : (id) => setPins((prev) => flip(prev, id).slice(0, pinLimit))
          }
        />
      )}
    </section>
  );
}

function Results({
  q,
  exchange,
  pinned,
  pins,
  toggle,
}: Search & {
  pinned: boolean;
  pins: string[];
  toggle?: (id: string) => void;
}) {
  const [watch, select] = useState("");
  const [offset, go] = useState(0);
  const [attempt, retry] = useState(0);
  const [page, update] = useState<Page | null>();
  const top = useRef<HTMLDivElement>(null);
  const params = new URLSearchParams({
    q,
    group: exchange,
    offset: String(offset),
  });
  if (pinned) params.set("pins", pins.join(","));
  const url = "/api/instruments?" + params;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) update(data);
      } catch {
        if (!controller.signal.aborted) update(null);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, attempt]);
  function change(next: number) {
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "nearest" });
    update(undefined);
    go(next);
    if (offset === next) retry(attempt + 1);
  }
  const pager = page && page.total > pageSize && (
    <div
      className={styles.pager}
      role="group"
      aria-label="Stock directory pages"
    >
      <button
        type="button"
        disabled={!offset}
        onClick={() => change(offset - pageSize)}
      >
        <ChevronLeft aria-hidden /> Previous
      </button>
      <small>
        {offset / pageSize + 1} / {Math.ceil(page.total / pageSize)}
      </small>
      <button
        type="button"
        disabled={offset + pageSize >= page.total}
        onClick={() => change(offset + pageSize)}
      >
        Next <ChevronRight aria-hidden />
      </button>
    </div>
  );
  return (
    <>
      <div ref={top} tabIndex={-1} role="status">
        {page ? (
          <small>
            {exchange === "All" ? "BSE & NSE" : exchange} ·{" "}
            {page.stale ? "Cached copy · " : ""}Retrieved {timestamp(page.time)}
            <br />
            {page.items.length
              ? offset +
                1 +
                "–" +
                (offset + page.items.length) +
                " of " +
                page.total.toLocaleString("en-IN") +
                " listings"
              : "No matching listings"}
            {" · Read-only quotes"}
          </small>
        ) : (
          <small>
            {page === null
              ? "Stock directory unavailable."
              : "Searching stocks…"}
          </small>
        )}
      </div>
      {page === null && (
        <button type="button" onClick={() => change(offset)}>
          Retry
        </button>
      )}
      {page && !page.items.length && offset > 0 && (
        <button type="button" onClick={() => change(0)}>
          First page
        </button>
      )}
      {pager}
      {page?.items.map((stock) => {
        const id = stock.exchange + ":" + (stock.isin || stock.code);
        const saved = pins.includes(id);
        return (
          <div key={id} className={styles.listing}>
            <div>
              <div className={styles.symbol}>
                <span>{stock.exchange}</span>
                <strong>{stock.symbol}</strong>
              </div>
              <div>{stock.name}</div>
              <small>
                {stock.code && "Code " + stock.code + " · "}
                {stock.series && "Series " + stock.series + " · "}
                {stock.isin ? "ISIN " + stock.isin : "ISIN unavailable"}
              </small>
              {stock.isin ? (
                <>
                  <button
                    aria-pressed={watch === id}
                    onClick={() => select(watch === id ? "" : id)}
                  >
                    {watch === id ? "Close quote" : "Watch quote · Live paper"}
                  </button>
                  {watch === id && (
                    <QuoteReader
                      key={id}
                      symbol={stock.symbol}
                      instrument={stock.exchange + "_EQ|" + stock.isin}
                    />
                  )}
                </>
              ) : (
                <small>Quote unavailable</small>
              )}
            </div>
            {toggle && (
              <button
                type="button"
                aria-label={"Pin " + stock.exchange + " " + stock.symbol}
                aria-pressed={saved}
                disabled={!saved && pins.length >= pinLimit}
                onClick={() => toggle(id)}
              >
                <Star aria-hidden fill={saved ? "currentColor" : "none"} />
              </button>
            )}
          </div>
        );
      })}
      {page && page.items.length > 4 && pager}
    </>
  );
}
