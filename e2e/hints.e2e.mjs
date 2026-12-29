import { test, expect } from "@playwright/test";
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first();
const tip = (p) => p.getByRole("tooltip");
async function coverage(p) {
  expect(
    await p
      .locator("button")
      .evaluateAll((buttons) =>
        buttons
          .filter((el) => !el.getAttribute("aria-description")?.trim())
          .map((el) => el.outerHTML.slice(0, 115)),
      ),
  ).toEqual([]);
}
test("descriptions on hover, focus, modals and the guide", async ({
  page: p,
}) => {
  await p.goto("/");
  await button(p, "Walk past").hover();
  await expect(tip(p)).toContainText("passing the radio");
  await p.keyboard.press("Escape");
  await expect(tip(p)).toHaveCount(0);
  await p.mouse.move(0, 0);
  await p.keyboard.press("Tab");
  await expect(tip(p)).toBeVisible();
  await coverage(p);
  for (const tab of ["Family", "Vault", "Settings", "Home"]) {
    await button(p, tab).click();
    await coverage(p);
  }
  for (const label of [
    "Demo controls",
    "About this simulation",
    "All features",
    "Invite",
  ]) {
    await button(p, label).click();
    await expect(p.getByRole("dialog")).toBeVisible();
    await coverage(p);
    await button(p, "Close").click();
  }
  await button(p, "Play on radio").hover();
  await expect(tip(p)).toHaveText("Play or resume on the radio.");
  await button(p, "Play on radio").click();
  await button(p, "pause").hover();
  await expect(tip(p)).toHaveText("Pause playback on the radio.");
  await button(p, "Take the tour").click();
  await coverage(p);
});
test("touch help previews a control without activating it", async ({
  browser,
}) => {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 320, height: 720 },
  });
  try {
    await p.goto("/");
    const ask = () => button(p, "Button help").tap();
    await ask();
    await button(p, "Walk past").tap();
    await expect(tip(p)).toContainText("passing the radio");
    await expect(p.locator(".lesson strong")).toHaveText("A voice from home");
    await expect(tip(p)).toBeInViewport({ ratio: 1 });
    await button(p, "App").tap();
    await ask();
    await button(p, "Hold to broadcast").tap();
    await expect(tip(p)).toContainText("Hold to record");
    await expect(p.getByRole("status")).toHaveCount(0);
    await button(p, "Demo controls").tap();
    await ask();
    await button(p, "Turn Wi-Fi off").tap();
    await expect(tip(p)).toContainText("Wi-Fi outage");
    await expect(p.getByRole("dialog")).toBeVisible();
    await button(p, "Close").tap();
    await expect(p.locator(".tiny")).toHaveText("Radio online");
  } finally {
    await p.close();
  }
});
test("each physical radio key and dial gives a hint", async ({
  page: p,
  browserName,
}) => {
  test.skip(browserName !== "chromium");
  await p.goto("/");
  const canvas = p.locator(".model canvas");
  await canvas.waitFor();
  await p.waitForFunction(() => document.querySelector("canvas")?.width > 400);
  const box = await canvas.boundingBox();
  for (const [x, y, description] of [
    [139, 48, "radio off"],
    [188, 56, "previous"],
    [235, 58, "five seconds"],
    [282, 60, "Hold to save"],
    [329, 66, "Pause"],
    [375, 69, "Skip"],
    [444, 73, "Hold to record"],
    [528, 71, "volume"],
  ]) {
    await p.mouse.move(
      box.x + (x / 660) * box.width,
      box.y + (y / 400) * box.height,
    );
    await expect(tip(p)).toContainText(description);
  }
  await p.mouse.move(0, 0);
  await expect(tip(p)).toHaveCount(0);
});
