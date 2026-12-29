import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
type Prompt = Event & { prompt: () => Promise<void> };
const narrow = () => matchMedia("(max-width: 940px)");
function onResize(notify: () => void) {
  const m = narrow();
  m.addEventListener("change", notify);
  return () => m.removeEventListener("change", notify);
}
export function useDevice(
  path: string,
  routes: readonly string[],
  lite: boolean,
) {
  const small = useSyncExternalStore(
    onResize,
    () => narrow().matches,
    () => false,
  );
  const router = useRouter(),
    start = useRef<{ x: number; y: number } | null>(null);
  const [install, setInstall] = useState<Prompt>();
  useEffect(() => {
    const prompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as Prompt);
    };
    window.addEventListener("beforeinstallprompt", prompt);
    if (location.protocol === "https:" && "serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => window.removeEventListener("beforeinstallprompt", prompt);
  }, []);
  useEffect(() => {
    if (
      lite ||
      !matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)")
        .matches
    )
      return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = (e.target as HTMLElement)?.closest?.<HTMLElement>(
          ".od .pane",
        );
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty(
          "--glint",
          (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%",
        );
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [lite]);
  return {
    small,
    prompt: install && (
      <button
        onClick={() => {
          void install.prompt();
          setInstall(undefined);
        }}
      >
        Install ORION
      </button>
    ),
    swipe: {
      onTouchCancel: () => {
        start.current = null;
      },
      onTouchStart: (e: React.TouchEvent) => {
        const t = e.touches[0];
        start.current =
          e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      },
      onTouchEnd: (e: React.TouchEvent) => {
        const from = start.current;
        start.current = null;
        if (!from || e.touches.length) return;
        const to = e.changedTouches[0],
          dx = to.clientX - from.x;
        if (Math.abs(dx) < 55 || Math.abs(to.clientY - from.y) > 35) return;
        const index = routes.indexOf(path);
        const route = routes[index + (dx < 0 ? 1 : -1)];
        if (index >= 0 && route) {
          e.preventDefault();
          router.push("/" + route);
        }
      },
    },
  };
}
