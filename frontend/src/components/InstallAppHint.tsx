"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "kalvettu-install-hint-dismissed";

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // legacy iOS
    ("standalone" in window.navigator &&
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone))
  );
}

/** Mobile install hint: Chrome “Install app” on Android; Share → Add to Home Screen on iOS. */
export function InstallAppHint() {
  const [visible, setVisible] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    const mobile = window.matchMedia("(max-width: 768px)").matches;
    const iosDevice = isIos();
    setIos(iosDevice);
    if (!mobile && !iosDevice) return;

    setVisible(true);

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  async function installAndroid() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    dismiss();
  }

  if (!visible) return null;

  return (
    <div
      className="mx-auto mt-6 max-w-xl rounded-xl border border-maroon-200 bg-white/95 p-4 text-left shadow-sm"
      role="region"
      aria-label="Install Kalvettu app"
    >
      <p className="text-sm font-medium text-maroon-900">Install Kalvettu on your phone</p>
      {deferred ? (
        <p className="mt-1 text-sm text-stone-600">
          Open Kalvettu from your home screen like an app — no app store required.
        </p>
      ) : ios ? (
        <p className="mt-1 text-sm text-stone-600">
          In Safari: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
        </p>
      ) : (
        <p className="mt-1 text-sm text-stone-600">
          Use your browser menu to <strong>Install app</strong> or{" "}
          <strong>Add to Home screen</strong>.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {deferred && (
          <button
            type="button"
            onClick={() => void installAndroid()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm font-medium text-white hover:bg-maroon-800"
          >
            Install app
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
        >
          Not now
        </button>
      </div>
    </div>
  );
}