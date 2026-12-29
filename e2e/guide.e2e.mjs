import { test, expect } from "@playwright/test";
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const jump = async (p, text) => {
  await click(p, "All features");
  await p.locator(".directory .row").filter({ hasText: text }).click();
};
test.beforeEach(async ({ page: p }) => {
  await p.addInitScript(() => {
    window.heard = [];
    const Audio = window.Audio;
    window.Audio = class extends Audio {
      constructor(src) {
        super(src);
        this.addEventListener("playing", () => window.heard.push(src));
      }
    };
  });
  await p.goto("/");
  await expect(p.locator(".coach")).toBeVisible({ timeout: 12000 });
});
test("self-paced story, Sunday transport and sample broadcast", async ({
  page: p,
}) => {
  const heard = () => p.evaluate(() => window.heard);
  await click(p, "Walk past");
  await expect.poll(heard).toEqual(["/0.mp3"]);
  await click(p, "Try London");
  await expect(p.locator(".location")).toContainText("04:30");
  await expect(p.locator(".badge")).toHaveText("1");
  await expect(p.locator(".tiny")).toContainText("Quiet hours");
  await click(p, "Hear translation");
  await expect.poll(heard).toEqual(["/0.mp3", "/1.mp3"]);
  await click(p, "Save & open");
  await expect(p.locator(".memory")).toHaveCount(1);
  await click(p, "Play show");
  await expect.poll(heard).toContain("/sunday.mp3");
  await click(p, "next");
  await expect.poll(() => heard().then((v) => v.at(-1))).toBe("/0.mp3");
  await click(p, "pause");
  await expect(p.locator(".message small")).toHaveText("Paused");
  await click(p, "Play on radio");
  await click(p, "next");
  await expect.poll(heard).toContain("/greeting.mp3");
  await click(p, "next");
  await expect.poll(heard).toContain("/signoff.mp3");
  await click(p, "next");
  await expect(p.locator(".onair")).toHaveCount(0);
  await expect(p.locator(".badge")).toHaveText("1");
  await jump(p, "Send your own voice");
  await click(p, "Send a sample");
  await expect.poll(heard).toContain("/2.mp3");
  await click(p, "Invite someone");
  await expect(p.getByRole("dialog")).toContainText("Create family");
});
test("mobile guide jumps to optional features, resumes and launches from Vault", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, "Hide guide");
  await click(p, "Show guide");
  await jump(p, "Languages & consent");
  await click(p, "Set languages");
  await expect(p.getByLabel("Preferred language")).toBeInViewport();
  await jump(p, "Make names personal");
  await click(p, "See family");
  await expect(p.locator(".person")).toHaveCount(3);
  await click(p, "Vault");
  await p.locator(".showcard").click();
  await expect(p.locator(".onair")).toBeVisible();
  await click(p, "Stop");
  await expect(p.locator(".onair")).toHaveCount(0);
  await expect(p.locator("main")).toHaveClass(/radio/);
});
