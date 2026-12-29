import { PhoneGuide, phoneStep, followPhone } from "./PhoneGuide";
import { Footprints, Smartphone } from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  List,
  X,
  Radio,
  Check,
  BookOpen,
} from "lucide-react";
import { Studio } from "../lib/studio";
import { deliver, sample } from "../lib/core";
import { enable } from "../lib/audio";

const actionHints: Record<string, string> = {
  "Show mic": "Find the phone’s broadcast button.",
  "Walk past": "Simulate someone passing the radio.",
  "Try London": "See how quiet hours work in London.",
  "Hear translation": "Hear the message in English at 8:30 am.",
  "Save & open": "Save a message and open the Vault.",
  Continue: "Leave Sunday Radio and move on.",
  "Play show": "Hear the week’s family recordings.",
  "Hear my voice": "Play your recording at another home.",
  "Send a sample": "Send a demo message without the mic.",
  "Invite someone": "Set up a private invitation.",
  "Show radio": "Return to the radio’s front view.",
  "View history": "See waiting and past messages.",
  "See family": "Open your family list.",
  "Set playback": "Choose how and when messages play.",
  "Set languages": "Choose languages and translation consent.",
  "Choose home": "Switch to another family radio.",
  "Open controls": "Try time, Wi-Fi and sample messages.",
};
type Lesson = {
  name: string;
  hint: string;
  button: string;
  run: () => void;
  stay?: boolean;
};

