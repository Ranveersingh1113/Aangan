import { Clip, Home, sample } from "./core";

// Assemble on the receiving radio. No new audio is uploaded for the show.
export function sundayTracks(r: Home, demo: boolean, now = Date.now()) {
  const week = now - 7 * 86400000;
  const pool = [...r.history, ...r.vault]
    .filter((c) => c.at >= week && c.at <= now)
    .sort((a, b) => b.at - a.at);
  const selection = new Map<string, Clip>();
  // Give each household a turn before including a second message.
  for (const c of pool) {
    if (selection.size === 3) break;
    if (![...selection.values()].some((m) => m.from === c.from))
      selection.set(c.id, c);
  }
  for (const c of pool) {
    if (selection.size === 3) break;
    selection.set(c.id, c);
  }
  const voices = [...selection.values()].sort((a, b) => a.at - b.at);
  if (demo) {
    if (!voices.length) voices.push(sample());
    if (!voices.some((m) => m.from === "b"))
      voices.push({
        ...sample(0, "b"),
        src: "/greeting.mp3",
        language: "en-IN",
      });
    else if (voices.length === 1) voices.push(sample(2));
  }
  if (!voices.length) return [];
  const host = (id: string): Clip => ({
    id,
    from: "host",
    src: "/" + id + ".mp3",
    at: now,
  });
  return [host("sunday"), ...voices.slice(0, 3), host("signoff")];
}
