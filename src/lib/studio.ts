import { sundayTracks } from "./sunday";
import { route, languages } from "./languages";
import { get, set, del } from "idb-keyval";
import {
  Clip,
  Home,
  home,
  seed,
  sample,
  eligible,
  quiet,
  deliver,
  minute,
  checkpoint,
  cues,
  capture,
  label,
  stamp,
} from "./core";
import { enable, bell, wav } from "./audio";
export const guide = [
  "One family, three homes. Start in Jaipur with Sunita.",
  "One press sends your voice to every other home.",
  "In Bengaluru, walking past is enough. Listen for two bells.",
  "The phone controls playback. The radio speaks.",
  "London is asleep. Even movement leaves the message waiting.",
  "Morning alone doesn’t trigger Smart mode. Watch for movement.",
  "Priya prefers English. She hears only the translation. Rahul heard Maa’s Hindi.",
  "Save this announcement in the Memory Vault.",
  "Now try it with someone beside you.",
  "Your turn. Invite someone or explore on your own.",
];
type Session = { token: string; id: string; owner: boolean };
export class Studio {
  homes = seed();
  index = 1;
  family = "Sharma Family";
  tab = "Home";
  modal = "";
  view = "radio";
  pressed = "";
  toast = "";
  timer = 0;
  now = 0;
  elapsed = 0;
  tour = -1;
  lesson = 0;
  phoneStep = -1;
  guided = true;
  lastSent = "";
  showFinished = false;
  edition?: {
    tracks: Clip[];
    index: number;
    saved: Pick<Home, "pos" | "duration" | "phase">;
  };
  paused = false;
  last = 0;
  muted = false;
  session?: Session;
  code = "";
  url = "";
  seen: Record<string, number> = {};
  error = "";
  busy = false;
  ready = false;
  record?: MediaRecorder;
  stream?: MediaStream;
  pending = false;
  start = 0;
  cancelled = false;
  resume = false;
  player?: HTMLAudioElement;
  generation = 0;
  stopBell?: () => void;
  translated = "";
  override = false;
  playing = false;
  cache = new Map<string, string>();
  outbox: any[] = [];
  flushing = false;
  syncing = false;
  constructor(public draw: () => void) {}
  get r() {
    return this.homes[this.index];
  }
  get clip() {
    return this.edition
      ? this.edition.tracks[this.edition.index]
      : this.r.queue[0];
  }
  get night() {
    return quiet(this.r, minute(this.r));
  }
  get step() {
    return checkpoint(this.tour);
  }
  name(m?: Clip) {
    if (m?.from === "host") return "Aangan RJ";
    const x = this.homes.find((h) => h.id === m?.from);
    return x ? label(this.r, x) : "Family";
  }
  notify(s: string) {
    this.toast = s;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.toast = "";
      this.draw();
    }, 2900);
    this.draw();
  }
  async api(action: string, data: object = {}) {
    const res = await fetch("/api", {
      method: "POST",
      headers: {
        authorization: this.session?.token || "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, ...data }),
    });
    const obj = await res.json();
    if (!res.ok) throw Error(obj.error);
    return obj;
  }
  // Pin the two short public tour clips for the lifetime of the demo page.
  samples = new Map<string, string>();
  preload() {
    for (const path of ["/0.mp3", "/1.mp3"]) {
      if (this.samples.has(path)) continue;
      fetch(path)
        .then(async (res) => {
          if (!res.ok) return;
          const blob = await res.blob();
          if (!this.samples.has(path))
            this.samples.set(path, URL.createObjectURL(blob));
        })
        .catch(() => {}); // Playback still has the original URL if preloading failed.
    }
  }
  init() {
    this.preload();
    const code = new URL(location.href).searchParams.get("join");
    if (code) {
      this.code = code;
      this.modal = "Join family";
      this.api("preview", { code })
        .then((x) => {
          this.family = x.title;
          this.draw();
        })
        .catch((e) => {
          this.error = e.message;
          this.draw();
        });
    } else if (sessionStorage.aangan) {
      this.session = JSON.parse(sessionStorage.aangan);
      this.restore();
    }
    this.draw();
  }
  async restore() {
    const s = this.session!;
    const stored = await get(s.id).catch(() => null);
    if (this.session !== s) return;
    const r =
      stored?.radio ||
      home(
        s.id,
        "Guest",
        "My home",
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      );
    r.language ??= r.translate ? "en-IN" : "hi-IN";
    r.understood ??= [];
    r.phase = "idle";
    this.homes = [r];
    this.index = 0;
    this.outbox = stored?.outbox || [];
    this.sync();
  }
  persist() {
    if (this.session && this.r.id === this.session.id)
      void set(this.r.id, {
        radio: { ...this.r, ...this.edition?.saved },
        outbox: this.outbox,
      }).catch(() => this.notify("Local storage unavailable"));
  }
  async join(data: any) {
    const x = await this.api(this.code ? "join" : "create", {
      ...data,
      code: this.code,
    });
    this.reset();
    this.session = x;
    sessionStorage.aangan = JSON.stringify(x);
    history.replaceState({}, "", location.pathname);
    this.code = "";
    this.homes = [home(x.id, data.name, data.city, data.zone)];
    this.index = 0;
    this.r.language = data.language;
    this.r.understood = data.understood;
    this.r.consent = data.consent;
    this.family = data.title || "Family";
    this.modal = "";
    this.persist();
    await this.sync();
    if (x.owner) await this.invite();
  }
  async invite() {
    if (!this.session) {
      this.modal = "Create family";
      this.draw();
      return;
    }
    const { code } = await this.api("invite");
    this.url = location.origin + "/?join=" + code;
    this.modal = "Invite family";
    this.draw();
  }
  leave() {
    if (this.session) void del(this.session.id);
    delete sessionStorage.aangan;
    this.session = undefined;
    this.cache.clear();
    this.outbox = [];
    this.reset();
    this.modal = "";
    this.draw();
  }
  async sync() {
    const session = this.session;
    if (!session || this.syncing) return;
    this.syncing = true;
    try {
      const data = await this.api("sync");
      if (this.session !== session) return;
      const r = this.r;
      this.family = data.title;
      r.online = true;
      this.homes = data.people.map((p: any) => {
        this.seen[p.id] = p.seen;
        const h =
          this.homes.find((x) => x.id === p.id) ||
          home(p.id, p.name, p.city, "UTC");
        h.name = p.name;
        h.city = p.city;
        return h;
      });
      this.index = this.homes.indexOf(r);
      const ids = new Set(data.clips.map((c: Clip) => c.id));
      if (this.edition?.tracks.some((m) => m.src === "live" && !ids.has(m.id)))
        this.stopShow();
      if (!this.edition && this.clip && !ids.has(this.clip.id)) this.halt();
      for (const list of ["queue", "history", "vault"] as const)
        r[list] = r[list].filter((c) => ids.has(c.id));
      for (const k of this.cache.keys())
        if (!ids.has(k.split(":")[0])) this.cache.delete(k);
      for (const m of data.clips) {
        const existing = [...r.queue, ...r.history, ...r.vault].filter(
          (x) => x.id === m.id,
        );
        if (!existing.length) {
          m.src = "live";
          r.queue.push(m);
          if (!this.night) this.notify(this.name(m) + " sent an announcement");
        }
        for (const x of existing) x.language = m.language;
      }
      this.persist();
      this.flush();
    } catch (e: any) {
      if (e.message === "Session ended") {
        this.leave();
        this.notify(e.message);
      } else this.r.online = false;
    } finally {
      this.syncing = false;
      this.draw();
    }
  }
  async flush() {
    if (!this.session || this.flushing || !this.outbox.length) return;
    this.flushing = true;
    try {
      while (this.outbox.length) {
        await this.api("send", this.outbox[0]);
        this.outbox.shift();
        this.persist();
        this.notify("Sent to family");
      }
    } catch (e: any) {
      if (this.r.online) this.notify("Upload queued · " + e.message);
    } finally {
      this.flushing = false;
    }
  }
  halt(phase = "idle") {
    this.generation++;
    this.stopBell?.();
    this.stopBell = undefined;
    if (this.player) {
      this.player.pause();
      this.player.onended = null;
      this.player = undefined;
    }
    this.r.phase = phase;
    this.playing = false;
  }
  startShow() {
    if (this.record || this.pending || this.edition) return;
    if (this.night)
      return this.notify("Quiet hours · try Sunday Radio in the morning");
    if (!this.r.power) return this.notify("Turn on the radio first");
    const tracks = sundayTracks(this.r, !this.session);
    if (!tracks.length)
      return this.notify("Play or save a family message from this week first");
    this.takeover();
    enable();
    this.ready = true;
    this.muted = false;
    this.view = "radio";
    this.tab = "Home";
    const r = this.r;
    if (r.phase === "playing" || r.phase === "ringing") this.pause();
    this.showFinished = false;
    this.edition = {
      tracks,
      index: 0,
      saved: { pos: r.pos, duration: r.duration, phase: r.phase },
    };
    this.showTrack(0);
  }
  showTrack(index: number) {
    if (!this.edition) return;
    if (index >= this.edition.tracks.length) {
      this.showFinished = true;
      return this.stopShow();
    }
    const paused = this.edition.index !== index && this.r.phase === "paused";
    this.halt(paused ? "paused" : "idle");
    this.edition.index = Math.max(0, index);
    this.r.pos = this.r.duration = 0;
    if (!paused) this.play();
    this.draw();
  }
  stopShow() {
    if (!this.edition) return;
    this.halt();
    Object.assign(this.r, this.edition.saved);
    this.edition = undefined;
    this.translated = "";
    this.draw();
  }
  finish() {
    if (this.edition) return this.showTrack(this.edition.index + 1);
    const r = this.r,
      active = r.phase === "playing" || r.phase === "ringing",
      paused = r.phase === "paused",
      m = r.queue.shift();
    if (m) {
      r.history = r.history.filter((x) => x.id !== m.id);
      r.history.push(m);
    }
    r.pos = 0;
    r.duration = 0;
    this.halt(paused && r.queue.length ? "paused" : "idle");
    this.persist();
    if (active && r.queue.length && !this.night && r.power) this.play(false);
    this.draw();
  }
  async play(ring = false, local = false) {
    const r = this.r,
      m = this.clip;
    if (!m || !r.power || this.muted || this.record) return;
    if (this.night && !local) {
      this.notify("Quiet hours · use Play on the radio");
      return;
    }
    this.halt();
    this.override = this.night && local;
    const target = this.edition
      ? ""
      : route(m.language || "hi-IN", r.language, r.understood);
    this.translated = target || "";
    const id = this.generation;
    r.phase = ring ? "ringing" : "playing";
    this.draw();
    try {
      if (ring) {
        this.stopBell = bell(r.volume);
        await new Promise((ok) => setTimeout(ok, 1500));
      }
      if (id !== this.generation) return;
      let src = m.src;
      if (src === "live" || (src.startsWith("data:") && target)) {
        const k = m.id + ":" + (target || "original");
        if (this.cache.has(k)) src = this.cache.get(k)!;
        else {
          if (target) this.notify("Translating to " + languages[target] + "…");
          const data =
            src === "live"
              ? await this.api("media", { id: m.id, target })
              : m.consent
                ? await this.api("solo", {
                    target,
                    language: m.language,
                    consent: true,
                    audio: src.split(",")[1],
                  }).catch(() => null)
                : null;
          if (id !== this.generation) return;
          if (data?.audio) src = "data:" + data.mime + ";base64," + data.audio;
          if (src === "live") throw Error("Recording unavailable");
          if (target && !data?.translated) {
            this.translated = "";
            this.notify("Translation unavailable · playing original");
          } else this.cache.set(k, src);
        }
      } else if (target) {
        const n = Number(src[1]);
        src =
          target === "en-IN"
            ? "/" + (n + 1) + ".mp3"
            : "/" + n + "-" + target.slice(0, 2) + ".mp3";
      }
      if (id !== this.generation) return;
      if (this.night && !this.override) {
        this.halt();
        return;
      }
      const cached = this.tour >= 0 ? this.samples.get(src) : undefined;
      const p = (this.player = new Audio(cached || src));
      if (cached) p.title = src.slice(1);
      p.volume = r.volume;
      p.currentTime = r.pos;
      r.phase = "playing";
      p.onended = () => {
        if (id !== this.generation) return;
        r.pos = 0;
        this.finish();
      };
      await p.play();
      if (id !== this.generation) {
        p.pause();
        return;
      }
      this.playing = true;
    } catch {
      if (id === this.generation) {
        this.halt("paused");
        this.notify("Audio paused · press Play to retry");
      }
    }
  }
  pause() {
    if (this.player) this.r.pos = this.player.currentTime;
    this.halt("paused");
  }
  trigger(t: string) {
    if (
      !this.edition &&
      !this.muted &&
      this.ready &&
      eligible(this.r, minute(this.r), t)
    )
      this.play(true);
  }
  switch(i: number) {
    if (this.record) return;
    this.stopShow();
    this.halt(this.r.phase === "paused" ? "paused" : "idle");
    this.index = i;
    this.showFinished = false;
    this.tab = "Home";
    this.modal = "";
    this.draw();
  }
  reset() {
    this.stopShow();
    this.lesson = 0;
    this.phoneStep = -1;
    this.lastSent = "";
    this.showFinished = false;
    this.halt();
    this.homes = seed();
    this.index = 1;
    this.tour = -1;
    this.paused = false;
    this.tab = "Home";
    this.family = "Sharma Family";
    this.modal = "";
    this.toast = "";
    this.draw();
  }
  save(title = "Family memory") {
    const r = this.r,
      c = this.clip || r.history.at(-1);
    if (c?.from === "host" || c?.src === "/greeting.mp3")
      return this.notify("Choose a family announcement to save");
    if (!c) return this.notify("Play a message first");
    if (!r.vault.some((x) => x.id === c.id)) r.vault.unshift({ ...c, title });
    this.notify("Saved to Memory Vault");
    this.persist();
  }
  replay(c: Clip, local = false) {
    if (this.night && !local) return this.notify("Quiet hours · use the radio");
    this.halt();
    this.stopShow();
    this.r.queue = [c, ...this.r.queue.filter((x) => x.id !== c.id)];
    this.r.pos = 0;
    this.tab = "Home";
    this.view = "radio";
    this.muted = false;
    this.play(false, local);
  }
  action = (key: string, value?: number, local = true) => {
    this.takeover();
    this.ready = true;
    enable();
    const r = this.r;
    if (this.record && !["talkEnd", "cancel", "pause"].includes(key)) return;
    if (key === "power") {
      this.stopShow();
      r.power = !r.power;
      if (!r.power && this.clip) this.pause();
      else if (!this.clip) r.phase = "idle";
    }
    if (!r.power) return this.draw();
    this.pressed = key;
    setTimeout(() => {
      if (this.pressed === key) {
        this.pressed = "";
        this.draw();
      }
    }, 200);
    switch (key) {
      case "save":
        this.save();
        break;
      case "volume":
        r.volume = value!;
        if (this.player) this.player.volume = value!;
        break;
      case "play":
        if (!local && this.night)
          return this.notify("Quiet hours · use the radio");
        if (this.muted) {
          this.view = "radio";
          this.muted = false;
        }
        if (!this.clip && r.history.length)
          return this.replay(r.history.at(-1)!, local);
        if (this.clip) this.play(false, local);
        else this.notify("No announcements yet");
        break;
      case "cancel":
      case "pause":
        if (this.record) this.end(true);
        else if (this.clip) this.pause();
        break;
      case "next":
        if (this.clip) this.finish();
        break;
      case "previous": {
        if (this.edition) return this.showTrack(this.edition.index - 1);
        const current = r.history.findIndex((c) => c.id === this.clip?.id);
        const m = current < 0 ? r.history.at(-1) : r.history[current - 1];
        if (m) this.replay(m);
        else this.notify("No previous message");
        break;
      }
      case "rewind":
        r.pos = Math.max(0, r.pos - 5);
        if (this.player) this.player.currentTime = r.pos;
        break;
      case "talkStart":
        this.talk();
        break;
      case "talkEnd":
        this.end(false);
        break;
      case "motion":
        this.muted = false;
        this.view = "radio";
        this.trigger("motion");
        this.notify(
          this.night
            ? "Movement detected · quiet hours"
            : !this.clip
              ? "No pending announcements"
              : r.mode === "Manual"
                ? "Manual mode · press Play"
                : "Movement detected",
        );
        break;
      case "sample":
        deliver(this.homes, sample(2, r.id === "a" ? "b" : "a"));
        this.notify("Sample added · simulate movement");
        break;
    }
    this.persist();
    this.draw();
  };
  async talk() {
    if (this.pending || this.record) return;
    this.pending = true;
    this.cancelled = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error();
      const first = !this.stream;
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.stream = s;
      if (first || this.cancelled) {
        s.getTracks().forEach((t) => t.stop());
        return this.notify("Microphone ready · hold again to talk");
      }
      this.resume = ["playing", "ringing"].includes(this.r.phase);
      if (this.resume) this.pause();
      const recorder = (this.record = new MediaRecorder(s));
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = async () => {
        const send = !this.cancelled;
        this.record = undefined;
        this.draw();
        if (this.resume && !this.night) this.play();
        if (!send) return;
        try {
          const key = crypto.randomUUID(),
            r = this.r,
            audio = await wav(new Blob(parts));
          if (this.session) {
            this.outbox.push({
              key,
              audio,
              mime: "audio/wav",
              consent: r.consent,
              language: r.language,
            });
            this.persist();
            this.notify("Sending…");
            this.flush();
          } else {
            deliver(this.homes, {
              id: key,
              from: r.id,
              language: r.language,
              consent: r.consent,
              src: "data:audio/wav;base64," + audio,
              at: Date.now(),
            });
            this.lastSent = key;
            this.notify("Sent · switch homes to listen");
          }
        } catch {
          this.notify("Could not encode. Please record again.");
        }
      };
      recorder.start();
      this.start = performance.now();
      this.draw();
    } catch {
      this.stream?.getTracks().forEach((t) => t.stop());
      this.record = undefined;
      this.notify("Allow microphone access or try a sample");
    } finally {
      this.pending = false;
      this.draw();
    }
  }
  end(cancel: boolean) {
    if (this.pending) this.cancelled = true;
    if (!this.record || this.record.state === "inactive") return;
    this.cancelled = !capture(performance.now() - this.start, cancel);
    this.record.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.cancelled) this.notify("Recording cancelled");
  }
  takeover() {
    if (this.tour >= 0) {
      this.tour = -1;
      this.pressed = "";
      this.paused = false;
      if (this.player) this.pause();
      else this.halt();
      this.draw();
    }
  }
  advance(n: number) {
    if (n === 1) {
      deliver(this.homes, sample());
      this.pressed = "talkStart";
    }
    if (n === 2) {
      this.pressed = "";
      this.switch(1);
      this.trigger("motion");
    }
    if (n === 3 && this.r.history.length) this.replay(this.r.history.at(-1)!);
    if (n === 4) this.switch(2);
    if (n === 5) this.r.minute = 510;
    if (n === 6) this.trigger("motion");
    if (n === 7) {
      const clip = this.r.history.at(-1) || this.clip;
      if (clip) this.r.vault = [{ ...clip, title: "Papa’s retirement" }];
      this.tab = "Vault";
    }
    if (n === 9) this.tour = 90;
  }
  seek(n: number) {
    this.reset();
    this.view = "radio";
    this.muted = false;
    this.ready = true;
    enable();
    this.tour = cues[n];
    if (n === 0) this.preload();
    this.last = performance.now();
    this.homes[1].queue = [];
    this.index = n < 2 ? 0 : n < 4 ? 1 : 2;
    if (n >= 1) deliver(this.homes, sample());
    if (n >= 4) this.homes[1].history.push(this.homes[1].queue.shift()!);
    if (n >= 5) this.r.minute = 510;
    if (n >= 7) {
      this.r.history.push(this.r.queue.shift()!);
      this.r.vault = [{ ...this.r.history[0], title: "Papa’s retirement" }];
      this.tab = "Vault";
    }
    if (n === 2 || n === 6) this.trigger("motion");
    if (n === 3) this.play();
    this.draw();
  }
  hold() {
    this.paused = !this.paused;
    this.last = performance.now();
    if (this.paused) {
      this.player?.pause();
      if (this.r.phase === "ringing") this.pause();
    } else if (this.player)
      this.player.play().catch(() => this.notify("Resume audio with Play"));
    else if (this.r.phase === "paused") this.play();
    this.draw();
  }
  lastMinute = -1;
  tick() {
    const current = minute(this.r);
    const refresh =
      this.lastMinute !== current ||
      this.tour >= 0 ||
      !!this.record ||
      !!this.player ||
      ["ringing", "playing"].includes(this.r.phase);
    this.lastMinute = current;
    const now = performance.now();
    if (this.record && now - this.start >= 60000) this.end(false);
    if (this.tour >= 0 && !this.paused && this.tour < 90) {
      const old = this.tour,
        n = this.step;
      this.tour += (now - this.last) / 1000;
      this.last = now;
      if (this.step !== n) this.advance(this.step);
      else {
        if (old < 32 && this.tour >= 32) this.pause();
        if (old < 35 && this.tour >= 35) this.play();
        if (old < 45 && this.tour >= 45) this.actionDemo();
        if (old < 59 && this.tour >= 59) this.notify("Someone is approaching…");
      }
    }
    if (this.edition && this.night) this.stopShow();
    if (this.player) {
      this.r.pos = this.player.currentTime;
      this.r.duration = this.player.duration || 0;
    }
    if (this.muted && ["ringing", "playing"].includes(this.r.phase))
      this.pause();
    if (
      this.night &&
      !this.override &&
      ["ringing", "playing"].includes(this.r.phase)
    )
      this.halt();
    if (this.tour < 0 && !this.record) this.trigger("tick");
    if (refresh) this.draw();
  }
  actionDemo() {
    this.trigger("motion");
    this.notify("Movement detected · quiet hours");
  }
  screen() {
    const r = this.r;
    if (!r.power) return [];
    if (this.record)
      return [
        "RECORDING",
        stamp((performance.now() - this.start) / 1000) + " / 1:00",
        "Release to send",
      ];
    if (this.step === 1) return ["SAMPLE", "Broadcasting", "Jaipur"];
    if (this.night && r.phase !== "playing") return [];
    if (!this.clip) return [];
    if (this.edition)
      return [
        "Sunday Radio",
        this.name(this.clip),
        (r.phase === "paused" ? "II " : "") +
          stamp(r.pos) +
          " / " +
          stamp(r.duration),
        "Track " +
          (this.edition.index + 1) +
          " of " +
          this.edition.tracks.length,
      ];
    const sender = this.homes.find((h) => h.id === this.clip.from);
    return [
      this.name(this.clip),
      (sender?.city || "Family") + " Home",
      r.phase === "idle"
        ? r.queue.length + " waiting"
        : r.phase === "ringing"
          ? "INCOMING"
          : (this.translated
              ? this.translated.slice(0, 2).toUpperCase() + " "
              : r.phase === "paused"
                ? "II "
                : "") +
            stamp(r.pos) +
            " / " +
            stamp(r.duration),
      r.phase === "idle" ? "" : r.queue.length - 1 + " remaining",
    ];
  }
}
