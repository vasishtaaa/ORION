"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { account, accountsEnabled } from "./auth";
import styles from "@/components/layout/AccessPage.module.css";

const AuthUserContext = createContext<string | undefined>(undefined);
export function useAuthUserId() {
  return useContext(AuthUserContext);
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [userId, setUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!accountsEnabled || !account) return;
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) setTimedOut(true);
    }, 10000);
    const { data } = account.onAuthStateChange((_, session) => {
      settled = true;
      clearTimeout(timer);
      setTimedOut(false);
      setReady(true);
      const user = session?.user;
      setUserId(user && !user.is_anonymous ? user.id : undefined);
    });
    return () => {
      settled = true;
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [retryKey]);

  if (ready && userId) {
    return (
      <AuthUserContext.Provider value={userId}>
        {children}
      </AuthUserContext.Provider>
    );
  }

  return (
    <main id="main-content" className={styles.access}>
      <Link prefetch={false} href="/" className={styles.brand} aria-label="ORION home">
        <i aria-hidden="true" /> ORION
      </Link>
      <section aria-labelledby="gate-heading">
        <h1 id="gate-heading">
          {!accountsEnabled
            ? "Sign-in unavailable"
            : timedOut
              ? "Session check timed out"
              : ready
                ? "Sign in required"
                : "Checking session…"}
        </h1>
        {!accountsEnabled ? (
          <p role="status">
            Account access is temporarily unavailable. Guest access has been
            disabled.
          </p>
        ) : timedOut ? (
          <>
            <p role="status">
              Could not verify your session in time. Retry or sign in again.
            </p>
            <button
              type="button"
              onClick={() => {
                setTimedOut(false);
                setRetryKey((n) => n + 1);
              }}
            >
              Retry session check
            </button>
          </>
        ) : ready ? (
          <>
            <p>
              Sign in with your ORION account to access the terminal, research
              tools and paper trading simulations.
            </p>
            <Link className={styles.enter} href="/login" prefetch={false}>
              Sign in <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <p>
              New to ORION?{" "}
              <Link prefetch={false} href="/signup">
                Create an account
              </Link>
            </p>
          </>
        ) : (
          <p role="status">Verifying your ORION account…</p>
        )}
        <small>Account required · Paper trading only</small>
      </section>
    </main>
  );
}
