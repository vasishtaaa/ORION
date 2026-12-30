import { last, stocks } from "./market";

export type Limits = {
  cap: number;
  exposure: number;
  loss: number;
  locked: boolean;
};
export type Trade = {
  symbol: string;
  qty: number;
  price: number;
  at: string;
  session?: string;
  fee?: number;
  stop?: number;
  target?: number;
};
export type Ticket = Required<Omit<Trade, "at">> &
  Limits & { held: number; gross: number; dayPnl: number };
const positive = (n: number) => Number.isFinite(n) && n > 0 && n <= 1e12;
const nonnegative = (n: number) => n === 0 || positive(n);
const round = (n: number) => Math.round(n * 100) / 100;
export function checkOrder(t: Ticket, market = stocks) {
  if (!t || t.locked !== false) return "Paper trading locked";
  const s = market.find((stock) => stock.symbol === t.symbol);
  if (
    !s ||
    !positive(t.price) ||
    last(s).c !== t.price ||
    last(s).date !== t.session
  )
    return "Closing data changed. Reload to review.";
  return checkRisk(t);
}

export function checkRisk(t: Omit<Ticket, "symbol" | "session">) {
  if (t.locked !== false || !positive(t.price)) return "Paper trading locked";
  if (!Number.isSafeInteger(t.qty) || !t.qty || Math.abs(t.qty) > 1e7)
    return "Enter whole shares";
  if (
    !Number.isSafeInteger(t.held) ||
    t.held < 0 ||
    !nonnegative(t.gross) ||
    !Number.isFinite(t.dayPnl)
  )
    return "Check portfolio totals";
  if (!positive(t.cap)) return "Choose a personal order cap";
  const total = round(Math.abs(t.qty) * t.price);
  if (!nonnegative(t.fee) || t.fee > total) return "Check estimated charges";
  if (total + t.fee > t.cap + 1e-7) return "Above your order cap";
  if (t.qty + t.held < 0) return "Insufficient paper shares";
  if (![t.stop, t.target, t.loss, t.exposure].every(nonnegative))
    return "Use positive values for limits";
  if (t.qty < 0 && (t.stop || t.target)) return "Remove exit levels on sales";
  if (t.qty > 0 && t.exposure && round(t.gross + total) > t.exposure)
    return "Above your exposure limit";
  if (t.qty > 0 && t.loss && round(t.dayPnl - t.fee) <= -t.loss)
    return "Daily loss limit reached. You can still reduce holdings.";
  if (t.stop >= t.price || (t.target && t.target <= t.price))
    return "Set a stop below the close and a target above it";
  return "";
}

export function validBook(book: Trade[]) {
  const held = new Map<string, number>();
  return (
    Array.isArray(book) &&
    book.every((t) => {
      if (
        !t ||
        !stocks.some((s) => s.symbol === t.symbol) ||
        !Number.isSafeInteger(t.qty) ||
        !t.qty ||
        !positive(t.price) ||
        ![t.fee ?? 0, t.stop ?? 0, t.target ?? 0].every(nonnegative) ||
        typeof t.at !== "string" ||
        !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(t.at) ||
        !Number.isFinite(Date.parse(t.at)) ||
        (t.session !== undefined && !/^\d{4}-\d\d-\d\d$/.test(t.session))
      )
        return false;
      const q = (held.get(t.symbol) ?? 0) + t.qty;
      held.set(t.symbol, q);
      return q >= 0 && Number.isSafeInteger(q);
    })
  );
}

export function positions(book: Trade[]) {
  return stocks.flatMap((s) => {
    const fills = book.filter((t) => t.symbol === s.symbol);
    if (!fills.length) return [];
    let qty = 0,
      cost = 0,
      realised = 0,
      stop = 0,
      target = 0,
      day = 0;
    const bar = last(s),
      previous = s.bars.at(-2)!.c;
    for (const t of fills) {
      const fee = t.fee ?? 0;
      if (t.qty > 0) {
        cost = (qty * cost + t.qty * t.price + fee) / (qty + t.qty);
        if (!qty || t.stop || t.target) {
          stop = t.stop ?? 0;
          target = t.target ?? 0;
        }
      } else realised += -t.qty * (t.price - cost) - fee;
      qty += t.qty;
      // Legacy fills have no recorded session and are treated as an opening balance.
      day +=
        t.session === bar.date
          ? t.qty * (bar.c - t.price) - fee
          : t.qty * (bar.c - previous);
    }
    return [
      {
        s,
        qty,
        cost,
        realised,
        stop,
        target,
        day,
        value: qty * bar.c,
        pnl: qty * (bar.c - cost),
      },
    ];
  });
}

export function curve(book: Trade[]) {
  if (!book.length || book.some((t) => !t.session)) return [];
  const held = new Set(book.map((t) => t.symbol));
  const symbols = stocks.filter((s) => held.has(s.symbol));
  const start = book.reduce(
    (d, t) => (t.session! < d ? t.session! : d),
    book[0].session!,
  );
  const closes = new Map(
    symbols.map((s) => [s.symbol, new Map(s.bars.map((b) => [b.date, b.c]))]),
  );
  return symbols[0].bars.flatMap(({ date }) => {
    if (date < start || symbols.some((s) => !closes.get(s.symbol)!.has(date)))
      return [];
    let value = 0,
      net = 0;
    for (const t of book) {
      if (t.session! > date) continue;
      value += t.qty * closes.get(t.symbol)!.get(date)!;
      net += t.qty * t.price + (t.fee ?? 0);
    }
    return [{ date, value, pnl: value - net }];
  });
}
