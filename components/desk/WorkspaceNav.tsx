"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Blocks,
  Building2,
  CalendarDays,
  ChartCandlestick,
  Compass,
  Earth,
  FlaskConical,
  House,
  LayoutGrid,
  LogIn,
  Maximize,
  Minimize,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Star,
  TrendingUp,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import type { useDevice } from "./Device";
import { useLocal } from "./state";
import "./navigation.css";

const primary = [
  ["terminal", "Terminal", ChartCandlestick, "Charts and trades"],
  ["screener", "Discover", Compass, "Stock screener"],
  ["dashboard", "Portfolio", Wallet, "Paper positions"],
  ["news", "News", Newspaper, "Market headlines"],
  ["analyst", "Ask", Sparkles, "Research assistant"],
] as const;
export const workspacePaths = primary.map(([url]) => url);

const rail = [
  ...primary,
  ["stocks", "Companies", Building2, "Company reports"],
  ["watchlist", "Watchlist", Star, "Saved companies"],
  ["earnings", "Earnings", CalendarDays, "Board meetings"],
  ["economic-events", "Calendar", Earth, "Economic events"],
  ["telemetry", "Data status", Activity, "Source coverage"],
] as const;
const pages = [
  ...rail,
  ["playground", "Playground", FlaskConical, "Historical simulation"],
  ["markets", "Markets", Activity, "Market overview"],
  ["movers", "Movers", TrendingUp, "Gainers and losers"],
  ["sectors", "Sectors", Blocks, "Sector performance"],
  ["login", "Sign in", LogIn, "Account access"],
  ["signup", "Create an account", UserPlus, "Sign up"],
  ["", "Home", House, "About ORION"],
] as const;

function subscribeFullscreen(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}

function ScreenControl() {
  const state = useSyncExternalStore(
    subscribeFullscreen,
    () => (document.fullscreenEnabled ? !!document.fullscreenElement : null),
    () => null,
  );
  const [error, setError] = useState(false);
  if (state === null) return null;
  const label = state
    ? "Exit workspace full screen"
    : "Enter workspace full screen";
  return (
    <>
      <button
        title={label}
        aria-label={label}
        onBlur={() => setError(false)}
        onClick={async () => {
          setError(false);
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
          } catch {
            setError(true);
          }
        }}
      >
        {state ? <Minimize /> : <Maximize />}
      </button>
      {error && (
        <small className="screen-error" role="status">
          Full screen unavailable
        </small>
      )}
    </>
  );
}

