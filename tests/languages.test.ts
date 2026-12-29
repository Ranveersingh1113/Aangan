import { test, expect } from "vitest";
import { languages, route } from "../src/lib/languages";
import { Studio } from "../src/lib/studio";
import { vi, afterEach } from "vitest";
afterEach(() => vi.unstubAllGlobals());
test("one preferred language plus optional understood languages", () => {
  for (const a of Object.keys(languages))
    for (const b of Object.keys(languages)) {
      expect(route(a, b, [])).toBe(a === b ? null : b);
      expect(route(a, b, [a])).toBe(null);
    }
});
test.each([
  ["hi-IN", [], "/0.mp3"],
  ["en-IN", ["hi-IN"], "/0.mp3"],
  ["en-IN", [], "/1.mp3"],
] as const)(
  "one playback per message for %s %j",
  async (language, understood, src) => {
    const s = new Studio(() => {});
    s.r.language = language;
    s.r.understood = [...understood];
    const plays: string[] = [];
    vi.stubGlobal(
      "Audio",
      class {
        constructor(public url: string) {}
        play() {
          plays.push(this.url);
        }
        pause() {}
      },
    );
    await s.play();
    s.player!.onended!(new Event("ended"));
    expect(plays).toEqual([src]);
    expect(s.r.queue).toHaveLength(0);
  },
);
