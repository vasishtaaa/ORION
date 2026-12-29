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
      <div className="orion-aperture" aria-hidden="true" />
      <strong>ORION</strong>
      <button type="button" onClick={() => setDone(true)}>
        Skip intro ↗
      </button>
    </dialog>
  );
}