export function WorkspaceNav({
  path,
  show,
  swipe,
  alertCount = 0,
}: {
  path: string;
  show: (modal: string) => void;
  swipe: ReturnType<typeof useDevice>["swipe"];
  alertCount?: number;
}) {
  const [open, switchPages] = useState(false);
  const [navCompact, setNavCompact] = useLocal("navCompact", false);
  const active = ["markets", "movers", "sectors"].includes(path)
    ? "screener"
    : path;
  const current = pages.find(([url]) => url === path)?.[1];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== "j" ||
        e.altKey ||
        e.shiftKey
      )
        return;
      e.preventDefault();
      if (!e.repeat && !document.querySelector("dialog[open]"))
        switchPages(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <header className="desk-toolbar">
        <Link prefetch={false} className="word" href="/">
          <i aria-hidden="true" />
          ORION
        </Link>
        <button
          className="jump-trigger"
          onClick={() => switchPages(true)}
          aria-label="Switch page"
          aria-keyshortcuts="Control+j Meta+j"
          aria-haspopup="dialog"
        >
          <LayoutGrid />
          {current}
          <kbd>Ctrl J</kbd>
        </button>
        <Link
          prefetch={false}
          className="replay-link"
          href="/playground"
          title="Playground"
          aria-label="Playground"
        >
          <FlaskConical size={17} />
          <span>Playground</span>
        </Link>
        <button
          className="desk-find"
          aria-label="Search"
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+k Meta+k"
          title="Search (Ctrl K)"
          onClick={() => show("Search")}
        >
          <Search />
          <span>Find a stock</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          className="alerts-trigger"
          aria-label="Alerts"
          aria-haspopup="dialog"
          title={
            alertCount > 0 ? `Alerts (${alertCount} reached)` : "Alerts"
          }
          onClick={() => show("Alerts")}
        >
          <Bell aria-hidden="true" />
          {alertCount > 0 && (
            <span className="alert-badge" aria-hidden="true">
              {alertCount > 9 ? "9+" : alertCount}
            </span>
          )}
        </button>
        <button
          aria-label="Settings"
          aria-haspopup="dialog"
          title="Settings"
          onClick={() => show("Settings")}
        >
          <Settings />
        </button>
        <ScreenControl />
      </header>
      <nav
        className="desk-navigation"
        aria-label="Workspaces"
        data-compact={navCompact ? "true" : "false"}
        {...swipe}
      >
        {rail.map(([url, title, Icon], i) => (
          <Link
            key={url}
            href={"/" + url}
            prefetch={false}
            title={navCompact ? title : undefined}
            className={i >= primary.length ? "secondary-page" : undefined}
            aria-current={
              path === url ? "page" : active === url ? "location" : undefined
            }
          >
            <Icon aria-hidden="true" />
            <span className="nav-label">{title}</span>
          </Link>
        ))}
        <button
          aria-label="Switch page"
          aria-haspopup="dialog"
          className="dock-pages"
          onClick={() => switchPages(true)}
        >
          <LayoutGrid />
          Pages
        </button>
        <button
          type="button"
          className="nav-collapse"
          aria-label={navCompact ? "Expand navigation" : "Collapse navigation"}
          aria-expanded={!navCompact}
          title={navCompact ? "Expand navigation" : "Collapse navigation"}
          onClick={() => setNavCompact(!navCompact)}
        >
          {navCompact ? (
            <PanelLeftOpen aria-hidden="true" />
          ) : (
            <PanelLeftClose aria-hidden="true" />
          )}
        </button>
      </nav>
      {open && <PageSwitcher path={path} close={() => switchPages(false)} />}
    </>
  );
}

function PageSwitcher({ path, close }: { path: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState("");
  const [index, select] = useState(0);
  const router = useRouter();
  const results = pages.filter(([url, name, , description]) =>
    [name, url, description]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const initialPath = useRef(path);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    if (path !== initialPath.current) closeRef.current();
  }, [path]);
  useEffect(() => {
    const el = dialog.current!;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    el.showModal();
    return () => {
      el.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    dialog.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [query, index]);
  function go(url: string) {
    close();
    router.push("/" + url);
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Switch page"
      className="page-switcher"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="page-search">
        <Search size={19} />
        <input
          type="search"
          role="combobox"
          aria-label="Find a page"
          placeholder="Find a page"
          aria-controls="workspace-pages"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={
            results.length ? "workspace-page-" + index : undefined
          }
          value={query}
          onChange={(e) => {
            search(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape") {
              e.preventDefault();
              close();
              return;
            }
            if (!results.length) return;
            if (e.key === "Enter") {
              e.preventDefault();
              go(results[index][0]);
            } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              select(
                (index + (e.key === "ArrowUp" ? -1 : 1) + results.length) %
                  results.length,
              );
            }
          }}
        />
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      <div role="listbox" aria-label="Pages" id="workspace-pages">
        {results.map(([url, title, Icon, description], i) => (
          <div
            key={url}
            id={"workspace-page-" + i}
            role="option"
            aria-selected={i === index}
            aria-current={url === path ? "page" : undefined}
            onClick={() => go(url)}
          >
            <Icon size={18} />
            <span>{title}</span>
            <small>{url === path ? "Current page" : description}</small>
            <ArrowUpRight size={15} />
          </div>
        ))}
      </div>
      {!results.length && (
        <p role="status">No matching pages. Try “reports” or “charts”.</p>
      )}
      <small>↑ ↓ Select · Enter Open · Esc Close</small>
    </dialog>
  );
}
