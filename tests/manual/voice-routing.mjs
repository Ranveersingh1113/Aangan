// Paid check using the supplied fictional Hindi recording. Creates and ends one test room.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const host = process.env.HOST_URL || "http://localhost:3100";
async function api(action, token = "", fields = {}) {
  const res = await fetch(host + "/api", {
    method: "POST",
    headers: { authorization: token, "content-type": "application/json" },
    body: JSON.stringify({ action, name: "Fixture", city: "Test", ...fields }),
  });
  assert.ok(res.ok, action + " " + res.status);
  return res.json();
}
const owner = await api("create");
try {
  const { code } = await api("invite", owner.token);
  const guest = await api("join", "", { code });
  const audio = readFileSync("public/0.mp3").toString("base64");
  await api("send", owner.token, {
    audio,
    consent: true,
    language: "hi-IN",
    mime: "audio/mpeg",
    key: "fixture",
  });
  const [clip] = (await api("sync", guest.token)).clips;
  assert.equal(clip.language, "hi-IN");
  const distinct = new Set();
  for (const target of ["hi-IN", "en-IN", "ta-IN", "mr-IN"]) {
    const data = await api("media", guest.token, { id: clip.id, target });
    assert.equal(data.translated, target !== "hi-IN");
    assert.ok((data.audio === audio) === (target === "hi-IN"));
    assert.ok(
      (await api("media", guest.token, { id: clip.id, target })).audio ===
        data.audio,
    );
    distinct.add(data.audio);
    console.log(
      target,
      data.translated ? "translated" : "original",
      Buffer.from(data.audio, "base64").length,
    );
  }
  assert.equal(distinct.size, 4);
} finally {
  await api("leave", owner.token);
}
