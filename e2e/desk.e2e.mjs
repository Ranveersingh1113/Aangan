import { test, expect } from "@playwright/test";
const btn = (p, name) => p.getByRole("button", { name, exact: true }).first();
const click = (p, name) => btn(p, name).click();
const heard = (p) => p.evaluate(() => window.sounds);
const errors = new WeakMap();
test.beforeEach(async ({ page: p }) => {
  errors.set(p, []);
  p.on("pageerror", (e) => errors.get(p).push(e.message));
  await p.addInitScript(() => {
    window.sounds = [];
    const A = window.Audio;
    window.Audio = class extends A {
      constructor(src) {
        super(src);
        window.latest = this;
        this.addEventListener("playing", () => window.sounds.push(src));
      }
    };
  });
  await p.goto("/");
  await expect(p.getByText("1 waiting to play")).toBeVisible({
    timeout: 12000,
  });
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
test("night motion and remote Play stay silent until fresh daytime motion", async ({
  page: p,
}) => {
  await click(p, "Nighttime");
  await click(p, "Simulate motion");
  await click(p, "Play on radio");
  await expect(p.getByRole("status")).toContainText("Quiet");
  await click(p, "Morning");
  await p.waitForTimeout(1800);
  expect(await heard(p)).toEqual([]);
  await click(p, "Simulate motion");
  await expect.poll(() => heard(p)).toEqual(["/0.mp3"]);
  await expect(p.getByText("All caught up")).toBeVisible({ timeout: 8000 });
});
test("remote pause, rewind, volume, resume and history", async ({
  page: p,
}) => {
  await click(p, "Play on radio");
  await expect.poll(() => heard(p)).toHaveLength(1);
  await p.waitForTimeout(500);
  await click(p, "pause");
  await expect(p.getByText("Paused", { exact: true })).toBeVisible();
  await click(p, "rewind");
  await p.getByLabel("Volume").press("Home");
  await click(p, "Play on radio");
  await expect.poll(() => heard(p)).toHaveLength(2);
  expect(
    await p.evaluate(() => [latest.volume, latest.currentTime < 2]),
  ).toEqual([0, true]);
  await click(p, "next");
  await expect(p.getByText("All caught up")).toBeVisible();
  await click(p, "previous");
  await expect.poll(() => heard(p)).toHaveLength(3);
});
test("nickname stays private across homes, vault rename and removal", async ({
  page: p,
}) => {
  await click(p, "Family");
  p.once("dialog", (d) => d.accept("Amma"));
  await p.locator(".person").first().locator("button").click();
  await click(p, "Home");
  await expect(p.locator(".message b")).toHaveText("Amma");
  await click(p, "Save memory");
  await click(p, "Vault");
  p.once("dialog", (d) => d.accept("Birthday"));
  await click(p, "Rename");
  await expect(p.getByText("Birthday")).toBeVisible();
  await p.locator(".location button").click();
  await p.locator(".row").last().click();
  await click(p, "Family");
  await expect(p.locator(".person b").first()).toContainText("Sunita Sharma");
  await p.locator(".location button").click();
  await p.locator(".row").nth(1).click();
  await click(p, "Vault");
  await click(p, "Remove");
  await expect(p.locator(".memory")).toHaveCount(0);
});
test("Manual mode blocks motion, skips without autoplay, Always plays", async ({
  page: p,
}) => {
  await click(p, "Settings");
  await p.locator(".settings select").first().selectOption("Manual");
  await click(p, "Home");
  await click(p, "Sample message");
  await click(p, "Simulate motion");
  await click(p, "next");
  await p.waitForTimeout(1800);
  expect(await heard(p)).toEqual([]);
  await click(p, "Settings");
  await p.locator(".settings select").first().selectOption("Always");
  await expect.poll(() => heard(p)).toEqual(["/2.mp3"]);
});
test("tour pause, skip, back and manual takeover cancel queued chime playback", async ({
  page: p,
}) => {
  await p.getByText("Take the tour").click();
  await p.getByTitle("Pause tour").click();
  const time = await p.locator(".tour small").innerText();
  await p.waitForTimeout(1200);
  expect(await p.locator(".tour small").innerText()).toBe(time);
  await p.getByTitle("Resume").click();
  for (const name of ["Next", "Back", "Next", "Next"])
    await p.locator(".tour").getByTitle(name).click();
  await expect(p.locator(".tour")).toContainText("walking past");
  await click(p, "Save memory");
  await expect(p.locator(".tour")).toHaveCount(0);
  await p.waitForTimeout(1800);
  expect(await heard(p)).toEqual([]);
});
test("mobile App silences chimes and opens Radio for playback", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, "Simulate motion");
  await click(p, "App");
  await expect(p.getByText("Paused", { exact: true })).toBeVisible();
  await p.waitForTimeout(1700);
  expect(await heard(p)).toEqual([]);
  await click(p, "Open radio to listen");
  await expect(p.locator("main")).toHaveClass(/radio/);
  await expect.poll(() => heard(p)).toEqual(["/0.mp3"]);
});
test("skip during pending bells cancels stale playback, reset re-seeds", async ({
  page: p,
}) => {
  await click(p, "Simulate motion");
  await click(p, "next");
  await p.waitForTimeout(1750);
  expect(await heard(p)).toEqual([]);
  await click(p, "Demo controls");
  await click(p, "Reset sandbox");
  await expect(p.locator(".badge")).toHaveText("1");
});
test("small and large viewports keep core controls inside display", async ({
  page: p,
}) => {
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [820, 740],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(250);
    if (width < 800) await click(p, "App");
    for (const element of [
      p.locator(".phone"),
      p.locator(".broadcast"),
      p.locator(".dock"),
      p.locator("header .primary"),
    ]) {
      const box = await element.boundingBox();
      expect
        .soft(box.x, width + " " + (await element.getAttribute("class")))
        .toBeGreaterThanOrEqual(-1);
      expect
        .soft(box.x + box.width, width + " right")
        .toBeLessThanOrEqual(width + 1);
      expect
        .soft(box.y + box.height, height + " bottom")
        .toBeLessThanOrEqual(height + 1);
    }
  }
});

test("a multilingual listener hears exactly one version in the right language", async ({
  page: p,
}) => {
  await click(p, "Settings");
  await p.getByLabel("Preferred language").selectOption("ta-IN");
  await click(p, "Home");
  await click(p, "Play on radio");
  await expect(p.locator(".badge")).toHaveText("0", { timeout: 13000 });
  expect(await heard(p)).toEqual(["/0-ta.mp3"]);
  await click(p, "Settings");
  await p.getByLabel("Hindi", { exact: true }).check();
  await click(p, "Home");
  await click(p, "Play on radio");
  await expect.poll(() => heard(p)).toEqual(["/0-ta.mp3", "/0.mp3"]);
});
