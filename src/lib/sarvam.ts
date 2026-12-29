async function post(path: string, data: FormData | object) {
  const form = data instanceof FormData;
  const res = await fetch("https://api.sarvam.ai/" + path, {
    method: "POST",
    headers: {
      "api-subscription-key": process.env.SARVAM_API_KEY || "",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(22000),
  });
  if (!res.ok) throw Error(path + " " + res.status);
  return res.json();
}
export async function speak(text: string, lang = "en-IN") {
  const out = await post("text-to-speech", {
    text,
    target_language_code: lang,
    model: "bulbul:v3",
    speaker: lang === "hi-IN" ? "priya" : "shubh",
    pace: 1.05,
  });
  return Buffer.from(out.audios[0], "base64");
}
export async function recognize(file: Blob, source: string) {
  const form = new FormData();
  form.append(
    "file",
    file,
    "clip." +
      (file.type.includes("webm")
        ? "webm"
        : file.type.includes("wav")
          ? "wav"
          : file.type.includes("mp4")
            ? "mp4"
            : "mp3"),
  );
  form.append("model", "saaras:v3");
  form.append("mode", "transcribe");
  form.append("language_code", source);
  const { transcript } = await post("speech-to-text", form);
  if (!transcript?.trim()) throw Error("Empty recording");
  return transcript;
}
export async function translate(
  file: Blob,
  source = "hi-IN",
  target = "en-IN",
) {
  const transcript = await recognize(file, source);
  const { translated_text } = await post("translate", {
    input: transcript,
    source_language_code: source,
    target_language_code: target,
    model: "sarvam-translate:v1",
  });
  return speak(translated_text, target);
}
