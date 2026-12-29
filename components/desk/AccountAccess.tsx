import { useState } from "react";
import { account } from "./auth";

type Passkey = {
  id: string;
  friendly_name?: string;
  created_at: string;
  last_used_at?: string;
};
export function AccountAccess({ userId }: { userId: string }) {
  const [keys, display] = useState<Passkey[]>();
  const [message, say] = useState(""),
    [pending, wait] = useState(false);
  const [removing, remove] = useState("");
  const [verified, confirm] = useState("");
  const auth = account;
  if (!auth) return null;
  async function run(task: () => Promise<void>) {
    wait(true);
    say("");
    confirm("");
    try {
      if (!account) throw Error();
      const user = await account.getUser();
      if (user.data.user?.id !== userId) throw Error();
      const { data, error } =
        await account.mfa.getAuthenticatorAssuranceLevel();
      if (error) throw Error();
      if (data.currentLevel !== data.nextLevel) {
        display(undefined);
        say("Verify your authenticator code first.");
        return;
      }
      confirm(
        data.currentLevel === "aal2"
          ? "Two-step verification complete."
          : "Signed in. Two-step verification is not active.",
      );
      await task();
    } catch {
      say(
        "Unable to update account access. Check your session and provider support.",
      );
    } finally {
      wait(false);
    }
  }
  const load = async () => {
    const result = await auth.passkey.list();
    if (result.error) throw result.error;
    display(result.data);
    remove("");
  };
  return (
    <details>
      <summary>Sessions & passkeys</summary>
      <fieldset className="stack" disabled={pending}>
        <small>
          Register a passkey only on a trusted device. A passkey can sync across
          devices through your password manager.
        </small>
        <button
          onClick={() =>
            run(async () => {
              const res = await auth.registerPasskey();
              if (res.error) throw res.error;
              display(undefined);
              say("Passkey registered.");
            })
          }
        >
          Register a passkey
        </button>
        <button onClick={() => run(load)}>Check session and passkeys</button>
        {verified && <small>{verified}</small>}
        {keys?.length === 0 && <small>No registered passkeys.</small>}
        {keys?.map((k, i) => (
          <div className="ticket-summary" key={k.id}>
            <small>
              Added {new Date(k.created_at).toLocaleDateString("en-IN")}
              {k.last_used_at &&
                " · Last used " +
                  new Date(k.last_used_at).toLocaleDateString("en-IN")}
            </small>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const friendlyName = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                if (!friendlyName) return;
                void run(async () => {
                  const res = await auth.passkey.update({
                    passkeyId: k.id,
                    friendlyName,
                  });
                  if (res.error) throw res.error;
                  display(keys.map((x) => (x.id === k.id ? res.data : x)));
                  say("Passkey renamed.");
                });
              }}
            >
              <label>
                Passkey {i + 1}
                <input
                  name="name"
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Device name"
                  defaultValue={k.friendly_name || ""}
                />
              </label>
              <button>Rename</button>
            </form>
            {removing === k.id ? (
              <>
                <small>
                  Make sure you have another sign-in method. Removing this
                  passkey does not end active sessions.
                </small>
                <button
                  onClick={() =>
                    run(async () => {
                      const res = await auth.passkey.delete({
                        passkeyId: k.id,
                      });
                      if (res.error) throw res.error;
                      display(keys.filter((x) => x.id !== k.id));
                      remove("");
                      say(
                        "Account passkey removed. Remove its saved copy in your password manager.",
                      );
                    })
                  }
                >
                  Confirm removal
                </button>
                <button onClick={() => remove("")}>Cancel</button>
              </>
            ) : (
              <button onClick={() => remove(k.id)}>Remove passkey</button>
            )}
          </div>
        ))}
        <small role="status">{message}</small>
      </fieldset>
    </details>
  );
}
