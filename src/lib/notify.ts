"use client";

// Browser notifications (Notification API through a service worker, so they
// also work on Android Chrome). They are shown while AfterBuy is open in a
// tab or as an installed app; there is no server push (no accounts or
// server-side storage yet), so a closed app cannot be woken up.

export const notifySupported = () =>
  typeof window !== "undefined" && "Notification" in window;

export const notifyPermission = (): NotificationPermission | "unsupported" =>
  notifySupported() ? Notification.permission : "unsupported";

let registration: Promise<ServiceWorkerRegistration | null> | null = null;
const worker = () =>
  (registration ??=
    "serviceWorker" in navigator
      ? navigator.serviceWorker.register("/sw.js").catch(() => null)
      : Promise.resolve(null));

// Asks the browser for permission (must run from a click). True when granted.
export async function askNotify(): Promise<boolean> {
  if (!notifySupported()) return false;
  const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (p === "granted") void worker();
  return p === "granted";
}

export async function notify(title: string, body: string, url: string, tag: string) {
  if (notifyPermission() !== "granted") return;
  const reg = await worker();
  if (reg) {
    await reg.showNotification(title, { body, tag, icon: "/favicon.ico", data: { url } });
  } else {
    const n = new Notification(title, { body, tag, icon: "/favicon.ico" });
    n.onclick = () => {
      window.focus();
      location.href = url;
    };
  }
}
