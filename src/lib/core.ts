export type Clip = {
  id: string;
  from: string;
  src: string;
  language?: string;
  consent?: boolean;
  title?: string;
  at: number;
  seq?: number;
};
export const cues = [0, 8, 18, 30, 40, 52, 62, 76, 83, 90];
export const checkpoint = (s: number) => cues.filter((n) => n <= s).length - 1;
export const capture = (ms: number, cancel: boolean) => ms >= 500 && !cancel;
export function home(
  id: string,
  name: string,
  city: string,
  zone: string,
  minute: number | null = null,
) {
  return {
    id,
    name,
    city,
    zone,
    minute,
    aliases: {} as Record<string, string>,
    queue: [] as Clip[],
    history: [] as Clip[],
    vault: [] as Clip[],
    phase: "idle",
    volume: 0.75,
    mode: "Smart",
    power: true,
    online: true,
    start: 1320,
    end: 480,
    language: "hi-IN",
    understood: [] as string[],
    consent: false,
    pos: 0,
    duration: 0,
    pausedNight: false,
  };
}
export type Home = ReturnType<typeof home>;
export function seed() {
  const a = home("a", "Sunita Sharma", "Jaipur", "Asia/Kolkata", 600),
    b = home("b", "Rahul Sharma", "Bengaluru", "Asia/Kolkata", 600),
    c = home("c", "Priya Sharma", "London", "Europe/London", 270);
  b.aliases.a = "Maa";
  c.language = "en-IN";
  b.queue.push(sample());
  return [a, b, c];
}
export function sample(n = 0, from = "a"): Clip {
  return {
    id: crypto.randomUUID(),
    from,
    src: "/" + n + ".mp3",
    language: "hi-IN",
    at: Date.now(),
  };
}
export const label = (viewer: Home, sender: Home) =>
  viewer.aliases[sender.id] || sender.name;
export function deliver(f: Home[], m: Clip) {
  for (const r of f)
    if (
      r.id !== m.from &&
      ![...r.queue, ...r.history].some((x) => x.id === m.id)
    )
      r.queue.push(m);
}
export const quiet = (r: Home, t: number) =>
  r.start > r.end ? t >= r.start || t < r.end : t >= r.start && t < r.end;
export const eligible = (r: Home, t: number, trigger: string) =>
  r.power &&
  r.online &&
  r.phase === "idle" &&
  !!r.queue.length &&
  !quiet(r, t) &&
  (r.mode === "Always" || (r.mode === "Smart" && trigger === "motion"));
export function minute(r: Home, now = Date.now()) {
  if (r.minute !== null) return r.minute;
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: r.zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .split(":")
    .map(Number);
  return h * 60 + m;
}
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
export const stamp = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
