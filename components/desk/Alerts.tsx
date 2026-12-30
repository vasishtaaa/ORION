import { useState, useEffect } from "react";
import { cash, date, last, stocks } from "./market";
import { useLocal } from "./state";

let audio: AudioContext | undefined;
// Retain the original pipe-separated format for previously delivered alerts.
let sessionDeliveries: string | undefined;
function newHits<T extends { key: string }>(hits: T[]) {
  let history = "";
  try {
    history = sessionDeliveries ?? localStorage.getItem("desk.delivered") ?? "";
  } catch {
    // Storage may be unavailable in this tab.
  }
  const delivered = new Set(history.split("|").filter(Boolean));
  const fresh = hits.filter((hit) => !delivered.has(hit.key));
  if (fresh.length) {
    const next = [...delivered, ...fresh.map((hit) => hit.key)]
      .slice(-120)
      .join("|");
    try {
      localStorage.setItem("desk.delivered", next);
      sessionDeliveries = undefined;
    } catch {
      sessionDeliveries = next;
    }
  }
  return fresh;
}
function chime() {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator(),
    gain = audio.createGain();
  gain.gain.value = 0.035;
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.38);
  tone.frequency.value = 660;
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.4);
}
export function Alerts({
  symbol,
  hidden,
  open,
}: {
  symbol: string;
  hidden: boolean;
  open?: () => void;
}) {
  const [levels, save] = useLocal<Record<string, number>>("alerts", {});
  const [down, flip] = useLocal<Record<string, boolean>>("below", {});
  const [quiet, focus] = useLocal("focus", false),
    [sound, switchSound] = useState(!!audio && audio.state === "running"),
    [notify, push] = useLocal("notify", false);
  const [seen, ack] = useLocal<string[]>("dismissed", []);
  const [asking, setAsking] = useState(false);
  const stock = stocks.find((s) => s.symbol === symbol);
  const current = stock && last(stock);
  const [price, input] = useState(levels[symbol]?.toString() || ""),
    [below, side] = useState(!!down[symbol]),
    [status, say] = useState("");
  const rules = stocks
    .filter((s) => levels[s.symbol] > 0)
    .map((s) => {
      const limit = levels[s.symbol],
        low = down[s.symbol],
        bar = last(s);
      return {
        symbol: s.symbol,
        label:
          s.symbol +
          " " +
          (low ? "at or below" : "at or above") +
          " " +
          cash(limit),
        close: date(bar.date) + " close " + cash(bar.c),
        hit: low ? bar.c <= limit : bar.c >= limit,
        key: [s.symbol, limit, low, bar.date].join("/"),
      };
    });
  const hits = rules.filter((x) => x.hit && !seen.includes(x.key));
  const describe = (alerts: typeof hits) =>
    hidden
      ? "Price alert reached"
      : alerts.map((x) => x.label + " · " + x.close).join(" • ");
  useEffect(() => {
    if (!open || !hits.length || quiet) return;
    const fresh = newHits(hits);
    if (!fresh.length) return;
    try {
      chime();
      if (
        notify &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        new Notification("ORION", {
          body: describe(fresh),
          tag: "orion-price",
        });
    } catch {
      /* The in-app banner remains available. */
    }
  });
  if (!open && hidden)
    return (
      <small>
        Alert details are hidden. Turn off privacy mode in settings to edit
        price alerts.
      </small>
    );
  if (open)
    return hits.length && !quiet ? (
      <div className="record" role="status">
        <button onClick={open}>
          Daily close ·{" "}
          {hidden || hits.length === 1
            ? describe(hits)
            : hits.length + " alerts reached · View details"}
        </button>
        <button
          onClick={() => ack([...seen, ...hits.map((h) => h.key)].slice(-120))}
        >
          Dismiss
        </button>
      </div>
    ) : null;
  return (
    <div className="stack">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!(Number(price) > 0 && Number.isFinite(+price))) return;
          flip({ ...down, [symbol]: below });
          save({ ...levels, [symbol]: +price });
          ack(seen.filter((k) => !k.startsWith(symbol + "/")));
          say("Alert saved.");
        }}
      >
        <strong>{symbol} daily close</strong>
        {current && (
          <small>
            BSE · {date(current.date)} · {cash(current.c)}
          </small>
        )}
        <div className="flexrow">
          <select
            aria-label="Alert direction"
            value={below ? "below" : "above"}
            onChange={(e) => side(e.target.value === "below")}
          >
            <option value="above">At or above</option>
            <option value="below">At or below</option>
          </select>
          <input
            aria-label="Alert price"
            type="number"
            placeholder="Price in INR"
            min=".01"
            step=".01"
            required
            value={price}
            onChange={(e) => input(e.target.value)}
          />
        </div>
        <button className="primary">Save alert</button>
      </form>
      <small>
        Checked while ORION is open against the latest available daily bar.
        Focus mode silences banners and notifications.
      </small>
      {rules.map((r) => (
        <div key={r.symbol} className="record">
          <div>
            {r.label}
            <small>{r.close}</small>
            <strong>
              {!r.hit
                ? "Waiting"
                : seen.includes(r.key)
                  ? "Reached · Dismissed"
                  : "Reached"}
            </strong>
          </div>
          <button
            aria-label={"Remove " + r.symbol + " alert"}
            onClick={() => {
              save({ ...levels, [r.symbol]: 0 });
              if (symbol === r.symbol) input("");
              say(r.symbol + " alert removed.");
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <button aria-pressed={quiet} onClick={() => focus(!quiet)}>
        Focus mode
      </button>
      <button
        aria-pressed={sound}
        onClick={async () => {
          if (!sound) {
            try {
              audio ??= new AudioContext();
              await audio.resume();
              chime();
            } catch {
              say("Audio unavailable.");
              return;
            }
          }
          if (sound) {
            void audio?.close();
            audio = undefined;
          }
          switchSound(!sound);
        }}
      >
        Sound · enable per session
      </button>
      <button
        aria-pressed={notify}
        disabled={asking}
        onClick={async () => {
          if (notify) {
            push(false);
            return say("Browser notifications off.");
          }
          setAsking(true);
          try {
            if (!("Notification" in window))
              return say("Browser notifications unavailable.");
            const permission =
              Notification.permission === "default"
                ? await Notification.requestPermission()
                : Notification.permission;
            if (permission !== "granted")
              return say(
                "Notifications are off. Check site permissions in your browser.",
              );
            push(true);
            say("Browser notifications on while ORION is open.");
          } catch {
            say("Browser notifications unavailable. In-app alerts still work.");
          } finally {
            setAsking(false);
          }
        }}
      >
        Browser notifications
      </button>
      <small role="status">{status}</small>
    </div>
  );
}
