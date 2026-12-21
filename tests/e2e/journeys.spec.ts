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
    await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Riffs" }).click();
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
    await expect(page.getByTestId("mic-health")).toContainText("signal is arriving");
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

test.describe("First launch, lessons and server saving", () => {
  test("set up, finish a lesson, save to the server and restore on a new device", async ({ page, browser }) => {
    await page.goto("/");
    // Fresh device: setup (the server may already hold players from other tests)
    const picker = page.getByTestId("player-picker");
    await expect(picker.or(page.getByTestId("onboarding"))).toBeVisible();
    if (await picker.isVisible()) await page.getByRole("button", { name: "New player" }).click();
    await expect(page.getByTestId("onboarding")).toBeVisible();
    await page.getByLabel("Your name").fill("Eoin");
    for (let i = 0; i < 4; i++) await page.getByTestId("next").click();
    await page.getByRole("button", { name: "Seven Nation Army on one string" }).click();
    await page.getByTestId("next").click();
    await page.getByTestId("next").click();
    await page.getByRole("button", { name: "Game music" }).click();
    await page.getByRole("button", { name: "Skip for now" }).click();

    await expect(page.getByTestId("greeting")).toHaveText("Hey Eoin");
    await expect(page.getByTestId("next-up")).toContainText("Meet your guitar");
    await expect(page.getByTestId("sync-status")).toHaveAttribute("title", "Saved to server", { timeout: 15_000 });

    // Lesson 1: two info steps and two questions
    await page.getByRole("link", { name: /start playing/i }).click();
    await page.getByTestId("lesson-next").click();
    await page.getByTestId("lesson-next").click();
    await page.getByRole("button", { name: "On the headstock" }).click();
    await expect(page.getByText("Not quite")).toBeVisible();
    await expect(page.getByTestId("lesson-next")).toBeDisabled();
    await page.getByRole("button", { name: "Over the sound hole" }).click();
    await page.getByTestId("lesson-next").click();
    await page.getByRole("button", { name: "Make each string higher or lower" }).click();
    await page.getByTestId("finish-lesson").click();
    await expect(page.getByTestId("lesson-complete")).toContainText("+20 XP");
    await expect(page.getByTestId("lesson-complete")).toContainText("First Lesson");

    // Map shows progress; skip-ahead opened the rest of World 1
    await page.getByTestId("lesson-complete").getByRole("link", { name: "World map" }).click();
    await expect(page.getByTestId("world-progress-1")).toHaveText("1 of 11 complete");
    await expect(page.getByTestId("lesson-w1-string-names")).toBeVisible();

    // Tap step works on the fretboard
    await page.getByTestId("lesson-w1-string-names").click();
    await page.getByTestId("lesson-next").click();
    await expect(page.getByText("Tap the A string")).toBeVisible();

    // Wait for the save, then open the app on a second device
    await page.goto("/");
    await expect(page.getByTestId("sync-status")).toHaveAttribute("title", "Saved to server", { timeout: 15_000 });
    const other = await browser.newContext();
    const tablet = await other.newPage();
    await tablet.goto("/");
    await expect(tablet.getByTestId("player-picker")).toBeVisible();
    await tablet.getByRole("button", { name: /Eoin/ }).first().click();
    await expect(tablet.getByTestId("greeting")).toHaveText("Hey Eoin");
    await tablet.goto("/learn");
    await expect(tablet.getByTestId("world-progress-1")).toHaveText("1 of 11 complete");
    await other.close();
  });

  test("Dad Mode: PIN, challenge and switch player", async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("riffquest.profile.v1"))
        localStorage.setItem("riffquest.profile.v1", JSON.stringify({ onboarded: true, nickname: "DadTest", avatar: "flame", guitarType: "acoustic", finish: "sunburst", genres: [], dailyGoalMin: 10, canAlready: [], createdAt: "" }));
    });
    await page.goto("/dad");
    await page.getByLabel("PIN", { exact: true }).fill("2512");
    await page.getByLabel("Repeat PIN").fill("2512");
    await page.getByRole("button", { name: "Set PIN" }).click();
    await page.getByPlaceholder(/Real-world reward/).fill("Pizza Friday");
    await page.getByRole("button", { name: "Set challenge" }).click();
    await page.goto("/");
    await expect(page.getByTestId("dad-challenge")).toContainText("Pizza Friday");

    await page.goto("/dad");
    await page.getByRole("button", { name: "Lock" }).click();
    await page.getByLabel("PIN", { exact: true }).fill("0000");
    await page.getByRole("button", { name: "Unlock" }).click();
    await expect(page.getByText("That PIN is not right.")).toBeVisible();
    await page.getByLabel("PIN", { exact: true }).fill("2512");
    await page.getByRole("button", { name: "Unlock" }).click();
    await expect(page.getByTestId("sync-status")).toHaveAttribute("title", "Saved to server", { timeout: 15_000 });
    await page.getByTestId("switch-player").click();
    await expect(page.getByTestId("player-picker")).toBeVisible();
    await expect(page.getByRole("button", { name: /DadTest/ })).toBeVisible();
  });
});

