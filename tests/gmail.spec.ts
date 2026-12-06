import { expect, test, type Page } from "@playwright/test";

// Idea #17: import e-receipts from Gmail. Google sign-in, the Gmail API and
// the Gemini reader are faked; the picker, downloads and hand-off are real.
const b64u = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const PDF = "%PDF-1.4\n% fake invoice\n";

const messages: Record<string, unknown> = {
  m1: {
    id: "m1",
    internalDate: String(Date.parse("2026-11-20T09:30:00Z")),
    snippet: "Köszönjük a rendelést",
    payload: {
      mimeType: "multipart/mixed",
      headers: [
        { name: "Subject", value: "Számla a rendelésedhez" },
        { name: "From", value: '"Tech Shop" <noreply@techshop.hu>' },
      ],
      parts: [
        { mimeType: "text/plain", body: { data: b64u("Csatolva a számla.") } },
        { mimeType: "application/pdf", filename: "szamla-123.pdf", body: { attachmentId: "a1", size: PDF.length } },
      ],
    },
  },
  m2: {
    id: "m2",
    internalDate: String(Date.parse("2026-11-28T18:00:00Z")),
    snippet: "Order confirmed",
    payload: {
      mimeType: "text/html",
      headers: [
        { name: "Subject", value: "Your order confirmation" },
        { name: "From", value: "Book Store <orders@books.example>" },
      ],
      body: { data: b64u("<table><tr><td>Novel</td><td>4 990 Ft</td></tr></table>") },
    },
  },
};

function receipt(store: string, name: string, total: number, category: string) {
  return {
    store,
    date: "2026-11-20",
    currency: "HUF",
    total,
    lines: [
      { rawName: name, productName: name, productNameHu: name, quantity: 1, unitPrice: total, lineTotal: total, category, guaranteeEnds: null },
    ],
    linesSum: total,
    sumMatches: true,
    source: "gemini",
    model: "fake",
  };
}

async function fakeGoogle(
  page: Page,
  sent: { type: string; name: string; text: string }[],
  more = 0, // extra order emails m3, m4, …
) {
  await page.route("https://accounts.google.com/gsi/client", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `window.google = { accounts: { oauth2: {
        initTokenClient: (c) => ({ requestAccessToken: () => setTimeout(() => c.callback({ access_token: "tok" }), 10) }),
        revoke: () => {},
      } } };`,
    }),
  );
  await page.route("https://gmail.googleapis.com/**", (r) => {
    const url = new URL(r.request().url());
    expect(r.request().headers()["authorization"]).toBe("Bearer tok");
    const path = url.pathname.replace("/gmail/v1/users/me", "");
    if (path === "/messages") {
      expect(url.searchParams.get("q")).toContain("számla");
      const ids = ["m1", "m2", ...Array.from({ length: more }, (_, i) => `m${i + 3}`)];
      return r.fulfill({ json: { messages: ids.map((id) => ({ id })) } });
    }
    if (path === "/messages/m1/attachments/a1") return r.fulfill({ json: { data: b64u(PDF), size: PDF.length } });
    const id = path.split("/")[2];
    const base = messages.m2 as { payload: { headers: { name: string; value: string }[] } };
    if (!messages[id]) {
      const n = Number(id.slice(1));
      messages[id] = {
        ...base,
        id,
        internalDate: String(Date.parse("2026-11-28T18:00:00Z") - n * 60_000),
        payload: {
          ...base.payload,
          headers: [
            { name: "Subject", value: `Order number ${n}` },
            { name: "From", value: "Book Store <orders@books.example>" },
          ],
        },
      };
    }
    return r.fulfill({ json: messages[id] });
  });
  // The reader: record what the page sent, answer like Gemini would.
  await page.route("**/api/receipt", async (r) => {
    const body = r.request().postDataBuffer()!.toString("utf8");
    const type = body.match(/Content-Type: ([^\r\n]+)/)?.[1] ?? "";
    const name = body.match(/filename="([^"]+)"/)?.[1] ?? "";
    sent.push({ type, name, text: body });
    return r.fulfill({
      json: type.startsWith("application/pdf")
        ? receipt("Tech Shop", "Laptop", 199990, "tech")
        : receipt("Book Store", "Novel", 4990, "entertainment"),
    });
  });
}

