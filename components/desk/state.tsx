import {
  useCallback,
  useMemo,
  useSyncExternalStore,
  useEffect,
  useRef,
  ReactNode,
  SetStateAction,
} from "react";
import { X } from "lucide-react";

const volatile = new Map<string, string>();
function read(key: string) {
  try {
    return volatile.get(key) ?? localStorage.getItem(key);
  } catch {
    return volatile.get(key) ?? null;
  }
}
function decode<T>(raw: string | null, initial: T): T {
  try {
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (
        parsed !== null &&
        (initial === null
          ? typeof parsed === "object"
          : typeof parsed === typeof initial) &&
        Array.isArray(parsed) === Array.isArray(initial)
      )
        return parsed;
    }
  } catch {}
  return initial;
}
const initialSnapshot = () => null;
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("desk:change", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("desk:change", update);
  };
}
export function useLocal<T>(name: string, initial: T) {
  const key = "desk." + name;
  const raw = useSyncExternalStore(subscribe, () => read(key), initialSnapshot);
  const fallback = useMemo(() => initial, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo(() => decode(raw, fallback), [raw, fallback]);
  const set = useCallback(
    (next: SetStateAction<T>) => {
      const updated =
        typeof next === "function"
          ? (next as (prev: T) => T)(decode(read(key), fallback))
          : next;
      const data = JSON.stringify(updated);
      try {
        localStorage.setItem(key, data);
        volatile.delete(key);
      } catch {
        volatile.set(key, data);
        window.dispatchEvent(new Event("desk:quota"));
      }
      window.dispatchEvent(new Event("desk:change"));
    },
    [key, fallback],
  );
  return [value, set] as const;
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    d.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    return () => {
      d.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const d = ref.current!;
    d.scrollTop = 0;
    if (title === "Search")
      d.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    else
      d.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.focus({
        preventScroll: true,
      });
  }, [title]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="flexrow">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export const flip = (xs: string[], v: string) =>
  xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v];