function lessons(s: Studio): Lesson[] {
  function open(tab: string) {
    s.view = "app";
    s.tab = tab;
  }
  function listen() {
    s.view = "radio";
    s.muted = false;
    s.ready = true;
    enable();
  }
  // Only the three fictional homes participate in the scripted scenes.
  function visit(index: number, night = false) {
    s.switch(index);
    listen();
    const r = s.r;
    r.online = r.power = true;
    r.minute = night ? 270 : index === 1 ? 600 : 510;
    r.start = 1320;
    r.end = 480;
    r.mode = "Smart";
    r.language = index === 1 ? "hi-IN" : "en-IN";
    r.understood = [];
    const match = [...r.queue, ...r.history].find((c) => c.src === "/0.mp3");
    const clip = match || sample();
    r.queue = [clip, ...r.queue.filter((c) => c.id !== clip.id)];
    r.pos = r.duration = 0;
    r.phase = "idle";
    s.action("motion");
  }
  const listening = s.r.phase === "ringing" || s.r.phase === "playing";
  const guide: Lesson[] = s.session
    ? [
        {
          name: "Your family is live",
          hint: "Allow the mic, then hold to record. Release to send to every other home.",
          button: "Show mic",
          run: () => open("Home"),
        },
        {
          name: "Listen on the radio",
          hint: "Walk past in Smart mode. Quiet hours follow your home’s clock.",
          button: "Walk past",
          run: () => s.action("motion"),
        },
      ]
    : [
        {
          name: "A voice from home",
          hint: "Maa sent a message from Jaipur. Tap “Walk past” to hear it.",
          button: "Walk past",
          run: () => visit(1),
        },
        {
          name: "London is asleep",
          hint: "Rahul hears Maa in Hindi. What happens at Priya’s home in London at 4:30 am?",
          button: "Try London",
          run: () => visit(2, true),
        },
        {
          name: "Same message, in English",
          hint: "Priya’s radio stayed quiet overnight. Jump to 8:30 am to hear Sarvam’s English translation.",
          button: "Hear translation",
          run: () => visit(2),
        },
      ];
  guide.push(
    {
      name: "Memory Vault",
      hint:
        !s.session && !s.edition && s.translated && listening
          ? "Priya hears English on her radio. Save the message, then rename or replay it from the Vault."
          : "Save the current or last message. Rename it, replay it on the radio or remove it anytime.",
      button: "Save & open",
      run: () => {
        s.stopShow();
        if (!s.session && !s.clip && !s.r.history.length)
          s.r.queue.push(sample(0, s.index === 0 ? "b" : "a"));
        if (s.clip || s.r.history.length) s.save();
        open("Vault");
      },
    },
    {
      name: "Sunday Family Radio",
      hint: s.showFinished
        ? "That’s this week’s show. Replay it anytime from the Vault, or continue to the next step."
        : s.edition
          ? "You’re on air. Use the radio’s top keys to skip or pause. Continue when you’re ready."
          : s.session
            ? "Hear this week’s played and saved voices together, introduced by a Sarvam host."
            : "Try this week’s show with a Sarvam host and sample family voices. Skip tracks with Next.",
      button: s.edition || s.showFinished ? "Continue" : "Play show",
      run: () => {
        if (s.edition || s.showFinished) {
          s.showFinished = false;
          s.stopShow();
          return go(s, s.lesson + 1);
        }
        if (!s.session) {
          s.r.power = true;
          if (s.night) s.r.minute = s.r.end;
        }
        s.startShow();
      },
      stay: true,
    },
  );
  if (!s.session) {
    const sent = s.homes.findIndex((h) =>
      h.queue.some((m) => m.id === s.lastSent),
    );
    guide.push({
      name: "Send your own voice",
      hint:
        sent >= 0
          ? "Delivered. Switch to another home to hear your recording."
          : "Hold the red mic, allow access, then hold again. Release to send, or try a sample.",
      button: sent >= 0 ? "Hear my voice" : "Send a sample",
      run: () => {
        s.stopShow();
        const to = sent >= 0 ? sent : s.index === 0 ? 1 : 0;
        if (sent < 0) {
          const clip = sample(2, s.r.id);
          s.lastSent = clip.id;
          deliver(s.homes, clip);
        }
        s.switch(to);
        listen();
        s.r.power = true;
        if (s.night) s.r.minute = s.r.end;
        s.replay(s.r.queue.find((c) => c.id === s.lastSent)!);
        s.lastSent = "";
      },
    });
  }
  if (!s.session || s.session.owner)
    guide.push({
      name: "Try two real radios",
      hint: s.session
        ? "Copy a single-use invite or share its QR code. Each new link replaces the last one."
        : "Create a family. Share your link or QR code so someone can join on a second device.",
      button: "Invite someone",
      run: () => s.invite().catch((e) => s.notify(e.message)),
      stay: true,
    });
  guide.push(
    {
      name: "Radio controls",
      hint: "Drag to rotate. Press the top keys to play, pause, rewind or skip. Hold Play to save. Drag the dial for volume.",
      button: "Show radio",
      run: () => {
        listen();
        s.tab = "Home";
        window.dispatchEvent(new Event("resetRadio"));
      },
      stay: true,
    },
    {
      name: "Announcement history",
      hint: "Open any waiting or recent message to replay it on the radio. Tap Save to keep it in the Vault.",
      button: "View history",
      run: () => open("Activity"),
      stay: true,
    },
    {
      name: "Make names personal",
      hint: "Choose a relative to give them a nickname. Only your app and radio will use it.",
      button: "See family",
      run: () => open("Family"),
      stay: true,
    },
    {
      name: "When to listen",
      hint: "Smart waits for movement. Always plays on arrival. Manual waits for Play. Set quiet hours and your time zone here.",
      button: "Set playback",
      run: () => open("Settings"),
      stay: true,
    },
    {
      name: "Languages & consent",
      hint: "Choose your language and others you understand. Allow translation for new recordings you send.",
      button: "Set languages",
      run: () => {
        open("Settings");
        requestAnimationFrame(() =>
          document
            .querySelector(".phone .languages")
            ?.scrollIntoView({ block: "nearest" }),
        );
      },
      stay: true,
    },
  );
  if (!s.session)
    guide.push(
      {
        name: "Switch homes",
        hint: "Each home has its own queue, time, languages and private names. Switch to see the difference.",
        button: "Choose home",
        run: () => {
          s.modal = "Switch home";
        },
        stay: true,
      },
      {
        name: "Test offline mode",
        hint: "Turn off Wi-Fi and add a sample. Automatic playback waits until you reconnect.",
        button: "Open controls",
        run: () => {
          s.modal = "Demo controls";
        },
        stay: true,
      },
    );
  return guide;
}

function go(s: Studio, index: number) {
  s.guided = true;
  s.lesson = index;
  s.phoneStep = -1;
  s.modal = "";
  if (!s.session && index === 5) {
    s.stopShow();
    s.tab = "Home";
    s.view = "app";
  }
  s.draw();
}
export function followTab(s: Studio, tab: string) {
  if (!s.guided || s.tour >= 0 || followPhone(s, tab)) return;
  const target: Record<string, string> = {
    Family: "Make names personal",
    Vault: "Sunday Family Radio",
    Activity: "Announcement history",
    Settings: "When to listen",
  };
  const index = lessons(s).findIndex((item) => item.name === target[tab]);
  if (index >= 0) s.lesson = index;
}

