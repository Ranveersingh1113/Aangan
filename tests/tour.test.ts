import { test, expect, vi } from "vitest";
import { Studio } from "../src/lib/studio";
test("tour moves the same clip from Jaipur through both queues", () => {
  const s = new Studio(() => {});
  s.tour = 0;
  s.index = 0;
  s.homes[1].queue = [];
  s.advance(1);
  const id = s.homes[1].queue[0].id;
  expect(s.homes[2].queue[0].id).toBe(id);
  s.advance(4);
  expect(s.r.city).toBe("London");
  s.advance(5);
  expect(s.r.minute).toBe(510);
  s.advance(7);
  expect(s.r.vault[0].id).toBe(id);
  s.takeover();
  expect(s.tour).toBe(-1);
});
test("halfway through a bell, nighttime suspends playback", () => {
  const s = new Studio(() => {});
  s.r.phase = "ringing";
  s.r.minute = 1320;
  const stop = vi.fn();
  s.stopBell = stop;
  s.tick();
  expect(stop).toHaveBeenCalledOnce();
  expect(s.r.phase).toBe("idle");
});

test("manual Next and paused Next never start a batch", () => {
  for (const phase of ["idle", "paused"]) {
    const s = new Studio(() => {});
    s.r.mode = "Manual";
    s.r.phase = phase;
    s.r.queue.push({ ...s.clip, id: "second" });
    s.finish();
    expect(s.r.phase).toBe(phase);
    expect(s.clip.id).toBe("second");
  }
});
test("app view cancels a pending bell", () => {
  const s = new Studio(() => {});
  s.muted = true;
  s.r.phase = "ringing";
  s.tick();
  expect(s.r.phase).toBe("paused");
  expect(s.r.queue).toHaveLength(1);
});
