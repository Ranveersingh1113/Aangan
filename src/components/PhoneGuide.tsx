import { useLayoutEffect } from "react";
import { ChevronLeft, ChevronRight, List, Radio, X } from "lucide-react";
import type { Studio } from "../lib/studio";

const stops = [
  {
    tab: "Home",
    target: ".place",
    name: "Your paired radio",
    hint: "Tap the illustrated home to switch households. The phone shows that radio’s local time and queue.",
  },
  {
    tab: "Home",
    target: ".inbox",
    name: "Use the phone as a remote",
    hint: "Press Play, change the volume or skip. Audio plays on the radio. Tap the heart to keep a message.",
  },
  {
    tab: "Activity",
    target: ".memory",
    name: "Find a message",
    hint: "Tap Save on a message, or replay it on the radio. Open this list anytime from Announcements.",
  },
  {
    tab: "Vault",
    target: ".showcard",
    name: "Keep family memories",
    hint: "Rename, replay or remove saved messages below. Tap Sunday Family Radio for this week’s show.",
  },
  {
    tab: "Home",
    target: ".broadcast",
    name: "Broadcast from the phone",
    hint: "Allow the mic, then hold again to speak for up to a minute. Release to send to all other homes.",
  },
  {
    tab: "Family",
    target: ".person:not(.self) button",
    name: "Give someone a nickname",
    hint: "Tap a relative’s name. Your nickname appears only on your phone and radio. Owners can invite family here.",
  },
  {
    tab: "Settings",
    target: ".playback-options",
    name: "Choose when to listen",
    hint: "Smart waits for motion. Always plays on arrival. Manual waits for Play. Set quiet hours in your local time.",
  },
  {
    tab: "Settings",
    target: ".languages",
    name: "Hear familiar voices",
    hint: "Choose the language you speak and others you understand. Tick the last box to let Sarvam translate your new recordings.",
  },
  {
    tab: "Settings",
    target: ".settings > button:last-child",
    name: "Power the radio",
    hint: "Turn the radio off and back on. Your waiting messages stay in the queue.",
  },
];

export function phoneStep(s: Studio, index: number) {
  s.modal = "";
  s.guided = true;
  s.phoneStep = index;
  s.view = index < 0 ? "radio" : "app";
  s.tab = stops[index]?.tab || "Home";
  s.draw();
}

export function followPhone(s: Studio, tab: string) {
  if (s.phoneStep < 0) return false;
  const index = stops.findIndex((stop) => stop.tab === tab);
  if (index >= 0) s.phoneStep = index;
  return true;
}

