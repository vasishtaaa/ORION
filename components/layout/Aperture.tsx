"use client";
import { useEffect, useRef } from "react";

export function Aperture() {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = stage.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let lite = false;
    try {
      lite = localStorage.getItem("desk.lite") === "true";
    } catch {}
    if (
      lite ||
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData
    )
      return;
    let stop: (() => void) | undefined,
      stale = false;
    function load() {
      if (motion.matches) {
        stop?.();
        stop = undefined;
        return;
      }
      import("./apertureScene")
        .then(({ mount }) => {
          if (!stale && !motion.matches && !stop) stop = mount(host);
        })
        .catch(() => {
          /* Static optical artwork remains visible. */
        });
    }
    load();
    motion.addEventListener("change", load);
    return () => {
      stale = true;
      stop?.();
      motion.removeEventListener("change", load);
    };
  }, []);
  return <div ref={stage} className="aperture-art" aria-hidden="true" />;
}
