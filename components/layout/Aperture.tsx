"use client";
import { useEffect, useRef, useState } from "react";

import { Pause, Play, Menu, X } from "lucide-react";

export function HomeMenu() {
  const [open, show] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="home-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) show(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          show(false);
          button.current?.focus();
        }
      }}
    >
      <button
        aria-controls="mobile-links"
        aria-expanded={open}
        aria-label="Page menu"
        ref={button}
        onClick={() => show(!open)}
      >
        {open ? <X size={19} /> : <Menu size={19} />}
      </button>
      <nav
        id="mobile-links"
        aria-label="Page sections"
        hidden={!open}
        onClick={() => show(false)}
      >
        <a href="#workspace">Workspace</a>
        <a href="#approach">Approach</a>
        <a href="#questions">FAQ</a>
      </nav>
    </div>
  );
}

export function Aperture() {
  const [paused, pause] = useState(false);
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
  return (
    <div className="aperture-stage">
      <div ref={stage} className="aperture-art" aria-hidden="true" />
      <button
        className="art-control"
        aria-label={paused ? "Play artwork" : "Pause artwork"}
        onClick={() => {
          const next = !paused;
          pause(next);
          stage.current?.dispatchEvent(
            new CustomEvent("art-motion", { detail: !next }),
          );
        }}
      >
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
    </div>
  );
}
