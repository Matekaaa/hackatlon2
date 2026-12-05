import { expect, test } from "@playwright/test";

// The real-vs-mock page: three groups, live status from this test server
// (no Gemini key, Árfigyelő slice of 2026-12-01, recalls offline, Gmail id set).
test("the real vs mock page shows the three groups with live server status", async ({ page, request }) => {
  const status = await (await request.get("/api/status")).json();
  expect(status).toMatchObject({ geminiKeys: 0, gmail: true, webPrices: false, tmpStorage: false });
  expect(status.recalls.source).toBe("snapshot");
  expect(status.arfigyelo.rows).toBeGreaterThan(0);
  expect(JSON.stringify(status)).not.toContain("e2e-client");

  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("link", { name: "Real vs mock" }).click();
  await expect(page).toHaveURL(/\/real-or-mock$/);
  await expect(page.getByRole("heading", { name: "What is real, what is mock" })).toBeVisible();

  await expect(page.getByTestId("honest-real").getByRole("heading", { level: 3 })).toHaveCount(12);
  await expect(page.getByTestId("honest-partial").getByRole("heading", { level: 3 })).toHaveCount(5);
  await expect(page.getByTestId("honest-mock").getByRole("heading", { level: 3 })).toHaveCount(5);

  await expect(page.getByTestId("honest-row-scan")).toContainText("No Gemini key on this server");
  await expect(page.getByTestId("honest-row-arfigyelo")).toContainText("file of");
  await expect(page.getByTestId("honest-row-recalls")).toContainText("only the built-in alert");
  await expect(page.getByTestId("honest-row-gmail")).toContainText("GOOGLE_CLIENT_ID is set");
  await expect(page.getByTestId("honest-row-webPrices")).toContainText("off");
  await expect(page.getByTestId("honest-row-demoPrices")).toContainText("Demo price (sample receipt)");

  // Hungarian text, from the phone menu.
  await page.evaluate(() => localStorage.setItem("lang", JSON.stringify("hu")));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menü megnyitása" }).click();
  await page.locator("#nav-sheet").getByRole("link", { name: "Mi valódi?" }).click();
  await expect(page.getByRole("heading", { name: "Mi valódi, mi mock" })).toBeVisible();
  await expect(page.getByTestId("honest-row-scan")).toContainText("nincs Gemini kulcs");
});