test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

test("order emails are found in Gmail and read like uploads", async ({ page }) => {
  const sent: { type: string; name: string; text: string }[] = [];
  await fakeGoogle(page, sent);
  await page.goto("/scan");
  await page.getByRole("button", { name: /Import from Gmail/ }).click();
  const panel = page.getByRole("region", { name: "Import e-receipts from Gmail" });
  await expect(panel).toContainText("Read-only");
  await panel.getByRole("button", { name: "Connect Gmail (read-only)" }).click();

  await expect(panel).toContainText("2 emails found");
  await expect(panel).toContainText("Számla a rendelésedhez");
  await expect(panel).toContainText("Tech Shop · PDF");
  await expect(panel).toContainText("Book Store · Email text");
  // Nothing is ticked at first.
  await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Read selected" })).toBeDisabled();
  await panel.getByRole("checkbox").nth(0).check();
  await panel.getByRole("checkbox").nth(1).check();
  await panel.getByRole("button", { name: "Read 2 selected" }).click();

  // Both arrive in the normal review queue.
  await expect(page.getByText("To check · 2")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tech Shop" })).toBeVisible();
  expect(sent.map((s) => s.type).sort()).toEqual(["application/pdf", "text/plain;charset=utf-8"]);
  expect(sent.find((s) => s.type.startsWith("application/pdf"))!.name).toBe("szamla-123.pdf");
  const email = sent.find((s) => s.type.startsWith("text/plain"))!;
  expect(email.name).toBe("Your-order-confirmation.txt");
  expect(email.text).toContain("Subject: Your order confirmation");
  expect(email.text).toContain("Novel\t4 990 Ft");

  // Reopening marks both as imported before and ticks none.
  await page.getByRole("button", { name: /Import from Gmail/ }).click();
  await expect(panel).toContainText("Imported before");
  await expect(panel.getByRole("button", { name: "Read selected" })).toBeDisabled();
});

test("the email list pages 5, 7 or 10 at a time and nothing is ticked", async ({ page }) => {
  await fakeGoogle(page, [], 10); // 12 emails
  await page.goto("/scan");
  await page.getByRole("button", { name: /Import from Gmail/ }).click();
  const panel = page.getByRole("region", { name: "Import e-receipts from Gmail" });
  await panel.getByRole("button", { name: "Connect Gmail (read-only)" }).click();
  await expect(panel).toContainText("12 emails found");
  const boxes = panel.getByRole("checkbox");
  await expect(boxes).toHaveCount(5);
  await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(0);

  // A tick on page 1 is kept on page 2.
  await boxes.first().check();
  await panel.getByRole("navigation").getByRole("button", { name: /2/ }).click();
  await expect(page).toHaveURL(/gpage=2/);
  await expect(boxes).toHaveCount(5);
  await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Read 1 selected" })).toBeVisible();

  // The page sizes are 5, 7 and 10.
  const per = panel.getByRole("combobox");
  await expect(per.locator("option")).toHaveText(["5", "7", "10"]);
  await per.selectOption("10");
  await expect(page).toHaveURL(/gper=10/);
  await expect(boxes).toHaveCount(10);
  await panel.getByRole("navigation").getByRole("button", { name: /2/ }).click();
  await expect(boxes).toHaveCount(2);
});

test("the reader accepts the text of an email", async ({ request }) => {
  // No GEMINI_API_KEY on the test server: a text file gets past the type
  // check and stops at the missing key, not at "bad type".
  const res = await request.post("/api/receipt", {
    multipart: { file: { name: "order.txt", mimeType: "text/plain", buffer: Buffer.from("Milk 499 Ft") } },
  });
  expect((await res.json()).code).toBe("no_key");
});

test("without a client id the panel says how to set it up", async ({ page }) => {
  await page.route("**/api/gmail", (r) => r.fulfill({ json: { clientId: null } }));
  await page.goto("/scan");
  await page.getByRole("button", { name: /Import from Gmail/ }).click();
  await expect(page.getByText(/Gmail import is not available on this server/)).toBeVisible();
});
