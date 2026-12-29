// Real-time run of the 90-second tour. Set OFFLINE_TOUR=1 to cut the network after it starts.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.events = [];
    const AudioElement = window.Audio;
    window.Audio = class extends AudioElement {
      constructor(src) {
        super(src);
        this.addEventListener("playing", () =>
          window.events.push({
            start: Date.now(),
            src: this.title || this.src.split("/").pop(),
          }),
        );
      }
    };
  });
  await p.goto(process.env.HOST_URL || "http://localhost:3100");
  await p.getByText("Good morning,").first().waitFor();
  await p.waitForTimeout(4000);
  await p.getByRole("button", { name: /take the tour/i }).click();
  const start = Date.now();
  if (process.env.OFFLINE_TOUR) await p.context().setOffline(true);
  await p.getByText("Your turn.", { exact: false }).waitFor({ timeout: 98000 });
  const duration = (Date.now() - start) / 1000;
  const events = await p.evaluate(() => window.events);
  console.log(
    "duration",
    duration,
    "events",
    events.map((e) => [e.src, (e.start - start) / 1000]),
    errors,
  );
  assert.ok(duration >= 88 && duration <= 92);
  assert.ok(
    events.every((e) => e.start - start < 40000 || e.start - start > 62000),
  );
  assert.deepEqual(
    events.map((e) => e.src),
    ["0.mp3", "0.mp3", "0.mp3", "1.mp3"],
  );
  assert.equal(errors.length, 0);
  await p.getByTitle("Replay").click();
  await p
    .getByText(/one family/i)
    .first()
    .waitFor();
  await p.getByTitle("Explore solo").click();
  await p.getByText("Simulate motion").waitFor();
  await p.close();
} finally {
  await browser.close();
}