test.describe("Arcade (simulated microphone)", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript((profile) => {
      if (!localStorage.getItem("riffquest.profile.v1")) localStorage.setItem("riffquest.profile.v1", profile);
    }, ONBOARDED);
  });

  test("Riff Runner practice: the highway waits and counts hits", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.getByTestId("arcade-card").click();
    await page.getByRole("link", { name: /Play Riff Runner/ }).click();
    await expect(page).toHaveURL(/riff-runner/);
    await page.getByRole("button", { name: "Turn on the microphone" }).click();
    await page.getByRole("radio", { name: "Practice" }).click();
    await page.getByTestId("rr-start").click();
    await expect(page.getByTestId("rr-practice-hits")).not.toContainText("Practice: 0 of", { timeout: 25_000 });
    await page.getByTestId("rr-stop").click();
    expect(errors).toEqual([]);
  });

  test("Riff Runner play: a full round ends with a score and XP", async ({ page }) => {
    await page.goto("/arcade/riff-runner");
    await page.getByRole("button", { name: "Turn on the microphone" }).click();
    await page.getByTestId("rr-start").click();
    await expect(page.getByTestId("rr-score")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("rr-results")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("rr-final-score")).toHaveText(/\d/);
    await expect(page.getByTestId("rr-results")).toContainText("Insert Coin");
    await page.goto("/arcade");
    await expect(page.getByText(/Your best:/)).toBeVisible();
  });
});

test.describe("Riff editor", () => {
  test("Dad builds a riff on the fretboard, publishes it, and it plays from the library", async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [] });
    await ctx.addInitScript((profile) => {
      if (!localStorage.getItem("riffquest.profile.v1")) localStorage.setItem("riffquest.profile.v1", profile);
    }, ONBOARDED);
    const page = await ctx.newPage();
    await page.goto("/dad");
    await page.getByLabel("PIN", { exact: true }).fill("1234");
    await page.getByLabel("Repeat PIN").fill("1234");
    await page.getByRole("button", { name: "Set PIN" }).click();
    await page.getByTestId("open-editor").click();
    await page.getByRole("link", { name: "+ New riff" }).click();

    await page.getByTestId("editor-title").fill("Eoin Test Riff");
    const fret = (label: string) =>
      page.getByTestId("editor-fretboard").locator("rect").filter({ has: page.locator("title", { hasText: label }) }).click();
    await fret("String 5, open");
    await fret("String 5, fret 3");
    await fret("String 5, fret 5");
    await page.getByRole("radio", { name: "Half", exact: true }).click();
    await fret("String 6, fret 3");
    await expect(page.getByTestId("editor-events").locator("button")).toHaveCount(4);
    await expect(page.getByText(/5 beats/)).toBeVisible();
    await page.getByRole("button", { name: "Fill bar with rest" }).click();
    await expect(page.getByText(/8 beats/)).toBeVisible();

    await page.getByTestId("editor-publish").click();
    await expect(page.getByTestId("editor-msg")).toContainText("Published");

    await page.goto("/riffs");
    await page.getByRole("button", { name: "From Dad" }).click();
    await page.getByRole("link", { name: /Eoin Test Riff/ }).click();
    await expect(page.getByRole("heading", { name: "Eoin Test Riff" })).toBeVisible();
    await page.getByRole("button", { name: /my guitar is tuned/i }).click();
    await page.getByTestId("start").click();
    for (let i = 0; i < 4; i++) await page.getByTestId("self-check").click();
    await expect(page.getByTestId("results")).toBeVisible();

    await page.goto("/dad/riffs");
    await expect(page.getByTestId("custom-riff-list")).toContainText("Published");
    await ctx.close();
  });
});

