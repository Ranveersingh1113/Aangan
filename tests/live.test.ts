import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("private one-use rooms and ordered clips", async () => {
  process.env.RADIO_DB = ":memory:";
  const { POST } = await import("../src/app/api/route");
  const call = async (action: string, token = "", extra = {}) => {
    const r = await POST(
      new Request("http://localhost/api", {
        method: "POST",
        headers: { authorization: token },
        body: JSON.stringify({
          action,
          name: "Test",
          city: "London",
          ...extra,
        }),
      }),
    );
    return r.json();
  };
  const a = await call("create"),
    outsider = await call("create");
  const { code } = await call("invite", a.token);
  const b = await call("join", "", { code });
  expect(b.token).toBeTruthy();

  expect((await call("join", "", { code })).error).toBeTruthy();
  const audio = readFileSync("public/0.mp3").toString("base64");
  const send = () =>
    call("send", a.token, { key: "test", audio, mime: "audio/mpeg" });
  expect((await send()).ok).toBe(true);
  await send();
  const { clips } = await call("sync", b.token);
  expect(clips).toHaveLength(1);
  expect((await call("sync", a.token)).clips).toHaveLength(0);
  expect(
    (await call("media", outsider.token, { id: clips[0].id })).error,
  ).toBeTruthy();
  expect((await call("media", b.token, { id: clips[0].id })).audio).toBe(audio);
});
