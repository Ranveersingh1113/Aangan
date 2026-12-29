import { test, expect, vi, beforeAll, afterEach } from "vitest";
import { readFileSync } from "node:fs";
let post: typeof import("../src/app/api/route").POST;
beforeAll(async () => {
  process.env.RADIO_DB = ":memory:";
  post = (await import("../src/app/api/route")).POST;
});
afterEach(() => vi.restoreAllMocks());
async function api(action: string, token = "", extra = {}) {
  const res = await post(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { authorization: token },
      body: JSON.stringify({ action, name: "Guest", city: "Home", ...extra }),
    }),
  );
  return res.json();
}
const invite = async (t: string) => (await api("invite", t)).code;
const join = async (t: string) => api("join", "", { code: await invite(t) });
const audio = readFileSync("public/0.mp3").toString("base64");
const send = (token: string, key = "a") =>
  api("send", token, { audio, key, mime: "audio/mpeg" });
test("invite race yields one winner across 16 tabs", async () => {
  const owner = await api("create"),
    code = await invite(owner.token);
  const results = await Promise.all(
    Array.from({ length: 16 }, () => api("join", "", { code })),
  );
  expect(results.filter((x) => x.token)).toHaveLength(1);
});
test("rotation, revoke, expiry and guest restrictions", async () => {
  let t = 1e12;
  vi.spyOn(Date, "now").mockImplementation(() => t);
  const { token } = await api("create"),
    guest = await join(token);
  expect((await api("invite", guest.token)).error).toBeTruthy();
  const a = await invite(token),
    b = await invite(token);
  expect((await api("preview", "", { code: a })).error).toBeTruthy();
  await api("revoke", token);
  expect((await api("preview", "", { code: b })).error).toBeTruthy();
  const c = await invite(token);
  t += 3600000;
  expect((await api("preview", "", { code: c })).error).toBeTruthy();
  t += 23 * 3600000;
  expect((await api("sync", guest.token)).error).toBeTruthy();
});
test("same millisecond join cannot see earlier announcement or fetch its audio", async () => {
  vi.spyOn(Date, "now").mockReturnValue(2e12);
  const { token } = await api("create"),
    first = await join(token);
  await send(token);
  const id = (await api("sync", first.token)).clips[0].id;
  const late = await join(token);
  await send(token, "b");
  expect((await api("sync", late.token)).clips).toHaveLength(1);
  expect((await api("media", late.token, { id })).error).toBeTruthy();
});
test("multiple senders, ordered deduplication, metadata only, removal cascades", async () => {
  const a = await api("create"),
    b = await join(a.token),
    c = await join(a.token),
    d = await join(a.token);
  await Promise.all(
    Array.from({ length: 24 }, (_, i) =>
      send(i % 2 ? a.token : b.token, String(i % 12)),
    ),
  );
  const x = await api("sync", c.token),
    y = await api("sync", d.token);
  expect(x.clips).toHaveLength(12);
  expect(x.clips).toEqual(y.clips);
  expect(x.clips.map((v: any) => v.seq)).toEqual(
    x.clips.map((v: any) => v.seq).sort((a: number, b: number) => a - b),
  );
  expect(Object.keys(x.clips[0]).sort()).toEqual([
    "at",
    "from",
    "id",
    "language",
    "seq",
  ]);
  await api("remove", a.token, { id: b.id });
  expect((await api("sync", b.token)).error).toBeTruthy();
  expect((await api("sync", c.token)).clips).toHaveLength(6);
  await api("leave", a.token);
  expect((await api("sync", c.token)).error).toBeTruthy();
});
test("retry after last allowed recording stays idempotent", async () => {
  const { token } = await api("create");
  for (let i = 0; i < 40; i++)
    expect((await send(token, String(i))).ok).toBe(true);
  expect((await send(token, "39")).ok).toBe(true);
  expect((await send(token, "40")).error).toBeTruthy();
});

test("translation requires sender and recipient opt-in, provider failure preserves original", async () => {
  const a = await api("create"),
    b = await join(a.token);
  vi.stubEnv("SARVAM_API_KEY", "test-only");
  const upstream = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("unavailable"));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const publish = (key: string, consent: boolean) =>
      api("send", a.token, { audio, key, mime: "audio/mpeg", consent });
    await publish("one", true);
    const first = (await api("sync", b.token)).clips[0];
    await api("media", b.token, { id: first.id, target: "hi-IN" });
    await publish("two", false);
    expect(upstream).not.toHaveBeenCalled();
    const second = (await api("sync", b.token)).clips[1];
    await api("media", b.token, { id: second.id, target: "ta-IN" });
    expect(upstream).not.toHaveBeenCalled();
    await publish("three", true);
    const last = (await api("sync", b.token)).clips[2];
    const fallback = await api("media", b.token, {
      id: last.id,
      target: "ta-IN",
    });
    expect(fallback.translated).toBe(false);
    await vi.waitFor(() => expect(warning).toHaveBeenCalledOnce());
    expect(upstream).toHaveBeenCalledOnce();
    const { clips } = await api("sync", b.token);
    expect(clips).toHaveLength(3);
    expect(clips[2].language).toBe("hi-IN");
    expect((await api("media", b.token, { id: clips[2].id })).audio).toBe(
      audio,
    );
  } finally {
    vi.unstubAllEnvs();
  }
});
