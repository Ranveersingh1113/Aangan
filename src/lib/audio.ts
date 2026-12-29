let ctx: AudioContext;
export function enable() {
  if (typeof AudioContext === "undefined") return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
export function bell(volume: number) {
  const c = enable();
  if (!c) {
    const bells = document.createElement("audio");
    bells.src = "/chimes.wav";
    bells.volume = volume;
    void bells.play().catch(() => {});
    return () => bells.pause();
  }
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(c.destination);
  for (const delay of [0, 0.65])
    for (const [freq, level] of [
      [698, 0.13],
      [1399, 0.035],
      [2093, 0.012],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain(),
        at = c.currentTime + delay;
      o.frequency.value = freq * (delay ? 1.25 : 1);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.00001, at + 1.25);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + 1.3);
    }
  return () => out.disconnect();
}
// Normalize browser-specific codecs into mono PCM for reliable duration checks.
export async function wav(blob: Blob) {
  const context = enable();
  if (!context) throw Error("Audio encoding unsupported");
  const raw = await context.decodeAudioData(await blob.arrayBuffer());
  const n = Math.min(960000, Math.floor(raw.duration * 16000)),
    mix = new OfflineAudioContext(1, n, 16000),
    s = mix.createBufferSource();
  s.buffer = raw;
  s.connect(mix.destination);
  s.start();
  const samples = (await mix.startRendering()).getChannelData(0);
  const data = new ArrayBuffer(44 + n * 2),
    v = new DataView(data);
  for (const [i, h] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ] as const)
    new Uint8Array(data, i, h.length).set(new TextEncoder().encode(h));
  for (const [i, num] of [
    [4, n * 2 + 36],
    [16, 16],
    [20, 65537],
    [24, 16000],
    [28, 32000],
    [32, 1048578],
    [40, n * 2],
  ])
    v.setUint32(i, num, true);
  samples.forEach((x, i) =>
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true),
  );
  return new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = no;
    r.readAsDataURL(new Blob([data]));
  });
}
