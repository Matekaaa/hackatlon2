import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Accounts, run in the server's test mode (AFTERBUY_TEST_AUTH=1 in
// playwright.config.ts): the cookie afterbuy-test-user picks the user, no
// cookie is the local user (every other spec), "signed-out" is nobody.
const COOKIE = "afterbuy-test-user";
const BASE = "http://localhost:3210";

async function as(context: BrowserContext, name: string | null) {
  await context.clearCookies();
  if (name) await context.addCookies([{ name: COOKIE, value: name, url: BASE }]);
}

// Each run gets new users, so earlier runs leave nothing behind to trip on.
const run = Date.now().toString(36);
const user = (n: string) => `${n}-${run}`;

// Scan the sample receipt (mock answer, no key), add it, wait for the save.
async function addSample(page: Page) {
  await page.goto("/scan?sample=1");
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/receipts") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  expect((await saved).ok()).toBe(true);
}

const serverIds = async (page: Page) =>
  ((await (await page.request.get("/api/receipts")).json()) as { id: string }[]).map((r) => r.id);

function noConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    // A 401 from a check the page makes while signed out is expected.
    if (m.type() === "error" && !/401/.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("one user never sees another user's receipts", async ({ page, context }) => {
  const errors = noConsoleErrors(page);
  await as(context, user("alice"));
  await addSample(page);
  const [id] = await serverIds(page);
  expect(id).toBeTruthy();
  await page.goto("/library");
  await expect(page.getByTestId("item-link").first()).toBeVisible();

  await as(context, user("bob"));
  expect(await serverIds(page)).toEqual([]);
  const enc = encodeURIComponent(id);
  expect((await page.request.get(`/api/receipts/${enc}`)).status()).toBe(404);
  expect((await page.request.get(`/api/receipts/${enc}/file`)).status()).toBe(404);
  expect((await page.request.patch(`/api/receipts/${enc}`, { data: { store: "x" } })).status()).toBeGreaterThanOrEqual(400);
  await page.request.delete(`/api/receipts/${enc}`);
  await page.goto("/");
  // Bob's browser shows none of Alice's receipts.
  await expect(page.getByRole("heading", { name: "Photograph your receipt." })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("alice")))).toEqual([]);

  // Alice still has hers.
  await as(context, user("alice"));
  expect(await serverIds(page)).toEqual([id]);
  expect(errors).toEqual([]);
});

test("settings follow the user to another browser", async ({ page, context, browser }) => {
  await as(context, user("carol"));
  await page.goto("/settings");
  await page.getByRole("group", { name: "Language" }).getByRole("button", { name: /Magyar/ }).click();
  await expect(page.getByRole("heading", { name: "Beállítások" })).toBeVisible();
  await expect
    .poll(async () => ((await (await page.request.get("/api/settings")).json()) as { lang?: string }).lang)
    .toBe("hu");

  const other = await browser.newContext();
  await as(other, user("carol"));
  const p2 = await other.newPage();
  await p2.goto("/settings");
  await expect(p2.getByRole("heading", { name: "Beállítások" })).toBeVisible();
  await other.close();
});

test("signed out: pages go to sign-in and the API answers 401", async ({ page, context }) => {
  await as(context, "signed-out");
  await page.goto("/library?f=consumable");
  await expect(page).toHaveURL(/\/login\?next=%2Flibrary%3Ff%3Dconsumable/);
  const res = await page.request.get("/api/receipts");
  expect(res.status()).toBe(401);
  expect(await res.json()).toMatchObject({ code: "signed_out" });
  expect((await page.request.post("/api/receipt")).status()).toBe(401);
  expect((await page.request.get("/api/settings")).status()).toBe(401);
  // Public: who is signed in, rates, the Gmail client id; the privacy page.
  expect((await page.request.get("/api/session")).status()).toBe(200);
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
});

test("sign in with email, then sign out clears this browser", async ({ page, context }) => {
  const errors = noConsoleErrors(page);
  await as(context, "signed-out");
  await page.goto("/library");
  await expect(page).toHaveURL(/\/login/);
  // Without Supabase there is no demo account.
  await expect(page.getByRole("button", { name: "Try the demo" })).toHaveCount(0);
  const name = user("dave");
  await page.getByLabel("Email").fill(`${name}@example.test`);
  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("form", { name: "Sign in" }).getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByText(`${name}@test.invalid`).first()).toBeVisible();

  await addSample(page);
  expect(await page.evaluate((n) => Object.keys(localStorage).some((k) => k.startsWith(`u:test:${n}:`)), name)).toBe(true);
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate((n) => Object.keys(localStorage).filter((k) => k.includes(n)), name)).toEqual([]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  expect(errors).toEqual([]);
});

