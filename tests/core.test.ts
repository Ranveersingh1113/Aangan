import { expect, test } from "vitest";
import {
  seed,
  label,
  quiet,
  eligible,
  checkpoint,
  capture,
  deliver,
} from "../src/lib/core";
test("personal names and isolated queues", () => {
  let f = seed();
  expect(label(f[1], f[0])).toBe("Maa");
  expect(label(f[2], f[0])).toBe("Sunita Sharma");
  let m = f[1].queue[0];
  deliver(f, m);
  deliver(f, m);
  expect(f.map((x) => x.queue.length)).toEqual([0, 1, 1]);
});
test("night, motion and pause", () => {
  let r = seed()[1];
  for (const t of [1320, 0, 479]) expect(quiet(r, t)).toBe(true);
  for (const t of [480, 1319]) expect(quiet(r, t)).toBe(false);
  expect(eligible(r, 1320, "motion")).toBe(false);
  expect(eligible(r, 480, "tick")).toBe(false);
  expect(eligible(r, 480, "motion")).toBe(true);
  r.mode = "Manual";
  expect(eligible(r, 480, "motion")).toBe(false);
  r.mode = "Always";
  expect(eligible(r, 480, "tick")).toBe(true);
  r.phase = "paused";
  expect(eligible(r, 480, "motion")).toBe(false);
});
test("hold and tour", () => {
  expect([
    capture(499, false),
    capture(500, false),
    capture(900, true),
  ]).toEqual([false, true, false]);
  expect([0, 8, 18, 30, 40, 52, 62, 76, 83, 90].map(checkpoint)).toEqual([
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
  ]);
});
