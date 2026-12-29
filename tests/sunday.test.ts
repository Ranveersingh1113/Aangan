import { test, expect, vi } from "vitest";
import { home, sample } from "../src/lib/core";
import { sundayTracks } from "../src/lib/sunday";
import { Studio } from "../src/lib/studio";

test("real families never get fictional messages, old clips or pending arrivals", () => {
  const r = home("x", "Tester", "Home", "UTC");
  r.queue.push(sample());
  r.history.push({ ...sample(), at: Date.now() - 8 * 86400000 });
  expect(sundayTracks(r, false)).toEqual([]);
  const a = sample(),
    b = sample(2, "b");
  r.history.push(a, b);
  r.vault.push({ ...a });
  expect(sundayTracks(r, false).map((c) => c.id)).toEqual([
    "sunday",
    a.id,
    b.id,
    "signoff",
  ]);
});

test("show favours different speakers and caps playback at three family messages", () => {
  const r = home("x", "Tester", "Home", "UTC");
  r.history = [sample(2, "b"), sample(), sample(), sample()].map((c, i) => ({
    ...c,
    at: 100 + i,
  }));
  const tracks = sundayTracks(r, false, 110);
  expect(tracks.map((c) => c.from)).toEqual(["host", "b", "a", "a", "host"]);
});

test("skipping a Sunday track never consumes the paused announcement", () => {
  const s = new Studio(() => {});
  const msg = s.clip;
  s.edition = {
    index: 0,
    tracks: sundayTracks(s.r, true),
    saved: { phase: "paused", pos: 1.5, duration: 5 },
  };
  s.r.phase = "paused";
  s.finish();
  expect(s.edition?.index).toBe(1);
  s.stopShow();
  expect(s.r).toMatchObject({
    queue: [msg],
    history: [],
    pos: 1.5,
    duration: 5,
    phase: "paused",
  });
});

test("quiet hours stop Sunday playback and leave normal queue intact", () => {
  const s = new Studio(() => {});
  s.edition = {
    index: 0,
    tracks: sundayTracks(s.r, true),
    saved: { phase: "idle", pos: 0, duration: 0 },
  };
  s.r.phase = "playing";
  s.r.minute = 1321;
  s.player = {
    pause: vi.fn(),
    currentTime: 2,
    duration: 4,
  } as unknown as HTMLAudioElement;
  s.tick();
  expect(s.edition).toBeUndefined();
  expect(s.r.queue).toHaveLength(1);
  expect(s.r.phase).toBe("idle");
});
