import { stocks } from "./market";

const choices =
  (...values: unknown[]) =>
  (value: unknown) =>
    values.includes(value);
const symbols = (value: unknown, limit: number) =>
  Array.isArray(value) &&
  value.length <= limit &&
  new Set(value).size === value.length &&
  value.every((s) => stocks.some((stock) => stock.symbol === s));
const validators = {
  compact: choices(true, false),
  railClosed: choices(true, false),
  layout: choices("Studio", "Focus", "Watchlist right", "Guided"),
  panel: choices("Side", "Floating", "Bottom", "Full screen"),
  rail: choices("Compact", "Details", "Heatmap", "Sector", "Pinned"),
  days: choices(20, 60, 100),
  kind: choices(0, 1, 2, 3, 4, 5),
  layers: (value: unknown) =>
    Array.isArray(value) &&
    value.length <= 15 &&
    new Set(value).size === value.length &&
    value.every((v) => Number.isInteger(v) && v >= 0 && v < 15),
  pins: (value: unknown) => symbols(value, stocks.length),
  groups: (value: unknown) =>
    Array.isArray(value) &&
    value.length <= 8 &&
    value.every((g) => symbols(g, 5) && g.length > 0),
};
export type Key = keyof typeof validators;
export type Preferences = Partial<Record<Key, unknown>>;
const defaults: Record<Key, unknown> = {
  compact: false,
  railClosed: false,
  layout: "Studio",
  panel: "Side",
  rail: "Compact",
  days: 60,
  kind: 0,
  layers: [0, 1, 2],
  pins: ["INFY", "TCS"],
  groups: [],
};
export const sections = {
  Appearance: ["compact", "layout", "panel", "rail", "railClosed"],
  Charts: ["days", "kind", "layers"],
  Watchlist: ["pins"],
  Comparisons: ["groups"],
} satisfies Record<string, Key[]>;
export type Section = keyof typeof sections;
export const sectionsList = Object.keys(sections) as Section[];

export function validated(source: unknown): Preferences {
  if (!source || typeof source !== "object" || Array.isArray(source))
    throw Error();
  const result: Preferences = {};
  for (const [key, value] of Object.entries(source)) {
    if (!Object.hasOwn(validators, key) || !validators[key as Key](value))
      throw Error();
    result[key as Key] = value;
  }
  if (!Object.keys(result).length) throw Error();
  return result;
}

export function snapshot(selection: Section[], storage: Storage): Preferences {
  const result: Preferences = {};
  for (const section of selection)
    for (const key of sections[section]) {
      const saved = storage.getItem("desk." + key);
      result[key] = saved === null ? defaults[key] : JSON.parse(saved);
    }
  return validated(result);
}

export function restore(preferences: Preferences, storage: Storage) {
  const entries = Object.entries(validated(preferences));
  const saved = new Map<string, string | null>();
  try {
    for (const [name, value] of entries) {
      const key = "desk." + name;
      const old = storage.getItem(key);
      storage.setItem(key, JSON.stringify(value));
      saved.set(key, old);
    }
  } catch (error) {
    for (const [key, value] of saved) {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    }
    throw error;
  }
}