test.describe("Chords and fresh start", () => {
  test("World 3 chord lesson completes with string and strum checks; chord lab shows every chord", async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [] });
    await ctx.addInitScript((profile) => {
      if (!localStorage.getItem("riffquest.profile.v1")) localStorage.setItem("riffquest.profile.v1", profile);
      if (!localStorage.getItem("riffquest.dad.v1")) localStorage.setItem("riffquest.dad.v1", JSON.stringify({ pinHash: "", note: "", noteAt: "", challenge: null, lessonsUnlocked: true }));
    }, ONBOARDED);
    const page = await ctx.newPage();
    await page.goto("/learn");
    await expect(page.getByTestId("world-progress-3")).toBeVisible();
    await page.getByTestId("lesson-w3-e-minor").click();
    await page.getByTestId("lesson-next").click();
    await expect(page.getByTestId("chord-instruction")).toContainText("String 1 of 6");
    await page.getByTestId("chord-self-check").click();
    await page.getByTestId("lesson-next").click();
    await page.getByTestId("chord-self-check").click();
    await page.getByTestId("finish-lesson").click();
    await expect(page.getByTestId("lesson-complete")).toBeVisible();

    await page.goto("/learn/w3-a-minor?step=3");
    for (let i = 0; i < 4; i++) await page.getByTestId("changes-self-check").click();
    await expect(page.getByTestId("changes-done")).toContainText("average");

    await page.goto("/chords");
    await expect(page.getByRole("img", { name: /chord diagram/ })).toHaveCount(15);
    await ctx.close();
  });

  test("Reset progress gives a fresh start that sticks after syncing", async ({ page }) => {
    await page.addInitScript((profile) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("riffquest.profile.v1", profile);
      localStorage.setItem(
        "riffquest.progress.v1",
        JSON.stringify({ xp: 2000, notesPlayed: 500, best: {}, runs: [], practice: {}, achievements: { "first-riff": "2026-12-21T10:00:00Z", "notes-100": "2026-12-21T10:00:00Z" }, tunedAll: true, dailyDone: {}, dadChallengesDone: 0, bestStreak: 4, lessons: { "w1-meet-your-guitar": { stars: 3, completedAt: "x" } }, arcade: {}, chordChanges: {}, epoch: 0 }),
      );
    }, ONBOARDED.replace("Tester", "ResetMe"));
    await page.goto("/");
    await expect(page.getByText(/Level 1[0-9]|Level [2-9]/).first()).toBeVisible();
    await expect(page.getByTestId("sync-status")).toHaveAttribute("title", "Saved to server", { timeout: 15_000 });

    await page.goto("/dad");
    await page.getByLabel("PIN", { exact: true }).fill("4321");
    await page.getByLabel("Repeat PIN").fill("4321");
    await page.getByRole("button", { name: "Set PIN" }).click();
    await page.getByTestId("reset-progress").click();
    await page.getByTestId("reset-confirm").click();
    await expect(page.getByText(/starts again at level 1/)).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("Level 1 · Bedroom Guitarist")).toBeVisible();
    await page.goto("/collection");
    await expect(page.getByTestId("trophy-unlocked")).toHaveCount(0);
    // Reload pulls from the server and merges: the reset must win over the old copy
    await page.reload();
    await expect(page.getByTestId("trophy-unlocked")).toHaveCount(0);
  });
});

