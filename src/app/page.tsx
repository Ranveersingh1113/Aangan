"use client";
import React, { useReducer, useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import QRCode from "qrcode";
import {
  Sun,
  Moon,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Rewind,
  Mic,
  Volume2,
  Home as House,
  Users,
  Settings,
  Heart,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  UserPlus,
  Footprints,
  Wifi,
  WifiOff,
  Radio,
  Plus,
  Check,
  Copy,
  X,
  CirclePlay,
  SlidersHorizontal,
  Move3d,
  MapPin,
  Inbox,
  Send,
  Bookmark,
  Clock3,
  AudioLines,
  Share2,
} from "lucide-react";
import { Guide, Directory, OnAir, followTab } from "../components/Guide";
import { Info, Smartphone } from "lucide-react";
import { PhoneDirectory, Prototype, phoneStep } from "../components/PhoneGuide";
import { languages } from "../lib/languages";
import { radioHint } from "../lib/controlHints";
import { ButtonHelp } from "../components/ButtonHelp";
import { Studio, guide } from "../lib/studio";
import { minute, clock, label, stamp } from "../lib/core";
import { enable } from "../lib/audio";
const Cabinet = dynamic(() => import("../components/Cabinet"), {
  ssr: false,
  loading: () => <div className="loading">Tuning in…</div>,
});
const tabHints: Record<string, string> = {
  Home: "Show your radio and playback controls.",
  Family: "See members and edit private nicknames.",
  Vault: "Open saved messages and Sunday Radio.",
  Settings: "Change playback, languages and quiet hours.",
};
const inviteHint = (s: Studio) =>
  s.session
    ? "Create a new single-use invite link."
    : "Start a family and invite someone.";
const modes = ["Smart", "Always", "Manual"];
function talk(s: Studio) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      s.action("talkStart");
    },
    onPointerUp: () => s.action("talkEnd"),
    onPointerCancel: () => s.action("cancel"),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === " " && !e.repeat) s.action("talkStart");
    },
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === " ") s.action("talkEnd");
    },
  };
}
const choose = (s: Studio, tab: string) => {
  s.tab = tab;
  followTab(s, tab);
  s.draw();
};
type Preferences = { language: string; understood: string[]; consent: boolean };
function LanguagePicker({
  value,
  change,
}: {
  value: Preferences;
  change: (v: Preferences) => void;
}) {
  return (
    <div className="languages">
      <label>
        Preferred language
        <select
          aria-label="Preferred language"
          value={value.language}
          onChange={(e) =>
            change({
              ...value,
              language: e.target.value,
              understood: value.understood.filter((x) => x !== e.target.value),
            })
          }
        >
          {Object.entries(languages).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <small>Speak in this language. Translations will play in it too.</small>
      <fieldset>
        <legend>I also understand</legend>
        {Object.entries(languages)
          .filter(([id]) => id !== value.language)
          .map(([id, name]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={value.understood.includes(id)}
                onChange={(e) =>
                  change({
                    ...value,
                    understood: e.target.checked
                      ? [...value.understood, id]
                      : value.understood.filter((x) => x !== id),
                  })
                }
              />
              {name}
            </label>
          ))}
      </fieldset>
      <small>Hear the original voice in any language you understand.</small>
      <label>
        <input
          type="checkbox"
          checked={value.consent}
          onChange={(e) => change({ ...value, consent: e.target.checked })}
        />
        Allow Sarvam to translate my new recordings for family members who need
        it.
      </label>
      <small>If unavailable, the radio plays the original.</small>
    </div>
  );
}
function Phone({ s }: { s: Studio }) {
  const r = s.r,
    m = s.clip,
    t = minute(r),
    full = r.name.split(" ")[0],
    active = r.phase === "playing" || r.phase === "ringing";
  const select = (key: string) => choose(s, key);
  const tabs = [
    ["Home", House],
    ["Family", Users],
    ["Vault", Heart],
    ["Settings", Settings],
  ] as const;
  const update = (o: object) => {
    Object.assign(r, o);
    s.persist();
    s.draw();
  };
  return (
    <div className="phone">
      <div className="body" key={s.tab}>
        {s.tab === "Home" ? (
          <>
            <div className="greet">
              <div>
                <span>
                  Good{" "}
                  {t < 720 ? "morning" : t < 1020 ? "afternoon" : "evening"},
                </span>
                <h2>{full}</h2>
              </div>
              <button
                aria-description="See everyone in your family."
                aria-label="View family"
                className="profile"
                onClick={() => select("Family")}
              >
                {r.name
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </button>
            </div>
            <button
              aria-description={
                s.session
                  ? "Open this radio’s settings."
                  : "Switch to another home’s radio."
              }
              className={"place " + (s.night ? "dark" : "")}
              onClick={() =>
                s.session ? select("Settings") : (s.modal = "Switch home")
              }
            >
              <span className="tiny">
                {!r.online
                  ? "Offline"
                  : !r.power
                    ? "Powered off"
                    : s.night
                      ? "Quiet hours"
                      : "Radio online"}
              </span>
              <strong>{r.city} Home</strong>
              <div className="scene">
                <Scene />
              </div>
            </button>
            <div className="inbox">
              <button
                aria-description="See waiting and past messages."
                onClick={() => select("Activity")}
              >
                <b>Announcements</b>
                <span className="badge">{r.queue.length}</span>
                <ChevronRight size={17} />
              </button>
              {m ? (
                <div className="message">
                  <span className="heart">
                    <AudioLines size={22} />
                  </span>
                  <span>
                    <b>{s.name(m)}</b>
                    <small>
                      {active
                        ? "Playing on radio"
                        : r.phase === "paused"
                          ? "Paused"
                          : r.queue.length + " waiting to play"}
                    </small>
                  </span>
                  {s.edition ? (
                    <button
                      aria-description="End Sunday Family Radio."
                      aria-label="Stop show"
                      onClick={() => s.stopShow()}
                    >
                      <X />
                    </button>
                  ) : (
                    <button
                      aria-description={
                        r.vault.some((c) => c.id === m.id)
                          ? "Already saved in your Vault."
                          : "Keep this message in your Vault."
                      }
                      aria-label="Save memory"
                      onClick={() => s.save()}
                    >
                      <Heart
                        size={19}
                        fill={
                          r.vault.some((c) => c.id === m.id)
                            ? "currentColor"
                            : "none"
                        }
                      />
                    </button>
                  )}
                </div>
              ) : (
                <p>All caught up</p>
              )}
              <div className="remote">
                {(
                  [
                    ["previous", SkipBack],
                    ["rewind", Rewind],
                    [active ? "pause" : "play", active ? Pause : Play],
                    ["next", SkipForward],
                  ] as const
                ).map(([id, Icon]) => (
                  <button
                    aria-description={radioHint(id, r.power, false)}
                    key={id}
                    aria-label={
                      id === "play"
                        ? s.muted
                          ? "Open radio to listen"
                          : "Play on radio"
                        : id
                    }

                    onClick={() => s.action(id, 0, false)}
                  >
                    <Icon
                      size={id === "rewind" ? 17 : 19}
                      fill="currentColor"
                    />
                  </button>
                ))}
              </div>
              <label className="slider">
                <Volume2 size={16} />
                <input
                  aria-label="Volume"
                  aria-description="Adjust the radio volume."
                  type="range"
                  min="0"
                  max="1"
                  step=".01"
                  value={r.volume}
                  style={{
                    background:
                      "linear-gradient(to right,var(--rust) " +
                      r.volume * 100 +
                      "%,var(--track) 0)",
                  }}
                  onChange={(e) => s.action("volume", +e.target.value)}
                />
              </label>
            </div>
            <button
              aria-description={radioHint("talk")}
              className={
                "broadcast" +
                (s.guided &&
                s.phoneStep < 0 &&
                (s.session ? s.lesson === 0 : s.lesson === 5)
                  ? " spotlight"
                  : "")
              }
              {...talk(s)}
            >
              <Mic size={19} />
              {s.record
                ? "Release to send, " +
                  stamp((performance.now() - s.start) / 1000)
                : "Hold to broadcast"}
            </button>
          </>
        ) : (
          <>
            <h3>{s.tab}</h3>
            {s.tab === "Family" && (
              <>
                <p>{s.family}, tap to rename privately</p>
                {s.homes.map((h) => (
                  <div
                    className={h === r ? "person self" : "person"}
                    key={h.id}
                  >
                    <button
                      disabled={h === r}
                      aria-description={
                        h === r
                          ? "This is your family profile."
                          : "Give this person a private nickname."
                      }
                      onClick={() => {
                        if (r !== h) {
                          const name = prompt(
                            "Private nickname",
                            r.aliases[h.id] || h.name,
                          );
                          if (name !== null) {
                            r.aliases[h.id] = name.trim().slice(0, 32);
                            s.persist();
                          }
                        }
                      }}
                    >
                      <b>
                        {label(r, h)} {h === r ? "(you)" : ""}
                      </b>
                      <small>
                        {h.city},{" "}
                        {s.session && Date.now() - s.seen[h.id] > 6000
                          ? "Away"
                          : "Online"}
                      </small>
                    </button>
                    {s.session?.owner && h !== r && (
                      <button
                        aria-label="Remove member"
                        aria-description="Remove this person and their recordings."
                        onClick={() => {
                          if (
                            confirm(
                              "Remove member and delete their recordings for everyone?",
                            )
                          )
                            s.api("remove", { id: h.id }).then(() => s.sync());
                        }}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                ))}
                {(!s.session || s.session.owner) && (
                  <button
                    aria-description={inviteHint(s)}
                    className="primary"
                    onClick={() => invite(s)}
                  >
                    Invite family
                  </button>
                )}
              </>
            )}
            {["Activity", "Vault"].includes(s.tab) && (
              <>
                <p>
                  {s.tab === "Vault"
                    ? "Saved for radio playback"
                    : "Pending and recent announcements"}
                </p>
                {s.tab === "Vault" && (
                  <button
                    aria-description={
                      s.edition
                        ? "End the show."
                        : "Play the week’s voices on your radio."
                    }
                    className="showcard"
                    onClick={() => (s.edition ? s.stopShow() : s.startShow())}
                  >
                    <Radio />
                    <span>
                      Sunday Family Radio
                      <small>
                        {s.edition
                          ? "Stop show"
                          : s.session
                            ? "Play this week on the radio"
                            : "Play this week, demo voices"}
                      </small>
                    </span>
                    <CirclePlay />
                  </button>
                )}
                {(s.tab === "Vault"
                  ? r.vault
                  : [
                      ...r.queue,
                      ...r.history
                        .filter((c) => !r.queue.some((q) => q.id === c.id))
                        .reverse(),
                    ]
                ).map((c) => (
                  <div key={c.id} className="memory">
                    <strong>{c.title || s.name(c)}</strong>
                    <small>
                      {c.title ? s.name(c) + ", " : ""}
                      {new Date(c.at).toLocaleDateString()},{" "}
                      {r.queue.includes(c) ? "Waiting" : "Saved locally"}
                    </small>
                    <button
                      aria-description="Replay this message on the radio."
                      onClick={() => s.replay(c)}
                    >
                      <Play size={14} /> Play on radio
                    </button>
                    {s.tab === "Vault" ? (
                      <div>
                        <button
                          aria-description="Change this memory’s title."
                          onClick={() => {
                            c.title =
                              prompt("Memory title", c.title) || c.title;
                            s.persist();
                          }}
                        >
                          Rename
                        </button>{" "}
                        <button
                          aria-description="Remove this memory from your Vault."
                          onClick={() =>
                            update({
                              vault: r.vault.filter((x) => x.id !== c.id),
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <button
                        aria-description={
                          r.vault.some((x) => x.id === c.id)
                            ? "Already saved in your Vault."
                            : "Keep this message in your Vault."
                        }
                        onClick={() => {
                          if (!r.vault.some((x) => x.id === c.id))
                            update({
                              vault: [
                                { ...c, title: "Family memory" },
                                ...r.vault,
                              ],
                            });
                          s.notify("Saved");
                        }}
                      >
                        Save
                      </button>
                    )}
                  </div>
                ))}
                {s.tab === "Vault" && !r.vault.length && (
                  <p>Tap the heart beside a message to save it here.</p>
                )}
              </>
            )}
            {s.tab === "Settings" && (
              <div className="settings">
                <h4>{r.city} Home</h4>
                <div className="playback-options">
                  <label>
                    Playback
                    <select
                      value={r.mode}
                      onChange={(e) => update({ mode: e.target.value })}
                    >
                      {modes.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {(["start", "end"] as const).map((k) => (
                    <label key={k}>
                      Quiet hours {k}
                      <input
                        type="time"
                        value={clock(r[k])}
                        onChange={(e) => {
                          const [h, m] = e.target.value.split(":").map(Number);
                          if (
                            h * 60 + m !== r[k === "start" ? "end" : "start"] &&
                            Number.isFinite(m)
                          )
                            update({ [k]: h * 60 + m });
                        }}
                      />
                    </label>
                  ))}
                  <label>
                    Time zone
                    <Zones
                      zone={r.zone}
                      change={(zone) => update({ zone, minute: null })}
                    />
                  </label>
                </div>
                <LanguagePicker
                  value={{
                    language: r.language,
                    understood: r.understood,
                    consent: r.consent,
                  }}
                  change={(v) => {
                    update(v);
                    if (r.phase === "paused") r.pos = 0;
                  }}
                />
                {s.session && (
                  <>
                    <button
                      aria-description={
                        s.session.owner
                          ? "Close the room for everyone."
                          : "Leave and delete your recordings."
                      }
                      className="primary"
                      onClick={() => {
                        if (
                          confirm(
                            "Leave and delete your recordings? Owners close the whole room.",
                          )
                        )
                          s.api("leave").then(() => s.leave());
                      }}
                    >
                      Leave family
                    </button>
                  </>
                )}
                <button
                  aria-description={radioHint("power", r.power)}
                  onClick={() => s.action("power")}
                >
                  Turn {r.power ? "off" : "on"} radio
                </button>
              </div>
            )}
          </>
        )}
      </div>
      <nav>
        {tabs.map(([title, Icon]) => (
          <button
            aria-description={tabHints[title]}
            className={s.tab === title ? "selected" : ""}
            key={title}
            onClick={() => select(title)}
          >
            <Icon size={20} />
            {title}
          </button>
        ))}
      </nav>
    </div>
  );
}
function Scene() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 100" preserveAspectRatio="none">
      <circle cx="234" cy="34" r="23" fill="var(--sun)" />
      <path
        fill="var(--hill)"
        opacity=".65"
        d="M0 73Q54 40 117 65T250 44L300 48V100H0"
      />
      <path fill="var(--wall)" d="M0 85Q70 58 137 78T300 50V100H0" />
      <g fill="var(--tower)">
        {[154, 182, 210, 249, 275, 294].map((x, i) => (
          <g
            key={x}
            transform={
              "translate(" + x + " " + [72, 65, 60, 54, 64, 58][i] + ")"
            }
          >
            <path d="M-13 50V4H-16V1H-12Q-11 -8 0 -13Q11 -8 12 1H16V4H13V50Z" />
            <path stroke="var(--tower)" strokeWidth="2" d="M0 0V-18" />
            {[-7, 0, 7].map((x) => (
              <path
                key={x}
                transform={"translate(" + x + " 8)"}
                fill="var(--window)"
                d="M-2 10V2Q0 -3 2 2V10Z"
              />
            ))}
          </g>
        ))}
      </g>
      <path
        fill="var(--ground)"
        d="M0 95L45 88H87V82H120V86H143V77H181V81H220V72H258V78H300V100H0"
      />
      <path
        stroke="var(--bird)"
        fill="none"
        strokeWidth="1.4"
        d="M206 16q5 -2 8 2q1 -5 7 -6M262 21q3 -2 6 1q1 -4 6 -5"
      />
    </svg>
  );
}
function Zones({
  zone,
  change,
}: {
  zone: string;
  change: (z: string) => void;
}) {
  return (
    <select name="zone" value={zone} onChange={(e) => change(e.target.value)}>
      {Array.from(
        new Set([
          zone,
          "Asia/Kolkata",
          "UTC",
          ...Intl.supportedValuesOf("timeZone"),
        ]),
      ).map((z) => (
        <option key={z}>{z}</option>
      ))}
    </select>
  );
}
function invite(s: Studio) {
  s.invite().catch((e) => s.notify(e.message));
}
function Modal({ s }: { s: Studio }) {
  const [prefs, setPrefs] = useState<Preferences>({
    language: "hi-IN",
    understood: [],
    consent: false,
  });
  const [qr, setQR] = useState(""),
    [zone, z] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  useEffect(() => {
    if (s.url) QRCode.toDataURL(s.url, { margin: 2, width: 180 }).then(setQR);
  }, [s.url]);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".modal");
    dialog
      ?.querySelector<HTMLElement>(".close")
      ?.focus({ preventScroll: true });
    function contain(event: KeyboardEvent) {
      if (event.key !== "Tab" || !dialog) return;
      const fields = dialog.querySelectorAll<HTMLElement>(
        "button:enabled,input:enabled,select:enabled",
      );
      const first = fields[0],
        last = fields[fields.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", contain);
    return () => {
      document.removeEventListener("keydown", contain);
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  function close() {
    s.error = "";
    s.modal = "";
    if (s.code) {
      s.code = "";
      s.family = "Sharma Family";
      history.replaceState({}, "", location.pathname);
    }
    s.draw();
  }
  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-label={s.modal} className="modal">
        <ButtonHelp power={s.r.power} />
        <button
          aria-description="Close this window."
          aria-label="Close"
          className="close"
          onClick={close}
        >
          <X />
        </button>
        <h3>{s.modal}</h3>
        {s.modal === "About this simulation" ? (
          <Prototype />
        ) : s.modal === "Phone guide" ? (
          <PhoneDirectory s={s} />
        ) : s.modal === "Feature guide" ? (
          <Directory s={s} />
        ) : s.modal === "Switch home" ? (
          s.homes.map((h, i) => (
            <button
              aria-description={"Use the radio in " + h.city + "."}
              className="row"
              key={h.id}
              onClick={() => s.switch(i)}
            >
              <House />
              {h.city}, {h.name.split(" ")[0]}
              <b>{clock(minute(h))}</b>
              {s.index === i && <Check />}
            </button>
          ))
        ) : s.modal === "Invite family" ? (
          <>
            <p>
              One person can join in the next hour. A new invitation replaces
              this link.
            </p>
            {qr && <img alt="Invite QR" src={qr} />}
            <input readOnly value={s.url} onFocus={(e) => e.target.select()} />
            <button
              aria-description="Copy the invite link to your clipboard."
              className="primary"
              onClick={() =>
                navigator.clipboard
                  .writeText(s.url)
                  .then(() => s.notify("Invite copied"))
              }
            >
              <Copy />
              Copy link
            </button>
            {typeof navigator.share === "function" && (
              <button
                aria-description="Send this invitation through another app."
                onClick={() => navigator.share({ url: s.url }).catch(() => {})}
              >
                <Share2 />
                Share
              </button>
            )}
            <button
              aria-description="Make this invite link unusable."
              onClick={() => s.api("revoke").then(close)}
            >
              Revoke
            </button>
          </>
        ) : s.modal === "Demo controls" ? (
          <>
            <p>Try a change at {s.r.city} Home.</p>
            <button
              aria-description="Simulate someone walking past the radio."
              className="row"
              onClick={() => {
                s.action("motion");
                close();
              }}
            >
              <Footprints />
              Walk past the radio
            </button>
            <button
              aria-description={
                s.night ? "Jump to morning." : "Try the radio at night."
              }
              className="row"
              onClick={() => {
                s.r.minute = s.night ? 510 : 1390;
                close();
              }}
            >
              {s.night ? <Sun /> : <Moon />}Switch to{" "}
              {s.night ? "morning" : "nighttime"}
            </button>
            <button
              aria-description="Add a sample announcement."
              className="row"
              onClick={() => {
                s.action("sample");
                close();
              }}
            >
              <Plus />
              Receive a sample
            </button>
            <button
              aria-description={
                s.r.online
                  ? "Simulate a Wi-Fi outage."
                  : "Reconnect this radio."
              }
              className="row"
              onClick={() => {
                s.r.online = !s.r.online;
                close();
              }}
            >
              <WifiOff />
              Turn Wi-Fi {s.r.online ? "off" : "on"}
            </button>
            <button
              aria-description="Clear demo changes and start again."
              className="row"
              onClick={() => {
                s.reset();
                close();
              }}
            >
              <RotateCcw />
              Reset sandbox
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (s.busy) return;
              s.busy = true;
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              try {
                await s.join({ ...fields, ...prefs });
              } catch (e: any) {
                s.error = e.message;
              } finally {
                s.busy = false;
                s.draw();
              }
            }}
          >
            <p>
              {s.code
                ? "Join " + s.family + " with a personal radio."
                : "Start a live session and share an invitation. This replaces your solo demo."}{" "}
              Guest families and saved audio expire in 24 hours. Use a sample
              name and avoid sensitive recordings.
            </p>
            {!s.code && (
              <label>
                Family name
                <input name="title" required placeholder="Sharma Family" />
              </label>
            )}
            <label>
              Full name
              <input name="name" required placeholder="Rahul Sharma" />
            </label>
            <label>
              Your home
              <input name="city" required placeholder="Bengaluru" />
            </label>
            <label>
              Local time zone
              <Zones zone={zone} change={z} />
            </label>
            <LanguagePicker value={prefs} change={setPrefs} />
            <button
              aria-description={
                s.code
                  ? "Join with your own radio."
                  : "Replace the solo demo with a live family."
              }
              className="primary"
              disabled={s.busy}
            >
              {s.code ? "Join family" : "Create & invite"}
            </button>
          </form>
        )}
        {s.error && <p role="alert">{s.error}</p>}
      </div>
    </div>
  );
}
function Tour({ s }: { s: Studio }) {
  return (
    <div className="tour" data-guide>
      <div className="progress" style={{ width: (s.tour / 90) * 100 + "%" }} />
      <div>
        <small>Sarvam tour {stamp(s.tour)} / 1:30</small>
        <strong>{guide[s.step]}</strong>
      </div>
      {s.step >= 8 && (
        <button
          aria-description={inviteHint(s)}
          className="primary"
          onClick={() => {
            s.takeover();
            invite(s);
          }}
        >
          Invite
        </button>
      )}
      <button
        aria-description="Return to the previous scene."
        title="Back"
        onClick={() => s.seek(Math.max(0, s.step - 1))}
      >
        <ChevronLeft />
      </button>
      <button
        aria-description={
          s.step === 9
            ? "Watch the tour again."
            : s.paused
              ? "Continue the tour."
              : "Pause the tour."
        }
        title={s.step === 9 ? "Replay" : s.paused ? "Resume" : "Pause tour"}
        onClick={() => (s.step === 9 ? s.seek(0) : s.hold())}
      >
        {s.step === 9 ? <RotateCcw /> : s.paused ? <Play /> : <Pause />}
      </button>
      <button
        aria-description="Skip to the next scene."
        title="Next"
        onClick={() => s.seek(Math.min(9, s.step + 1))}
      >
        <ChevronRight />
      </button>
      <button
        aria-description="End the tour and explore on your own."
        title="Explore solo"
        onClick={() => s.takeover()}
      >
        <X />
      </button>
    </div>
  );
}
export default function Page() {
  const [, redraw] = useReducer((x) => x + 1, 0);
  const [s] = useState(() => new Studio(redraw)),
    [mounted, mount] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mount(true);
    s.init();
    const resize = () => {
      s.muted = innerWidth < 800 && s.view === "app";
      if (s.muted && ["playing", "ringing"].includes(s.r.phase)) s.pause();
    };
    resize();
    window.addEventListener("resize", resize);
    const tick = setInterval(() => s.tick(), 150);
    const sync = setInterval(() => s.sync(), 1400);
    const blur = () => {
      s.end(true);
      if (document.hidden && s.tour >= 0 && !s.paused) s.hold();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        s.modal = "";
        s.takeover();
        s.end(true);
        s.draw();
      }
    };
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", resize);
      clearInterval(tick);
      clearInterval(sync);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", blur);
      s.halt();
    };
  }, [s]);
  useEffect(() => {
    s.muted = innerWidth < 800 && s.view === "app";
    if (s.muted && ["playing", "ringing"].includes(s.r.phase)) {
      s.pause();
      s.draw();
    }
  }, [s, s.view]);
  if (!mounted)
    return (
      <div className="boot">
        <h1>Aangan Family Radio</h1>
        <p>Listen to a voice from home.</p>
        <noscript>Enable JavaScript to try the interactive radio.</noscript>
      </div>
    );
  const r = s.r,
    t = minute(r);
  const show = (name: string) => {
    s.modal = name;
    s.draw();
  };
  const time = () => {
    r.minute = s.night ? 510 : 1390;
    s.draw();
  };
  return (
    <main
      ref={wrap}
      className={s.view + " " + (s.night ? "night" : "day")}
      onPointerDownCapture={(e) => {
        enable();
        s.ready = true;
        if (!(e.target as HTMLElement).closest("[data-guide]")) s.takeover();
      }}
      onClick={() => s.draw()}
    >
      <header>
        <div className="brand">
          <span>
            <AudioLines size={28} />
          </span>
          Aangan
        </div>
        <button
          aria-description="See what’s simulated and what’s planned."
          className="simulation"
          aria-label="About this simulation"
          onClick={() => show("About this simulation")}
        >
          <span>Family Radio</span>
          <small>
            Simulation <Info size={14} />
          </small>
        </button>
        {!s.modal && <ButtonHelp power={r.power} />}
        <button
          aria-description="See family members and edit nicknames."
          className="family"
          onClick={() => {
            choose(s, "Family");
            s.view = "app";
          }}
        >
          <Users />
          {s.family}
        </button>
        {(!s.session || s.session.owner) && (
          <button
            aria-description={inviteHint(s)}
            className="invite"
            onClick={() => invite(s)}
          >
            <UserPlus />
            Invite
          </button>
        )}
        {!s.session && (
          <button
            aria-description="Restart the demo with a 90-second tour."
            className="primary"
            aria-label="Take the tour"
            onClick={() => s.seek(0)}
          >
            <CirclePlay />
            <b>Take the tour</b> <span>90s</span>
          </button>
        )}
      </header>
      <div className="tabs">
        <button
          aria-description="Open the companion phone app."
          onClick={() => {
            if (s.guided && s.tour < 0 && s.phoneStep < 0) phoneStep(s, 0);
            else s.view = "app";
          }}
        >
          App
        </button>
        <button
          aria-description="Switch to the interactive radio."
          onClick={() => {
            s.view = "radio";
            s.phoneStep = -1;
          }}
        >
          Radio
        </button>
      </div>
      <section className={s.tour < 0 ? "stage teaching" : "stage"}>
        <aside>
          <div className="app-heading">
            <Smartphone />
            Phone app
            {s.tour < 0 && (
              <button
                aria-description={
                  s.guided && s.phoneStep >= 0
                    ? "Return to the radio guide."
                    : "Learn the phone controls step by step."
                }
                className="toggle-guide"
                onClick={() =>
                  phoneStep(s, s.guided && s.phoneStep >= 0 ? -1 : 0)
                }
              >
                {s.guided && s.phoneStep >= 0 ? "Radio guide" : "Phone guide"}
              </button>
            )}
          </div>
          <Phone s={s} />
        </aside>
        <article>
          <div className="location">
            <button
              aria-description={
                s.session
                  ? "This is your paired radio."
                  : "Switch to another home’s radio."
              }
              disabled={!!s.session}
              onClick={() => show("Switch home")}
            >
              <MapPin />
              {r.city} Home {!s.session && <ChevronDown />}
            </button>
            <span>
              {s.night ? <Moon /> : <Sun />}
              {clock(t)}
              {r.minute === null && " local"}
            </span>
          </div>
          <div className="model">
            <Cabinet
              screen={s.screen()}
              volume={r.volume}
              pressed={s.pressed}
              onAction={s.action}
            />
          </div>
          {s.edition ? (
            <OnAir s={s} />
          ) : (
            <div className="hint">
              <span>
                Drag to rotate
                <span className="zoom-help">, scroll to zoom</span>
              </span>
              <button
                aria-description="Reset the radio’s angle and zoom."
                aria-label="Reset view"
                title="Reset view"
                onClick={() => window.dispatchEvent(new Event("resetRadio"))}
              >
                <RotateCcw />
              </button>
            </div>
          )}
          <div className="accessible" aria-label="Radio keys">
            {[
              "power",
              "previous",
              "rewind",
              "play",
              "pause",
              "next",
              "save",
            ].map((x) => (
              <button
                aria-description={radioHint(x, r.power)}
                key={x}
                onClick={() => s.action(x)}
              >
                {x}
              </button>
            ))}
            <button aria-description={radioHint("talk")} {...talk(s)}>
              Hold to talk
            </button>
          </div>
        </article>
        {s.tour < 0 && <Guide s={s} />}
      </section>
      <footer>
        {s.tour >= 0 ? (
          <Tour s={s} />
        ) : (
          <div className="dock">
            <button
              aria-description="Simulate walking past this radio."
              aria-label="Simulate motion"

              onClick={() => s.action("motion")}
            >
              <Footprints />
              <span>Simulate motion</span>
            </button>
            {!s.session && (
              <>
                <button
                  aria-description={
                    s.night ? "Jump to morning." : "Test overnight silence."
                  }

                  aria-label={s.night ? "Morning" : "Nighttime"}
                  onClick={time}
                >
                  {s.night ? <Sun /> : <Moon />}
                  <span>{s.night ? "Morning" : "Nighttime"}</span>
                </button>
                <button
                  aria-description="Add a sample announcement."
                  aria-label="Sample message"

                  onClick={() => s.action("sample")}
                >
                  <Plus />
                  <span>Sample message</span>
                </button>
                <button
                  aria-description="Change time, Wi-Fi or reset the demo."

                  aria-label="Demo controls"
                  onClick={() => show("Demo controls")}
                >
                  <SlidersHorizontal />
                  <span className="tools-label">Controls</span>
                </button>
              </>
            )}
            {s.session && (
              <button
                aria-description="Change playback, language and quiet hours."
                onClick={() => {
                  s.view = "app";
                  choose(s, "Settings");
                }}
              >
                <Settings aria-label="Settings" />
                <span>Settings</span>
              </button>
            )}
          </div>
        )}
      </footer>
      {s.modal && <Modal s={s} key={s.modal} />}
      {s.toast && (
        <div role="status" className="toast">
          {s.toast}
        </div>
      )}
      {s.record && (
        <button
          aria-description="Discard this recording without sending."
          className="cancel"
          onClick={() => s.end(true)}
        >
          Cancel recording
        </button>
      )}
    </main>
  );
}
