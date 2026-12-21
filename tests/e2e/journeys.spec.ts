import { expect, test } from "@playwright/test";

test.describe("Key journeys (simulated microphone)", () => {
  test("home page loads with a clear way to start playing", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /your guitar is/i })).toBeVisible();
    const start = page.getByRole("link", { name: /start playing/i });
    await expect(start).toBeVisible();
    await expect(page.getByTestId("next-up")).toContainText("String Roll Call");
    await expect(page.getByRole("link", { name: /Robot Stomp/ })).toBeVisible();
  });

  test("health endpoint responds", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBe(true);
    expect((await res.json()).status).toBe("ok");
  });

  test("security headers are present", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["permissions-policy"]).toContain("microphone=(self)");
    expect(h["x-frame-options"]).toBe("DENY");
  });

  test("tuner hears the simulated guitar strings", async ({ page }) => {
    await page.goto("/tuner");
    await page.getByRole("button", { name: /turn on the microphone/i }).click();
    const note = page.getByTestId("tuner-note");
    await expect(note).toHaveText(/^(E|A|D|G|B)$/, { timeout: 15_000 });
  });

  test("sound check lights up all six open strings", async ({ page }) => {
    await page.goto("/setup");
    await page.getByRole("button", { name: /turn on the microphone/i }).click();
    await expect(page.getByTestId("live-note")).not.toHaveText("nothing yet", { timeout: 15_000 });
    // all six string tiles turn green within one loop of the fixture (~11 s)
    await expect(page.locator(".border-neon")).toHaveCount(6, { timeout: 25_000 });
  });

  test("Wait for Me: the simulated guitar completes String Roll Call", async ({ page }) => {
    await page.goto("/play/string-roll-call");
    await page.getByRole("button", { name: /my guitar is tuned/i }).click();
    await page.getByRole("button", { name: /turn on the microphone/i }).click();
    await expect(page.getByText("Listening")).toBeVisible();
    await page.getByTestId("start").click();
    await expect(page.getByTestId("instruction")).toContainText("Open low E string");
    await expect(page.getByTestId("results")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId("accuracy")).toHaveText(/\d+%/);
    // Progress persists across reloads
    await page.goto("/");
    await expect(page.getByTestId("next-up")).toContainText("Robot Stomp");
  });

  test("manual mode works without a microphone", async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [] });
    const page = await ctx.newPage();
    await page.goto("/play/robot-stomp");
    await page.getByRole("button", { name: /my guitar is tuned/i }).click();
    await page.getByTestId("start").click();
    for (let i = 0; i < 19; i++) await page.getByTestId("self-check").click();
    await expect(page.getByTestId("results")).toBeVisible();
    await expect(page.getByText(/self-checked/)).toBeVisible();
    await ctx.close();
  });

  test("views and left-handed mode switch without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/play/neon-run");
    for (const v of ["Tab", "Highway", "Fretboard", "Both"]) await page.getByRole("radio", { name: v }).click();
    await page.getByRole("radio", { name: "Turnaround" }).click();
    await page.getByRole("radio", { name: "Play along" }).click();
    await expect(page.getByTestId("start")).toBeDisabled(); // needs the mic
    await page.goto("/setup");
    await page.getByRole("switch", { name: /left-handed/i }).click();
    await expect(page.getByRole("switch", { name: /left-handed/i })).toHaveAttribute("aria-checked", "true");
    expect(errors).toEqual([]);
  });
});
