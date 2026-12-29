import { useState, useEffect } from "react";
import { cash, last, stocks } from "./market";
import { useLocal } from "./state";

let audio: AudioContext | undefined;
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
        label: s.symbol + " " + (low ? "≤" : "≥") + " " + cash(limit),
        hit: low ? bar.c <= limit : bar.c >= limit,
        key: [s.symbol, limit, low, bar.date].join("/"),
      };
    });
  const hits = rules.filter((x) => x.hit && !seen.includes(x.key));
  const key = hits.map((x) => x.key).join("|");
  const message = hidden
    ? "A price alert was triggered"
    : hits.map((x) => x.label).join(" · ");
  useEffect(() => {
    if (!open || !key || quiet) return;
    try {
      if (localStorage.getItem("desk.delivered") === key) return;
      localStorage.setItem("desk.delivered", key);
      chime();
      if (
        notify &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        new Notification("ORION", { body: message, tag: "orion-price" });
    } catch {
      /* The in-app banner remains available. */
    }
  }, [open, key, quiet, sound, notify, message]);
  if (!open && hidden)
    return (
      <small>
        Alert details are hidden. Turn off privacy mode in settings to edit
        price alerts.
      </small>
    );
  if (open)
    return key && !quiet ? (
      <div className="record" role="status">
        <button onClick={open}>Daily close · {message}</button>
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
        <label>
          {symbol} daily close{" "}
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
        </label>
        <button className="primary">Save alert</button>
      </form>
      <small>
        Checked while ORION is open against the latest available daily bar.
        Focus mode silences banners and notifications.
      </small>
      {rules.map((r) => (
        <div key={r.symbol} className="record">
          {hidden ? "Price alert" : r.label} · {r.hit ? "Reached" : "Waiting"}
          <button
            onClick={() => {
              save({ ...levels, [r.symbol]: 0 });
              if (symbol === r.symbol) input("");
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
        onClick={async () => {
          if (notify) return push(false);
          if (
            !("Notification" in window) ||
            (await Notification.requestPermission()) !== "granted"
          )
            return say("Browser notifications unavailable or blocked.");
          push(true);
        }}
      >
        Browser notifications
      </button>
      <small role="status">{status}</small>
    </div>
  );
}
