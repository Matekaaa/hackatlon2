"use client";

import { clearUserData } from "./store";

// Sign out, forget this user's data in this browser, and go to the sign-in page.
export async function signOut(then = "/login") {
  await fetch("/auth/signout", { method: "POST" }).catch(() => {});
  clearUserData();
  window.location.assign(then);
}
