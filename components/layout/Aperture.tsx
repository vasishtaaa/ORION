"use client";
import { useRef, useState } from "react";

import { Menu, X } from "lucide-react";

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
