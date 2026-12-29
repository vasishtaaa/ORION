import { useState } from "react";
import { account } from "./auth";
import {
  type Preferences,
  type Section,
  sections,
  sectionsList,
  snapshot,
  validated,
  restore,
} from "./accountPreferences";

export function AccountBackup({ userId }: { userId?: string }) {
  const [selected, select] = useState<Section[]>(["Appearance", "Charts"]);
  const [preview, show] = useState<Preferences>();
  const [message, say] = useState("");
  const [pending, wait] = useState(false);

  const picked: Preferences = {};
  if (preview) {
    for (const group of selected)
      for (const key of sections[group]) {
        if (Object.hasOwn(preview, key)) picked[key] = preview[key];
      }
  }
  const labels = Object.keys(picked);
  const run = async (action: () => Promise<void>) => {
    wait(true);
    say("");
    try {
      await action();
    } catch {
      say(
        "Couldn’t complete that request. Check the backup, storage and account access.",
      );
    } finally {
      wait(false);
    }
  };
  function download() {
    const settings = snapshot(selected, localStorage);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ format: "orion-1", settings }, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "orion-preferences.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function cloud(save: boolean) {
    if (!userId || !account) throw Error();
    const { data, error } = await account.getUser();
    if (error || data.user.id !== userId) throw Error();
    const level = await account.mfa.getAuthenticatorAssuranceLevel();
    if (level.error || level.data.currentLevel !== level.data.nextLevel) {
      say("Verify your authenticator code first.");
      return;
    }
    const previous = data.user.user_metadata.orion;
    if (!save) {
      if (!previous) {
        say("No backup saved to this account yet.");
        return;
      }
      show(validated(previous));
      return;
    }
    const orion = {
      ...(previous ? validated(previous) : {}),
      ...snapshot(selected, localStorage),
    };
    const updated = await account.updateUser({ data: { orion } });
    if (updated.error) throw Error();
    say("Selected settings saved to your account.");
  }
  return (
    <details>
      <summary>Workspace backup</summary>
      <fieldset className="stack" disabled={pending}>
        <small>
          Select the settings you want to transfer. Orders, risk limits, alerts,
          notes, privacy and sign-in information stay out of backups.
        </small>
        <div className="flexrow">
          {sectionsList.map((name) => (
            <button
              key={name}
              aria-pressed={selected.includes(name)}
              onClick={() =>
                select(
                  selected.includes(name)
                    ? selected.filter((x) => x !== name)
                    : [...selected, name],
                )
              }
            >
              {name}
            </button>
          ))}
        </div>
        {preview ? (
          <div className="stack ticket-summary">
            <small>
              {labels.length
                ? "Replace these settings in this browser profile · " +
                  labels.join(", ")
                : "Select a category included in this backup."}
            </small>
            <button
              className="primary"
              disabled={!labels.length}
              onClick={() =>
                run(async () => {
                  restore(picked, localStorage);
                  window.dispatchEvent(new Event("desk:change"));
                  show(undefined);
                  say("Preferences restored.");
                })
              }
            >
              Apply selected settings
            </button>
            <button
              onClick={() => {
                show(undefined);
                say("");
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            <button
              disabled={!selected.length}
              onClick={() => run(async () => download())}
            >
              Export preferences
            </button>
            <label>
              Import preferences
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (!file) return;
                  void run(async () => {
                    if (file.size > 16384) throw Error();
                    const data = JSON.parse(await file.text());
                    if (data?.format !== "orion-1") throw Error();
                    show(validated(data.settings));
                  });
                }}
              />
            </label>
            {userId && (
              <>
                <small>
                  Cloud backups replace only selected settings. Your browser
                  profile keeps local settings after sign-out.
                </small>
                <button
                  disabled={!selected.length}
                  onClick={() => run(() => cloud(true))}
                >
                  Back up preferences
                </button>
                <button onClick={() => run(() => cloud(false))}>
                  Restore preferences
                </button>
              </>
            )}
          </>
        )}
        <small role="status">{message}</small>
      </fieldset>
    </details>
  );
}
