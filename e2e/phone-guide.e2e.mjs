import { test, expect } from "@playwright/test";
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
test("simulation note and all nine hands-on phone stops", async ({
  page: p,
}) => {
  await p.goto("/");
  await click(p, "About this simulation");
  const modal = p.getByRole("dialog");
  await expect(modal).toContainText("browser simulation");
  await expect(modal).toContainText("wooden radios");
  await expect(modal.getByRole("img")).toBeVisible();
  await click(p, "Close");
  await click(p, "Phone guide");
  for (const [i, selector] of [
    ".place",
    ".inbox",
    ".memory",
    ".showcard",
    ".broadcast",
    ".person button",
    ".playback-options",
    ".languages",
    ".settings button",
  ].entries()) {
    const control = p.locator(".phone .guided-control");
    await expect(control).toHaveCount(1);
    await expect(p.locator(selector + ".guided-control")).toBeInViewport({
      ratio: 0.8,
    });
    if (i === 1) await click(p, "Save memory");
    if (i === 3) await expect(p.locator(".memory")).toHaveCount(1);
    if (i === 6)
      await p.locator(".settings select").first().selectOption("Manual");
    if (i === 7) await p.getByLabel("Preferred language").selectOption("ta-IN");
    if (i === 8) {
      await click(p, "Turn off radio");
      await click(p, "Turn on radio");
    }
    await click(p, i === 8 ? "Finish" : "Next step");
  }
  await expect(p.locator(".guided-control")).toHaveCount(0);
  await expect(p.getByRole("region", { name: "Hands-on guide" })).toBeVisible();
});
test("mobile phone guide opens directly and survives radio playback", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/");
  await click(p, "App");
  await click(p, "Next step");
  await expect(p.locator(".inbox.guided-control")).toBeVisible();
  await click(p, "Open radio to listen");
  await click(p, "Back to app");
  await click(p, "All phone steps");
  await p
    .locator(".directory .row")
    .filter({ hasText: "Hear familiar voices" })
    .click();
  await expect(p.getByLabel("Preferred language")).toBeInViewport();
  await click(p, "Hide guide");
  await expect(p.locator(".guided-control")).toHaveCount(0);
  await click(p, "Show guide");
  await expect(p.locator(".languages.guided-control")).toBeInViewport();
  await click(p, "Radio");
  await expect(p.getByLabel("Hands-on guide")).toBeVisible();
});