export function Directory({ s }: { s: Studio }) {
  return (
    <div className="directory">
      <p>Jump to any step. You can also use the phone and radio directly.</p>
      <button
        aria-description="Start the phone walkthrough."
        className="row"
        onClick={() => phoneStep(s, 0)}
      >
        <Smartphone />
        Explore the phone app
        <ChevronRight />
      </button>
      {lessons(s).map(({ name }, i) => (
        <button
          aria-description={"Jump to “" + name + "”."}
          className="row"
          key={name}
          onClick={() => {
            go(s, i);
            if (
              i >=
              lessons(s).findIndex((item) => item.name === "Radio controls")
            )
              lessons(s)[i].run();
          }}
        >
          <span>{String(i + 1).padStart(2, "0")}</span>
          {name}
          {i === s.lesson ? <Check /> : <ChevronRight />}
        </button>
      ))}
    </div>
  );
}
export function Guide({ s }: { s: Studio }) {
  if (s.guided && s.phoneStep >= 0) return <PhoneGuide s={s} />;
  const items = lessons(s);
  const index = s.lesson < items.length ? s.lesson : 0;
  const step = items[index];
  const listening = s.r.phase === "ringing" || s.r.phase === "playing";
  const isSample =
    !s.session && !s.edition && s.clip?.src === "/0.mp3" && listening;
  const heading =
    isSample && index === 1 && s.index === 1
      ? "Maa’s voice in Bengaluru"
      : isSample && index === 3 && s.translated === "en-IN"
        ? "In English for Priya"
        : step.name;
  const mainCount = items.findIndex((item) => item.name === "Radio controls");
  const menu = () => {
    s.modal = "Feature guide";
    s.draw();
  };
  if (!s.guided)
    return (
      <button
        aria-description="Resume the step-by-step guide."
        className="reopen"
        onClick={() =>
          s.phoneStep >= 0 ? phoneStep(s, s.phoneStep) : go(s, index)
        }
      >
        <BookOpen />
        Show guide
      </button>
    );
  const run = () => {
    if (s.record || s.pending) return;
    step.run();
    if (!step.stay) go(s, index + 1);
    s.draw();
  };
  return (
    <section aria-label="Hands-on guide" className="coach" data-guide>
      <div className="coachbar">
        <button
          aria-description="Choose a feature to try."
          onClick={menu}
          aria-label="All features"
        >
          <List />
          {index < mainCount
            ? "Step " + (index + 1) + " of " + mainCount
            : "Features"}
        </button>

        <button
          aria-description={
            index ? "Return to the previous step." : "You’re at the first step."
          }
          aria-label="Previous guide step"
          disabled={!index}
          onClick={() => go(s, index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-description={
            index === items.length - 1
              ? "Go back to the first step."
              : "Skip ahead one step."
          }
          aria-label="Next guide step"
          onClick={() => go(s, (index + 1) % items.length)}
        >
          <ChevronRight />
        </button>
        <button
          aria-description="Hide instructions and explore freely."
          aria-label="Hide guide"
          onClick={() => {
            s.guided = false;
            s.draw();
          }}
        >
          <X />
        </button>
      </div>
      <div className="lesson" aria-live="polite" key={index}>
        <strong>{heading}</strong>
        <span>{step.hint}</span>
      </div>
      <button
        aria-description={actionHints[step.button]}
        className="primary ts-button try"
        onClick={run}
        disabled={!!s.record || s.pending}
      >
        {step.button === "Walk past" && <Footprints />}
        {step.button}
      </button>
    </section>
  );
}
export function OnAir({ s }: { s: Studio }) {
  if (!s.edition) return null;
  return (
    <div className="onair">
      <Radio /> Sunday Family Radio, {s.edition.index + 1}/
      {s.edition.tracks.length}
      <button
        aria-description="End the show and return to announcements."
        onClick={() => s.stopShow()}
      >
        Stop <X />
      </button>
    </div>
  );
}
