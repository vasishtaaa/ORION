"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { account, accountsEnabled } from "./auth";
import { AccountBackup } from "./AccountBackup";
import { AccountAccess } from "./AccountAccess";
import { useLocal } from "./state";
import type { User } from "@supabase/supabase-js";
export function Account({
  mode = "settings",
}: {
  mode?: "settings" | "login" | "signup";
}) {
  const standalone = mode !== "settings";
  const [ready, setReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState(""),
    [code, input] = useState(""),
    [pending, busy] = useState(false),
    [message, say] = useState("");
  const [factor, challenge] = useState<{ id: string; qr?: string }>();
  const [hidden] = useLocal("privacy", false);
  useEffect(() => {
    if (!accountsEnabled) return;
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) setTimedOut(true);
    }, 10000);
    const listener = account?.onAuthStateChange((_, s) => {
      settled = true;
      clearTimeout(timer);
      setTimedOut(false);
      setReady(true);
      setUser(s?.user ?? null);
      if (!s) challenge(undefined);
    });
    return () => {
      settled = true;
      clearTimeout(timer);
      listener?.data.subscription.unsubscribe();
    };
  }, [retryKey]);
  if (!accountsEnabled && !standalone)
    return (
      <>
        <small>
          Guest workspace · Account access is unavailable. Notes, paper orders
          and settings stay on this browser.
        </small>
        <AccountBackup />
      </>
    );
  if (accountsEnabled && !ready) {
    if (timedOut)
      return (
        <div className="stack" role="status">
          <p>
            Session check is taking longer than expected. You can retry or
            continue researching in guest mode.
          </p>
          <div className="flexrow tools">
            <button
              onClick={() => {
                setTimedOut(false);
                setRetryKey((n) => n + 1);
              }}
            >
              Retry session check
            </button>
            <Link href="/terminal">Continue as guest</Link>
          </div>
        </div>
      );
    return <p role="status">Checking session…</p>;
  }
  const auth = account;
  const run = async (
    action: () => Promise<{ error: unknown }>,
    ok = "Done",
  ) => {
    busy(true);
    say("");
    try {
      const { error } = await action();
      if (error) throw error;
      say(ok);
    } catch {
      say(
        "Couldn’t complete this request. Check your connection and sign-in method.",
      );
    } finally {
      busy(false);
    }
  };
  const enrolled = user?.factors?.find(
    (f) => f.factor_type === "totp" && f.status === "verified",
  );
  const callback = () => location.origin + "/terminal";
  if (standalone && user)
    return (
      <div className="stack" role="status">
        <p>
          You’re signed in. Manage passkeys and two-step verification in
          Settings under Account &amp; security.
        </p>
        <Link
          className="primary"
          href="/terminal"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            justifySelf: "start",
            color: "#23170f",
            textDecoration: "none",
            fontWeight: 650,
            minHeight: 42,
            padding: "10px 20px",
            borderRadius: 24,
          }}
        >
          Continue to terminal
        </Link>
      </div>
    );
  return (
    <fieldset
      disabled={pending || !auth}
      className="stack"
      style={{ minWidth: 0 }}
    >
      {!user || !auth ? (
        <>
          {!accountsEnabled && (
            <p role="status">
              Account access is unavailable. You can still research companies
              and practise trades as a guest.
            </p>
          )}
          {mode !== "signup" && (
            <button
              className="primary"
              onClick={() => auth && run(() => auth.signInWithPasskey())}
            >
              Sign in with a passkey
            </button>
          )}
          <button
            onClick={() =>
              auth &&
              run(() =>
                auth.signInWithOAuth({
                  provider: "google",
                  options: { redirectTo: callback() },
                }),
              )
            }
          >
            Continue with Google
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!auth) return;
              void run(
                () =>
                  auth.signInWithOtp({
                    email: email.trim(),
                    options: {
                      emailRedirectTo: callback(),
                      shouldCreateUser: mode !== "login",
                    },
                  }),
                "Check your email. Open the link in this browser.",
              );
            }}
          >
            <label>
              {standalone ? "Email address" : "Email access or recovery"}
              <input
                type="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button>
              {mode === "signup" ? "Send sign-up link" : "Send secure link"}
            </button>
          </form>
        </>
      ) : (
        <>
          <small>
            Signed in{!hidden && user.email ? " · " + user.email : ""}
          </small>
          <AccountAccess key={user.id} userId={user.id} />
          {!enrolled && !factor && (
            <button
              onClick={() =>
                run(async () => {
                  const res = await auth.mfa.enroll({
                    factorType: "totp",
                    friendlyName: "ORION " + Date.now(),
                  });
                  if (res.data)
                    challenge({ id: res.data.id, qr: res.data.totp.qr_code });
                  return res;
                }, "Scan with your authenticator and verify the code.")
              }
            >
              Set up two-step verification
            </button>
          )}
          {(factor || enrolled) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const r = await auth.mfa.challengeAndVerify({
                    factorId: (factor || enrolled)!.id,
                    code,
                  });
                  if (!r.error) {
                    challenge(undefined);
                    input("");
                    await auth.refreshSession();
                  }
                  return r;
                }, "Verified");
              }}
            >
              {factor?.qr?.trim().toLowerCase().startsWith("data:image/") && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={factor.qr.trim()}
                  alt="Authenticator enrollment QR code"
                  width={180}
                  height={180}
                  style={{
                    width: 180,
                    height: 180,
                    background: "#fff",
                    borderRadius: 12,
                    padding: 8,
                    objectFit: "contain",
                  }}
                />
              )}
              <label>
                Authenticator code
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  required
                  value={code}
                  onChange={(e) => input(e.target.value)}
                />
              </label>
              <button>Verify session</button>
            </form>
          )}
          <small>
            Notes and paper history remain on this browser after sign-out. Other
            devices may retain access until existing tokens expire.
          </small>
          <button
            onClick={() =>
              run(
                () => auth.signOut({ scope: "others" }),
                "Other sessions signed out.",
              )
            }
          >
            Sign out other devices
          </button>
          <button onClick={() => run(() => auth.signOut({ scope: "local" }))}>
            Sign out here
          </button>
        </>
      )}
      <small role="status">{message}</small>
      {!standalone && (
        <AccountBackup key={user?.id ?? "guest"} userId={user?.id} />
      )}
    </fieldset>
  );
}
