import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first();
const click = (p, name) => button(p, name).click();
const zone = Intl.supportedValuesOf("timeZone").find(
  (z) =>
    +new Date().toLocaleString("en-GB", {
      timeZone: z,
      hour: "2-digit",
      hour12: false,
    }) === 12,
);
const fill = async (p, name) => {
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=city]").fill(name);
  await p.locator("[name=zone]").selectOption(zone);
  await p.locator("form button").click();
};
async function call(p, action, data = {}) {
  return p.evaluate(
    async ({ action, data }) => {
      const { token } = JSON.parse(sessionStorage.aangan);
      return (
        await fetch("/api", {
          method: "POST",
          headers: { authorization: token },
          body: JSON.stringify({ action, ...data }),
        })
      ).json();
    },
    { action, data },
  );
}
async function owner(p) {
  await p.goto("/");
  await click(p, "Invite");
  await p.locator("[name=title]").fill("Tour test");
  await fill(p, "Ravi");
  await p.locator("input[readonly]").waitFor();
}
async function join(a, b, name) {
  const url = await a.locator("input[readonly]").inputValue();
  await b.goto(url);
  await fill(b, name);
  await expect(b.locator(".location button")).toContainText(name);
  await click(a, "Close");
}
const clip = {
  mime: "audio/mpeg",
  audio: readFileSync("public/0.mp3").toString("base64"),
};
async function record(p, delay = 1600) {
  const hold = button(p, "Hold to broadcast");
  await hold.click();
  await expect(p.getByRole("status")).toContainText("Microphone ready");
  if (delay < 500) return hold.click({ delay });
  // Measure the hold after the browser opens its audio device.
  await hold.hover();
  await p.mouse.down();
  await expect(p.locator(".broadcast")).toContainText("Release to send");
  await p.waitForTimeout(delay);
  await p.mouse.up();
}
test("two separate microphones exchange actual browser recordings", async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage();
  await owner(a);
  await join(a, b, "Anu");
  for (const [sender, receiver] of [
    [a, b],
    [b, a],
  ]) {
    await record(sender);
    await expect(sender.getByRole("status")).toContainText("Sent to family");
    await expect(receiver.locator(".badge")).toHaveText("1");
    await click(receiver, "Simulate motion");
    await expect(receiver.locator(".message small")).toHaveText(
      "Playing on radio",
    );
    await expect(receiver.locator(".badge")).toHaveText("0", {
      timeout: 10000,
    });
  }
  await call(a, "leave");
  await b.close();
});
test("two simultaneous senders, shared order, receiver-only media, removal clears vault", async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage(),
    c = await browser.newPage();
  await owner(a);
  await join(a, b, "Anu");
  await click(a, "Invite");
  await join(a, c, "Leela");
  const media = [];
  c.on("request", (r) => {
    if (r.url().endsWith("/api") && r.postDataJSON()?.action === "media")
      media.push(r.url());
  });
  await Promise.all([
    call(b, "send", { ...clip, key: "b" }),
    call(a, "send", { ...clip, key: "a" }),
  ]);
  await expect(c.locator(".badge")).toHaveText("2");
  const first = await c.locator(".message b").innerText();
  await click(c, "Save memory");
  await click(c, "next");
  expect(await c.locator(".message b").innerText()).not.toBe(first);
  await click(c, "Save memory");
  await click(c, "Vault");
  await expect(c.locator(".memory")).toHaveCount(2);
  expect(media).toEqual([]);
  await call(a, "remove", {
    id: (await b.evaluate(() => JSON.parse(sessionStorage.aangan))).id,
  });
  await expect(c.locator(".memory")).toHaveCount(1);
  await expect(b.getByText("Take the tour")).toBeVisible();
  await call(a, "leave");
  await b.close();
  await c.close();
});
test("record offline, persist across reload, send exactly once on reconnect", async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage();
  await owner(a);
  await join(a, b, "Anu");
  await a.context().setOffline(true);
  await expect(a.locator(".tiny")).toContainText("Offline");
  await record(a);
  await a.waitForTimeout(900);
  expect((await call(b, "sync")).clips).toHaveLength(0);
  await a.context().setOffline(false);
  await a.reload();
  await expect(b.locator(".badge")).toHaveText("1", { timeout: 9000 });
  await a.reload();
  await a.waitForTimeout(2100);
  expect((await call(b, "sync")).clips).toHaveLength(1);
  await call(a, "leave");
  await b.close();
});
test("denied microphone leaves sample playback usable", async ({ page: p }) => {
  await p.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await p.goto("/");
  await click(p, "Hold to broadcast");
  await expect(p.getByRole("status")).toContainText("Allow microphone");
  await click(p, "Play on radio");
  await expect(p.getByText("All caught up")).toBeVisible({ timeout: 9000 });
});
test("short press and navigation cancellation discard audio and stop tracks", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    window.tracks = [];
    navigator.mediaDevices.getUserMedia = async (x) => {
      const s = await gum(x);
      window.tracks.push(...s.getTracks());
      return s;
    };
  });
  await p.goto("/");
  await record(p, 160);
  await expect(p.getByRole("status")).toContainText("cancelled");
  await button(p, "Hold to broadcast").hover();
  await p.mouse.down();
  await p.waitForTimeout(900);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await p.mouse.up();
  await expect
    .poll(() =>
      p.evaluate(
        () => window.tracks.filter((t) => t.readyState === "live").length,
      ),
    )
    .toBe(0);
  await p.locator(".location button").click();
  await p.locator(".row").last().click();
  await expect(p.locator(".badge")).toHaveText("0");
});
test("full 60-second hold auto-sends once, release never resends", async ({
  page: p,
}) => {
  test.setTimeout(95000);
  await p.goto("/");
  await click(p, "Hold to broadcast");
  await expect(p.getByRole("status")).toContainText("Microphone ready");
  await button(p, "Hold to broadcast").hover();
  await p.mouse.down();
  await expect(p.getByRole("status")).toContainText("Sent · switch homes", {
    timeout: 71000,
  });
  await p.mouse.up();
  await p.locator(".location button").click();
  await p.locator(".row").last().click();
  await expect(p.locator(".badge")).toHaveText("1");
});
test("WebGL failure shows flat controls and sends play command", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...a) {
      return k.startsWith("webgl") ? null : orig.call(this, k, ...a);
    };
  });
  await p.goto("/");
  await expect(p.locator(".model [role=img]")).toBeVisible({ timeout: 10000 });
  await p.locator(".accessible").getByText("play", { exact: true }).click();
  await expect(p.locator(".message small")).toHaveText("Playing on radio");
});
test("live Sunday plays only this home's original audio and responds to revocation", async ({
  page: a,
  browser,
}) => {
  const b = await browser.newPage();
  await owner(a);
  await join(a, b, "Anu");
  await click(b, "Vault");
  await b.locator(".showcard").click();
  await expect(b.getByRole("status")).toContainText("Play or save");
  await call(a, "send", {
    ...clip,
    key: "radio",
    language: "hi-IN",
    consent: true,
  });
  await click(b, "Home");
  await expect(b.locator(".badge")).toHaveText("1");
  await click(b, "Save memory");
  await click(b, "Vault");
  await b.locator(".showcard").click();
  await expect(b.locator(".onair")).toContainText("1/3");
  const request = b.waitForRequest(
    (r) => r.url().endsWith("/api") && r.postDataJSON()?.action === "media",
  );
  await click(b, "next");
  expect((await request).postDataJSON().target).toBeFalsy();
  await expect(b.locator(".message b")).toHaveText("Ravi");
  await call(a, "leave");
  await expect(b.locator(".onair")).toHaveCount(0);
  await expect(b.getByText("Take the tour")).toBeVisible();
  await b.close();
});