test("the sign-in page in both languages", async ({ page, context }) => {
  const errors = noConsoleErrors(page);
  await as(context, "signed-out");
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();
  // No menu on the sign-in page: nothing in it works before signing in.
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Scan" })).toHaveCount(0);
  await expect(page.getByText(/Google/)).toHaveCount(0);
  // Creating an account asks for at least 8 characters.
  await page.getByRole("button", { name: "Create account" }).click();
  const form = page.getByRole("form", { name: "Create account" });
  await expect(form.getByLabel("Password")).toHaveAttribute("minlength", "8");
  await form.getByLabel("Email").fill(`${user("erin")}@example.test`);
  await form.getByLabel("Password").fill("short");
  await form.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await form.getByLabel("Password").evaluate((el) => (el as HTMLInputElement).validity.tooShort)).toBe(true);

  await page.getByRole("button", { name: /Magyar/ }).click();
  await expect(page.getByRole("heading", { name: "Bejelentkezés" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Demó kipróbálása" })).toHaveCount(0);
  await page.getByRole("button", { name: /English/ }).click();
  expect(errors).toEqual([]);
});

test("receipts from before sign-in can be moved into the account", async ({ page, context }) => {
  // As the local user (no cookie), this browser keeps receipts under the plain keys.
  await as(context, null);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await addSample(page);
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!) as { id: string }[]);
  expect(local).toHaveLength(1);

  await as(context, user("frank"));
  await page.goto("/");
  const card = page.getByTestId("move-card");
  await expect(card).toBeVisible();
  // "Not now" hides it for this tab session only.
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toHaveCount(0);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await card.getByRole("button", { name: "Move" }).click();
  await expect(card).toContainText("Moved 1 receipt");
  expect(await serverIds(page)).toEqual([local[0].id]);
  expect(await page.evaluate(() => localStorage.getItem("receipts"))).toBeNull();
  await page.reload();
  await expect(page.getByTestId("move-card")).toHaveCount(0);
});

test("old receipts can also just be deleted", async ({ page, context }) => {
  await as(context, null);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await addSample(page);
  await as(context, user("gina"));
  await page.goto("/");
  await page.getByTestId("move-card").getByRole("button", { name: "Delete them" }).click();
  await expect(page.getByTestId("move-card")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("receipts"))).toBeNull();
  expect(await serverIds(page)).toEqual([]);
});

test("delete account removes everything and signs out", async ({ page, context }) => {
  const errors = noConsoleErrors(page);
  const name = user("hank");
  await as(context, name);
  await addSample(page);
  await page.request.put("/api/settings", { data: { currency: "EUR" } });
  await page.goto("/settings");
  const account = page.locator("#account");
  await expect(account).toContainText(`${name}@test.invalid`);
  await account.getByRole("button", { name: "Delete account" }).click();
  const now = account.getByRole("button", { name: "Delete my account" });
  await expect(now).toBeDisabled();
  await account.getByLabel(/Type DELETE/).fill("delete");
  await expect(now).toBeDisabled();
  await account.getByLabel(/Type DELETE/).fill("DELETE");
  await now.click();
  await expect(page).toHaveURL(/\/login\?deleted=1/);
  await expect(page.getByText("Your account and all its receipts were deleted.")).toBeVisible();

  await as(context, name);
  expect(await serverIds(page)).toEqual([]);
  expect(await (await page.request.get("/api/settings")).json()).toEqual({});
  expect(errors).toEqual([]);
});

test("download my data", async ({ page, context }) => {
  await as(context, user("ivy"));
  await addSample(page);
  const res = await page.request.get("/api/account/export");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-disposition"]).toMatch(/attachment/);
  const body = (await res.json()) as { receipts: unknown[]; files: unknown[] };
  expect(body.receipts).toHaveLength(1);
  // In Settings it sits under Your data, above deleting all receipts.
  await page.goto("/settings");
  const exp = (await page.getByTestId("export-data").boundingBox())!;
  const del = (await page.getByRole("button", { name: "Delete all receipts" }).boundingBox())!;
  const signOut = (await page.getByRole("button", { name: "Sign out" }).last().boundingBox())!;
  expect(exp.y).toBeLessThan(del.y);
  expect(del.y).toBeLessThan(signOut.y);
});
