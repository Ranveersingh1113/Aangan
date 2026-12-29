import { test, expect } from "@playwright/test";
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "WebGL hit testing uses desktop Chrome",
);
test("real 3D controls, knob, long press, rotation, zoom and reset", async ({
  page: p,
}) => {
  await p.goto("/");
  const canvas = p.locator(".model canvas");
  await canvas.waitFor();
  await p.waitForFunction(
    () => document.querySelector(".model canvas")?.width > 400,
  );
  const box = await canvas.boundingBox();
  const hit = (x, y, delay = 55) =>
    p.mouse.click(
      box.x + (x * box.width) / 660,
      box.y + (y * box.height) / 400,
      { delay },
    );
  await hit(139, 48);
  await expect(p.locator(".tiny")).toContainText("Powered off");
  await hit(139, 48);
  await expect(p.locator(".tiny")).toContainText("Radio online");
  await hit(280, 60, 1150);
  await expect(p.getByRole("status")).toContainText("Saved");
  await hit(282, 60);
  await expect(p.locator(".message small")).toContainText("Playing");
  await hit(329, 66);
  await expect(p.locator(".message small")).toHaveText("Paused");
  await hit(375, 69);
  await expect(p.locator(".badge")).toHaveText("0");
  await hit(188, 56);
  await expect(p.locator(".message small")).toHaveText("Playing on radio");
  await hit(329, 66);
  const knob = { x: box.x + box.width * 0.8, y: box.y + box.height * 0.176 };
  await p.mouse.move(knob.x, knob.y);
  await p.mouse.down();
  await p.mouse.move(knob.x - 70, knob.y, { steps: 4 });
  await p.mouse.up();
  await expect
    .poll(async () => +(await p.getByLabel("Volume").inputValue()))
    .toBeLessThan(0.5);
  await hit(444, 73);
  await expect(p.getByRole("status")).toContainText("Microphone ready");
  const snap = async () => {
    await p.waitForTimeout(300);
    return canvas.screenshot();
  };
  const before = await snap();
  await p.mouse.move(box.x + 200, box.y + 220);
  await p.mouse.down();
  await p.mouse.move(box.x + 320, box.y + 240, { steps: 5 });
  await p.mouse.up();
  expect((await snap()).equals(before)).toBe(false);
  await p.mouse.wheel(0, -200);
  await p.getByTitle("Reset view").click();
  await hit(139, 48);
  await expect(p.locator(".tiny")).toContainText("Powered off");
});
