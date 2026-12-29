"use client";
import { useEffect, useState } from "react";
import { account, accountsEnabled } from "./auth";
import { stocks } from "./market";
import { useLocal } from "./state";
import type { User } from "@supabase/supabase-js";
export function Account() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState(""),
    [code, input] = useState(""),
    [pending, busy] = useState(false),
    [message, say] = useState("");
  const [factor, challenge] = useState<{ id: string; qr?: string }>();
  const [pins, pin] = useLocal("pins", ["INFY", "TCS"]),
    [compact, density] = useLocal("compact", false);
  useEffect(() => {
    const listener = account?.onAuthStateChange((_, s) => {
      setUser(s?.user ?? null);
      if (!s) challenge(undefined);
    });
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  if (!accountsEnabled)
    return (
      <small>
        Guest workspace · Account access is unavailable. Notes, paper orders and
        settings stay on this browser.
      </small>
    );
  if (!account) return null;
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
  const callback = location.origin + "/terminal";
  return (
    <fieldset disabled={pending} className="stack" style={{ minWidth: 0 }}>
      {!user ? (
        <>
          <button
            className="primary"
            onClick={() => run(() => auth.signInWithPasskey())}
          >
            Sign in with a passkey
          </button>
          <button
            onClick={() =>
              run(() =>
                auth.signInWithOAuth({
                  provider: "google",
                  options: { redirectTo: callback },
                }),
              )
            }
          >
            Continue with Google
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  auth.signInWithOtp({
                    email,
                    options: { emailRedirectTo: callback },
                  }),
                "Check your email. Open the link in this browser.",
              );
            }}
          >
            <label>
              Email access or recovery
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button>Send secure link</button>
          </form>
        </>
      ) : (
        <>
          <small>Signed in · {user.email}</small>
          <button
            onClick={() =>
              run(() => auth.registerPasskey(), "Passkey added to your device.")
            }
          >
            Register a passkey
          </button>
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
              {factor?.qr && (
                <div
                  role="img"
                  aria-label="Authenticator enrollment QR code"
                  style={{
                    width: 180,
                    height: 180,
                    background:
                      "white url(" +
                      JSON.stringify(factor.qr) +
                      ") center/contain no-repeat",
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
            Sync only pinned symbols and spacing. Paper history and notes stay
            on this device, even after sign-out.
          </small>
          <button
            onClick={() =>
              run(
                () => auth.updateUser({ data: { orion: { pins, compact } } }),
                "Preferences backed up.",
              )
            }
          >
            Back up preferences
          </button>
          <button
            onClick={() =>
              run(async () => {
                const { data } = await auth.getUser();
                const saved = data.user?.user_metadata.orion;
                if (
                  !Array.isArray(saved?.pins) ||
                  typeof saved.compact !== "boolean"
                )
                  throw Error();
                pin(
                  stocks
                    .filter((s) => saved.pins.includes(s.symbol))
                    .map((s) => s.symbol),
                );
                density(saved.compact);
                return { error: null };
              }, "Preferences restored.")
            }
          >
            Restore preferences
          </button>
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
    </fieldset>
  );
}
