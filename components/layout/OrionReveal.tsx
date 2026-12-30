"use client";

import { useEffect, useRef, useState } from "react";

export function OrionReveal() {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || done) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setDone(true);
    let seen = false;
    try {
      seen = sessionStorage.getItem("orion.entrance") === "1";
    } catch {}
    let lite = false;
    try {
      lite = localStorage.getItem("desk.lite") === "true";
    } catch {}
    if (
      motion.matches ||
      seen ||
      lite ||
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData ||
      window.location.hash ||
      !dialog.showModal
    ) {
      dialog.hidden = true;
      const frame = requestAnimationFrame(finish);
      return () => cancelAnimationFrame(frame);
    }
    dialog.showModal();
    const timer = window.setTimeout(finish, 3500);
    motion.addEventListener("change", finish);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change", finish);
      dialog.close();
    };
  }, [done]);

  useEffect(() => {
    if (done) {
      try {
        sessionStorage.setItem("orion.entrance", "1");
      } catch {}
    }
  }, [done]);

  if (done) return null;
  return (
    <dialog
      className="orion-boot"
      data-orion-boot
      ref={ref}
      aria-label="ORION introduction"
      onAnimationEnd={(event) => {
        if (event.animationName === "orionUnveil") setDone(true);
      }}
      onCancel={() => setDone(true)}
    >
      <div className="intro-lockup">
        <svg
          className="intro-bridge"
          aria-hidden="true"
          viewBox="0 0 600 126"
          fill="none"
          stroke="currentColor"
        >
          <path pathLength="1" d="M0 112 H600 M50 118 H550" />
          {[202, 398].map((x) => (
            <g key={x}>
              <path
                pathLength="1"
                d={`M${x - 11} 118 l10 -110 h2 l10 110`}
                strokeWidth="2"
              />
              {Array.from({ length: 8 }, (_, i) => (
                <path
                  key={i}
                  pathLength="1"
                  opacity={1 - i * 0.075}
                  style={{ animationDelay: `${180 + i * 55}ms` }}
                  d={`M${x - 96 + i * 11} 112 L${x} ${12 + i * 9} L${x + 96 - i * 11} 112`}
                />
              ))}
            </g>
          ))}
        </svg>
        <strong>ORION</strong>
        <span>Indian equity research</span>
      </div>
      <button type="button" onClick={() => setDone(true)}>
        Skip intro ↗
      </button>
    </dialog>
  );
}
