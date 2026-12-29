import { test, expect, vi, afterEach } from "vitest";
import {
  seed,
  deliver,
  eligible,
  home,
  minute,
  sample,
  quiet,
} from "../src/lib/core";
import { Studio } from "../src/lib/studio";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
test("all 1440 local minutes in four quiet schedules, three modes and two triggers", () => {
  const r = seed()[1];
  for (const [start, end] of [
    [1320, 480],
    [60, 150],
    [1395, 0],
    [0, 1],
  ]) {
    r.start = start;
    r.end = end;
    for (let t = 0; t < 1440; t++) {
      const asleep = (t - start + 1440) % 1440 < (end - start + 1440) % 1440;
      for (const mode of ["Always", "Smart", "Manual"])
        for (const event of ["motion", "tick"]) {
          r.mode = mode;
          const allowed =
            !asleep &&
            (mode === "Always" || (mode === "Smart" && event === "motion"));
          if (eligible(r, t, event) !== allowed)
            throw Error([start, end, t, mode, event].join(" "));
        }
    }
  }
});
test.each([
  ["Europe/London", "2026-03-29T00:59Z", 59],
  ["Europe/London", "2026-03-29T01:00Z", 120],
  ["Europe/London", "2026-10-25T01:00Z", 60],
  ["America/New_York", "2026-11-01T06:30Z", 90],
  ["Asia/Kolkata", "2026-12-27T18:30Z", 0],
  ["Asia/Kathmandu", "2026-12-27T18:30Z", 15],
  ["Pacific/Kiritimati", "2026-12-27T10:00Z", 0],
] as const)("local clock %s %s", (zone, date, t) =>
  expect(minute(home("1", "A", "B", zone), Date.parse(date))).toBe(t),
);
test("50 homes, 200 broadcasts, duplicate retries and no sender echo", () => {
  const homes = Array.from({ length: 50 }, (_, i) =>
    home(String(i), "guest", "home", "UTC"),
  );
  const clips = Array.from({ length: 200 }, (_, i) =>
    sample(0, String(i % 50)),
  );
  for (const c of clips) {
    deliver(homes, c);
    deliver(homes, c);
  }
  for (const h of homes)
    expect(h.queue.map((c) => c.id)).toEqual(
      clips.filter((c) => c.from !== h.id).map((c) => c.id),
    );
});
test("explicit pause survives round trip between households", () => {
  const s = new Studio(() => {});
  s.r.mode = "Always";
  s.pause();
  s.switch(0);
  s.switch(1);
  expect(eligible(s.r, 600, "tick")).toBe(false);
});
test("previous after a replay walks back through history", () => {
  const s = new Studio(() => {});
  vi.stubGlobal("AudioContext", class {});
  vi.spyOn(s, "play").mockResolvedValue(undefined);
  s.r.history = [sample(0), sample(2)];
  const old = s.r.history[0];
  s.action("previous");
  s.action("previous");
  expect(s.clip.id).toBe(old.id);
});
test("turning off with empty queue then receiving mail and powering up does not stick in pause", () => {
  const s = new Studio(() => {});
  vi.stubGlobal("AudioContext", class {});
  s.finish();
  s.action("power");
  deliver(s.homes, sample());
  s.action("power");
  expect(eligible(s.r, 600, "motion")).toBe(true);
});
test("late media result cannot restart playback after quiet hours begin", async () => {
  const s = new Studio(() => {});
  s.clip.src = "live";
  let resolve!: (x: object) => void;
  vi.spyOn(s, "api").mockImplementation(
    () => new Promise((r) => (resolve = r)),
  );
  const start = vi.fn();
  vi.stubGlobal(
    "Audio",
    class {
      play = start;
    },
  );
  const p = s.play();
  s.r.minute = 1320;
  resolve({ audio: "xx", mime: "audio/wav" });
  await p;
  expect(start).not.toHaveBeenCalled();
});
test("stale fetch after manual skip does not overwrite next player", async () => {
  const s = new Studio(() => {});
  s.clip.src = "live";
  s.r.queue.push(sample(2));
  let resolve!: (x: object) => void;
  vi.spyOn(s, "api").mockImplementation(
    () => new Promise((r) => (resolve = r)),
  );
  const events: string[] = [];
  vi.stubGlobal(
    "Audio",
    class {
      constructor(public url: string) {}
      play() {
        events.push(this.url);
      }
    },
  );
  const p = s.play();
  s.finish();
  resolve({ audio: "xx", mime: "audio/wav" });
  await p;
  expect(events).toEqual(["/2.mp3"]);
});
