import { expect, test } from "@playwright/test";

const ONBOARDED = JSON.stringify({ onboarded: true, nickname: "Tester", avatar: "bolt", guitarType: "acoustic", finish: "sunburst", genres: [], dailyGoalMin: 10, canAlready: [], createdAt: "" });

test.describe("Key journeys (simulated microphone)", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript((profile) => {
      if (!localStorage.getItem("riffquest.profile.v1")) localStorage.setItem("riffquest.profile.v1", profile);
    }, ONBOARDED);
  });

  test("dashboard loads with a clear way to start playing", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("greeting")).toHaveText("Hey Tester");
    await expect(page.getByRole("link", { name: /start playing/i })).toBeVisible();
    await expect(page.getByTestId("next-up")).toContainText("String Roll Call");
    await expect(page.getByTestId("daily")).toBeVisible();
    await page.getByRole("button", { name: "Game music" }).click();
    await expect(page.getByRole("link", { name: /Korobeiniki/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Robot Stomp/ })).toHaveCount(0);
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
    await expect(page.getByTestId("rewards")).toContainText("First Riff");
    // Progress persists across reloads
    await page.goto("/collection");
    await expect(page.getByTestId("trophy-unlocked").first()).toBeVisible();
    await page.goto("/");
    await expect(page.getByText(/notes played/)).not.toContainText(" 0 notes");
  });

  test("manual mode works without a microphone", async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [] });
    await ctx.addInitScript((profile) => localStorage.setItem("riffquest.profile.v1", profile), ONBOARDED);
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

test.describe("Christmas morning", () => {
  test("Dad wraps the gift; Eoin opens it and sets up", async ({ page }) => {
    // Dad Mode: set a PIN, write the message and wrap it up
    await page.goto("/dad");
    await page.getByLabel("PIN", { exact: true }).fill("2512");
    await page.getByLabel("Repeat PIN").fill("2512");
    await page.getByRole("button", { name: "Set PIN" }).click();
    await page.getByTestId("child-name").fill("Eoin");
    await page.getByTestId("welcome-message").fill("Happy Christmas Eoin! Love, Dad");
    await page.getByRole("button", { name: "Save message" }).click();
    await page.getByTestId("wrap-gift").click();

    // Home redirects to the gift
    await expect(page.getByTestId("gift")).toBeVisible();
    await expect(page.getByText("Eoin, this is for you")).toBeVisible();
    await page.getByRole("button", { name: "Open your present" }).click({ force: true }); // it bobs continuously
    await expect(page.getByTestId("gift-message")).toHaveText("Happy Christmas Eoin! Love, Dad");
    await page.getByRole("button", { name: "Let’s rock" }).click();

    // Onboarding
    await expect(page.getByTestId("onboarding")).toBeVisible();
    await expect(page.getByLabel("Your name")).toHaveValue("Eoin");
    for (let i = 0; i < 4; i++) await page.getByTestId("next").click();
    await page.getByRole("button", { name: "Seven Nation Army on one string" }).click();
    await page.getByTestId("next").click();
    await page.getByTestId("next").click();
    await page.getByRole("button", { name: "Game music" }).click();
    await page.getByRole("button", { name: "Skip for now" }).click();

    // Dashboard, tailored: warm-up skipped, game music lifted
    await expect(page.getByTestId("greeting")).toHaveText("Hey Eoin");
    await expect(page.getByTestId("next-up")).toContainText("Coin Collector");

    // The gift only shows once
    await page.reload();
    await expect(page.getByTestId("greeting")).toBeVisible();

    // Dad's challenge appears on the dashboard; the PIN is required again
    await page.goto("/dad");
    await page.getByLabel("PIN", { exact: true }).fill("0000");
    await page.getByRole("button", { name: "Unlock" }).click();
    await expect(page.getByText("That PIN is not right.")).toBeVisible();
    await page.getByLabel("PIN", { exact: true }).fill("2512");
    await page.getByRole("button", { name: "Unlock" }).click();
    await page.getByPlaceholder(/Real-world reward/).fill("Pizza Friday");
    await page.getByRole("button", { name: "Set challenge" }).click();
    await page.goto("/");
    await expect(page.getByTestId("dad-challenge")).toContainText("Pizza Friday");
  });
});