export function PhoneGuide({ s }: { s: Studio }) {
  const index = s.phoneStep;
  const step = stops[index];
  const onPhone = s.view === "app" && step.tab === s.tab;
  const last = index === stops.length - 1;
  const empty =
    step.tab === "Activity" && !s.r.queue.length && !s.r.history.length;
  const alone = step.tab === "Family" && s.homes.length === 1;
  useLayoutEffect(() => {
    if (!onPhone) return;
    const body = document.querySelector<HTMLElement>(".phone .body");
    const el = body?.querySelector<HTMLElement>(step.target);
    if (!body || !el) return;
    el.classList.add("guided-control");
    if (
      step.tab === "Settings" ||
      step.tab === "Activity" ||
      step.tab === "Family"
    ) {
      const offset =
        ((el.getBoundingClientRect().top - body.getBoundingClientRect().top) *
          body.offsetHeight) /
        body.getBoundingClientRect().height;
      body.scrollTop += offset - 22;
    } else if (step.target === ".broadcast") body.scrollTop = body.scrollHeight;
    else body.scrollTop = 0;
    return () => el.classList.remove("guided-control");
  }, [step, onPhone, s.r.id, empty, alone]);
  let hint = step.hint;
  if (!onPhone)
    hint =
      "The radio handles playback. Return to the phone to continue with this control.";
  else if (index === 0 && s.session)
    hint =
      "The home card shows connection and quiet hours. Tap it for this radio’s settings.";
  else if (index === 1 && s.night)
    hint =
      "Quiet hours block remote playback. Use Play on the radio itself or wait for morning.";
  else if (index === 1 && !s.r.queue.length && !s.r.history.length)
    hint = s.session
      ? "When a family member sends a message, use these buttons to play it on the radio."
      : "Open Demo controls and add a sample. Press Play to hear it on the radio.";
  else if (empty)
    hint = s.session
      ? "Incoming messages and playback history will appear here."
      : "Add a sample using Demo controls, then save it to your Vault.";
  else if (alone)
    hint =
      "Invite a relative to join. Once they join, tap their name to give them a private nickname.";
  else if (index === 4 && s.record)
    hint =
      "Release to send your voice to every other home, or tap Cancel recording to discard it.";
  else if (index === 4 && s.lastSent)
    hint =
      "Sent to the other homes. Switch homes to hear your recording, or continue to Family.";
  const advance = () => phoneStep(s, !onPhone ? index : last ? -1 : index + 1);
  return (
    <section
      aria-label="Phone walkthrough"
      className="coach phone-coach"
      data-guide
    >
      <div className="coachbar">
        <button
          aria-description="Choose a phone feature to try."
          aria-label="All phone steps"
          onClick={() => {
            s.modal = "Phone guide";
            s.draw();
          }}
        >
          <List />
          Step {index + 1} of {stops.length}
        </button>

        <button
          aria-description={
            index ? "Return to the previous step." : "You’re at the first step."
          }
          aria-label="Previous phone step"
          disabled={!index}
          onClick={() => phoneStep(s, index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-description={
            last ? "Return to the radio guide." : "Show the next phone control."
          }
          aria-label="Next phone step"
          onClick={() => phoneStep(s, last ? -1 : index + 1)}
        >
          <ChevronRight />
        </button>
        <button
          aria-description="Hide the walkthrough."
          aria-label="Hide guide"
          onClick={() => {
            s.guided = false;
            s.draw();
          }}
        >
          <X />
        </button>
      </div>
      <div className="lesson" aria-live="polite">
        <strong>{step.name}</strong>
        <span>{hint}</span>
      </div>
      <button
        aria-description={
          !onPhone
            ? "Return to the highlighted control."
            : last
              ? "Finish and open the radio guide."
              : "Show the next phone control."
        }
        className="primary ts-button try"
        disabled={!!s.record || s.pending}
        onClick={advance}
      >
        {!onPhone ? "Back to app" : last ? "Finish" : "Next step"}
      </button>
    </section>
  );
}

export function PhoneDirectory({ s }: { s: Studio }) {
  return (
    <div className="directory">
      <p>Pick a screen and try the highlighted control.</p>
      {stops.map((step, i) => (
        <button
          aria-description={"Jump to “" + step.name + "”."}
          key={step.name}
          className="row"
          onClick={() => phoneStep(s, i)}
        >
          <span>0{i + 1}</span>
          {step.name}
          <ChevronRight />
        </button>
      ))}
      <button
        aria-description="Return to the radio walkthrough."
        className="row"
        onClick={() => phoneStep(s, -1)}
      >
        <Radio />
        Back to radio guide
      </button>
    </div>
  );
}

export function Prototype() {
  return (
    <div className="prototype">
      <img
        width="340"
        height="192"
        src="/radio/still.png"
        alt="Concept for the physical Aangan radio with a wooden case, woven grille, top buttons and brass volume dial"
      />
      <h4>What you’re trying</h4>
      <p>
        This browser simulation pairs a 3D radio with a companion app. You can
        record, listen and invite family. The demo simulates motion, time and
        Wi-Fi changes.
      </p>
      <h4>What we plan to build</h4>
      <p>
        A Wi-Fi radio for each home, inspired by vintage Indian wooden radios.
        Above the woven grille sit tactile keys, a red talk button and a volume
        dial. A small, non-touch screen shows the sender and queue, then sleeps.
      </p>
      <p>
        Walk past in Smart mode and you’d hear two chimes, then a family voice.
        Overnight messages would wait until morning. The phone would handle
        setup and remote controls.
      </p>
    </div>
  );
}
