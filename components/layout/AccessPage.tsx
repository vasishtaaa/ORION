import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Account } from "@/components/desk/Account";
import styles from "./AccessPage.module.css";

export function AccessPage({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  return (
    <main id="main-content" className={styles.access}>
      <Link prefetch={false} href="/" className={styles.brand} aria-label="ORION home">
        <i aria-hidden="true" /> ORION
      </Link>
      <section aria-labelledby="access-heading">
        <h1 id="access-heading">
          {signup ? "Create an account" : "Sign in to ORION"}
        </h1>
        <p>
          {signup
            ? "Back up your watchlists, comparisons and chart settings across devices."
            : "Use a passkey, Google or a secure email link."}
        </p>
        <Account mode={mode} />
        <p>
          {signup ? "Already registered? " : "New to ORION? "}
          <Link prefetch={false} href={signup ? "/login" : "/signup"}>
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
        <Link className={styles.enter} href="/terminal" prefetch={false}>
          Open terminal <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
        <small>Guest access available · Paper trading only</small>
      </section>
    </main>
  );
}
