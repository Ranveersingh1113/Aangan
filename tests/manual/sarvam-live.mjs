// Explicit opt-in only. Uses paid Sarvam services with the packaged fictional Hindi sample.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { parseBuffer } from "music-metadata";
import { translate } from "../../src/lib/sarvam.ts";
assert.ok(process.env.SARVAM_API_KEY, "Set a server-side Sarvam key.");
const start = Date.now();
const audio = await translate(
  new Blob([readFileSync("public/0.mp3")], { type: "audio/mpeg" }),
);
const { format } = await parseBuffer(audio);
assert.ok(format.duration > 1 && format.duration < 15);
console.log(
  "Translation returned",
  format.duration,
  "seconds of",
  format.container,
  "audio after",
  Date.now() - start,
  "ms",
);
const form = new FormData();
form.append("file", new Blob([audio], { type: "audio/wav" }), "roundtrip.wav");
form.append("model", "saaras:v3");
form.append("mode", "transcribe");
form.append("language_code", "en-IN");
const res = await fetch("https://api.sarvam.ai/speech-to-text", {
  headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
  method: "POST",
  body: form,
  signal: AbortSignal.timeout(30000),
});
assert.equal(res.status, 200);
const { transcript } = await res.json();
console.log("English readback:", transcript);
for (const term of [/tomorrow/i, /retir/i, /video/i, /call/i])
  assert.match(transcript, term);
