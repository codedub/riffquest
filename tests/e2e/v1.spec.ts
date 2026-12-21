import { expect, test } from "@playwright/test";

const ONBOARDED = JSON.stringify({ onboarded: true, nickname: "Tester", avatar: "bolt", guitarType: "acoustic", finish: "sunburst", genres: [], dailyGoalMin: 10, canAlready: [], createdAt: "", amp: "clean", stage: "bedroom" });
const UNLOCKED = JSON.stringify({ pinHash: "", note: "", noteAt: "", challenge: null, lessonsUnlocked: true, coachEnabled: false });

test.describe("v1.0 features (simulated microphone)", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(
      ([profile, dad]) => {
        if (!localStorage.getItem("riffquest.profile.v1")) localStorage.setItem("riffquest.profile.v1", profile);
        if (!localStorage.getItem("riffquest.dad.v1")) localStorage.setItem("riffquest.dad.v1", dad);
      },
      [ONBOARDED, UNLOCKED],
    );
  });

  test("home shows today's plan, the weekly challenge and every play mode", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByTestId("daily-plan").getByRole("link")).toHaveCount(3);
    await expect(page.getByTestId("weekly")).toContainText("Weekly challenge");
    for (const name of ["Arcade", "Jam Room", "Concerts", "Dad vs Me", "Riff Maker", "Studio"]) await expect(page.getByRole("navigation", { name: "Play modes" }).getByRole("link", { name: new RegExp(name) })).toBeVisible();
    await page.goto("/learn");
    for (const w of [4, 5, 6]) await expect(page.getByTestId(`world-progress-${w}`)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("World 4 rhythm lesson: count-in, strum lane and a timing result", async ({ page }) => {
    await page.goto("/learn/w4-feel-the-beat?step=3");
    await expect(page.getByTestId("rhythm-lane")).toBeVisible();
    await page.getByTestId("rhythm-start").click();
    const strum = page.getByTestId("strum-button");
    await expect(strum).toBeVisible();
    // Tap roughly on the beat (70 BPM ≈ 857 ms), starting after the count-in
    await page.waitForTimeout(400 + 4 * 857 - 100);
    for (let i = 0; i < 8; i++) {
      await strum.dispatchEvent("pointerdown");
      await page.waitForTimeout(857);
    }
    await expect(page.getByTestId("rhythm-result")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("rhythm-result")).toContainText("% on the beat");
  });

  test("World 5 and 6 content: power chords, technique marks in tab, 3/4 tune", async ({ page }) => {
    await page.goto("/learn/w5-power-chords");
    await expect(page.getByRole("img", { name: "E5 power chord chord diagram" })).toBeVisible();
    await page.goto("/play/hammer-time");
    await expect(page.getByRole("heading", { name: "Hammer Time" })).toBeVisible();
    await expect(page.locator("svg text", { hasText: /^h$/ }).first()).toBeAttached();
    await page.goto("/play/greensleeves");
    await expect(page.getByRole("heading", { name: "Greensleeves" })).toBeVisible();
    await page.goto("/chords");
    await page.getByRole("button", { name: /F major \(full barre\)/ }).click();
    await expect(page.getByRole("heading", { name: "F major (full barre)" })).toBeVisible();
  });

  for (const g of [
    { path: "fret-finder", testId: "ff-target" },
    { path: "echo", testId: "echo-phase" },
    { path: "string-defender", testId: "sd-score" },
    { path: "chord-rush", testId: "cr-chord" },
  ]) {
    test(`Arcade: ${g.path} starts with the microphone and stops cleanly`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`/arcade/${g.path}`);
      await page.getByRole("button", { name: "Turn on the microphone" }).click();
      await page.getByTestId("game-start").click();
      await expect(page.getByTestId(g.testId)).toBeVisible();
      await page.waitForTimeout(1500);
      await page.getByTestId("game-stop").click();
      await expect(page.getByTestId("game-start")).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("Arcade: Rhythm Hero runs a full round to a score", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/arcade/rhythm-hero");
    await page.getByRole("button", { name: "Turn on the microphone" }).click();
    await page.getByRole("radio", { name: "Practice" }).click();
    await page.getByTestId("game-start").click();
    await expect(page.getByTestId("rhythm-lane")).toBeVisible();
    await expect(page.getByTestId("game-results")).toBeVisible({ timeout: 60_000 });
  });

  test("Jam Room: band starts, chords move, tap tempo and co-op view", async ({ page }) => {
    await page.goto("/jam");
    await page.getByRole("radio", { name: "Acoustic" }).click();
    await expect(page.getByText("80 BPM")).toBeVisible();
    for (let i = 0; i < 4; i++) {
      await page.getByTestId("tap-tempo").click();
      await page.waitForTimeout(250);
    }
    await expect(page.getByText(/^(9[0-9]|1[0-7][0-9]) BPM$/)).toBeVisible();
    await page.getByRole("radio", { name: "Rock" }).click();
    await page.getByRole("switch", { name: /Co-op view/ }).click();
    await expect(page.getByTestId("coop-dad")).toContainText("Em");
    await page.getByTestId("jam-start").click();
    await expect(page.getByTestId("jam-chord")).toHaveText("C", { timeout: 15_000 });
    await page.getByTestId("jam-stop").click();
  });

  test("Riff Maker: write a riff, save it and find it under My riffs", async ({ page }) => {
    await page.goto("/riff-maker");
    const fret = (label: string) => page.getByTestId("maker-fretboard").locator("rect").filter({ has: page.locator("title", { hasText: label }) }).click();
    await fret("String 6, open");
    await fret("String 6, fret 3");
    await fret("String 5, open");
    await fret("String 5, fret 2");
    await page.getByTestId("maker-title").fill("Dragon Attack");
    await page.getByTestId("maker-save").click();
    await expect(page.getByRole("status")).toContainText("Saved");
    await page.goto("/riffs");
    await page.getByRole("button", { name: "My riffs" }).click();
    await expect(page.getByRole("link", { name: /Dragon Attack/ })).toBeVisible();
  });

  test("Studio, concerts and Dad vs Me open and start", async ({ page }) => {
    await page.goto("/studio");
    await expect(page.getByTestId("amp-clean")).toHaveText("Plugged in");
    await expect(page.getByText("Unlocks at level 4")).toBeVisible();
    await page.goto("/concert");
    await page.getByTestId("venue-bedroom").click();
    await expect(page.getByTestId("external-banner")).toContainText("song 1 of");
    await page.goto("/duel");
    await page.getByTestId("duel-start").click();
    await expect(page.getByTestId("external-banner")).toContainText("Tester's turn");
  });

  test("main actions stay on screen without scrolling (iPad landscape)", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/learn/w1-meet-your-guitar");
    await expect(page.getByTestId("lesson-next")).toBeInViewport({ ratio: 1 });
    await page.goto("/play/neon-run");
    await expect(page.getByTestId("start")).toBeInViewport({ ratio: 1 });
    await page.goto("/learn/w4-campfire?step=1");
    await expect(page.getByTestId("rhythm-start")).toBeInViewport({ ratio: 1 });
    await page.goto("/arcade/fret-finder");
    await expect(page.getByRole("button", { name: "Turn on the microphone" })).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Turn on the microphone" }).click();
    await expect(page.getByTestId("game-start")).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/play/neon-run");
    await expect(page.getByTestId("start")).toBeInViewport({ ratio: 1 });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" }).last().getByRole("link", { name: "More" })).toBeInViewport();
    await page.getByRole("navigation", { name: "Main" }).last().getByRole("link", { name: "More" }).click();
    await expect(page.getByRole("link", { name: /Fret explorer/ })).toBeVisible();
  });

  test("offline support is registered and the API is never cached", async ({ page }) => {
    await page.goto("/");
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.active?.scriptURL ?? "";
    });
    expect(sw).toContain("/sw.js");
    const res = await page.request.get("/sw.js");
    expect(await res.text()).toContain('url.pathname.startsWith("/api/")) return; // network only');
  });
});
