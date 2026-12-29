import { useState, useEffect, useRef, ReactNode } from "react";
import { X } from "lucide-react";
export function useLocal<T>(key: string, initial: T) {
  const [value, set] = useState(initial),
    [loaded, ready] = useState(false);
  useEffect(() => {
    try {
      const v = localStorage.getItem("desk." + key);
      if (v !== null) set(JSON.parse(v));
    } catch {}
    ready(true);
  }, [key]);
  useEffect(() => {
    if (loaded)
      try {
        localStorage.setItem("desk." + key, JSON.stringify(value));
      } catch {
        window.dispatchEvent(new Event("desk:quota"));
      }
  }, [key, value, loaded]);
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
    d.showModal();
    return () => d.close();
  }, []);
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
