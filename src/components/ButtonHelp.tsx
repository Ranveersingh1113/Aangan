import { CircleHelp, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { radioHint, radioKeys } from "../lib/controlHints";

const control = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>("button, input[type=range], canvas")
    : null;

// One tooltip for the whole screen, including overflow panels and dialogs.
export function ButtonHelp({ power }: { power: boolean }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [inspect, setInspect] = useState(false);
  const armed = useRef(false);

  useEffect(() => {
    const tip = bubble.current!;
    const help = toggle.current!;
    const abort = new AbortController();
    const capture = { capture: true, signal: abort.signal };
    let timer = 0,
      active: HTMLElement | null = null,
      text = "",
      preview = false,
      consume = false;

    function clear() {
      window.clearTimeout(timer);
      active = null;
      text = "";
      tip.hidden = true;
      preview = false;
    }
    function arm(value: boolean) {
      armed.current = value;
      setInspect(value);
    }
    function show(
      el: HTMLElement,
      message: string,
      point?: PointerEvent,
      delay = 0,
    ) {
      if (!message) return clear();
      if (active === el && text === message) return;
      clear();
      active = el;
      text = message;
      const place = () => {
        if (!el.isConnected || !el.getClientRects().length) return clear();
        tip.textContent = message;
        tip.hidden = false;
        const rect = el.getBoundingClientRect();
        const x = point?.clientX ?? rect.left + rect.width / 2;
        const top = point?.clientY ?? rect.top;
        const bottom = point?.clientY ?? rect.bottom;
        const gap = point ? 28 : 10;
        const clamp = (v: number, max: number) =>
          Math.max(8, Math.min(v, max - 8));
        tip.style.left =
          clamp(x - tip.offsetWidth / 2, innerWidth - tip.offsetWidth) + "px";
        tip.style.top =
          clamp(
            top > tip.offsetHeight + gap + 8
              ? top - tip.offsetHeight - gap
              : bottom + gap,
            innerHeight - tip.offsetHeight,
          ) + "px";
      };
      if (delay) timer = window.setTimeout(place, delay);
      else place();
    }
    function describe(el: HTMLElement, e?: PointerEvent, delay = 0) {
      if (el instanceof HTMLCanvasElement && e) {
        const key = armed.current
          ? radioKeys.get(el)?.(e)
          : el.dataset.radioKey;
        show(
          el,
          radioHint(key || "", power) ||
            (armed.current ? "Drag the radio to rotate it." : ""),
          e,
          delay,
        );
      } else
        show(el, el.getAttribute("aria-description") || "", undefined, delay);
    }
    function hover(e: PointerEvent) {
      if (e.pointerType === "touch" || e.buttons || armed.current || preview)
        return;
      const el = control(e.target);
      if (el) describe(el, e, 220);
    }
    function leave(e: PointerEvent) {
      if (
        !preview &&
        !armed.current &&
        active &&
        control(e.relatedTarget) !== active &&
        control(e.target) === active
      )
        clear();
    }
    function down(e: PointerEvent) {
      consume = false;
      const el = control(e.target);
      clear();
      if (!armed.current || el === help) return;
      if (el) {
        // Intercept before hold-to-record, the WebGL canvas and the tour.
        e.preventDefault();
        e.stopPropagation();
        consume = true;
        describe(el, e);
        preview = true;
        timer = window.setTimeout(clear, 3200);
      }
      arm(false);
    }
    function suppress(e: Event) {
      if (!consume) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === "click") consume = false;
    }
    function ask() {
      clear();
      arm(!armed.current);
      if (armed.current) show(help, "Tap a control to see what it does.");
    }
    document.addEventListener("pointerover", hover, capture);
    document.addEventListener(
      "pointermove",
      (e) => {
        if (e.target instanceof HTMLCanvasElement) hover(e);
      },
      { signal: abort.signal },
    );
    document.addEventListener("pointerout", leave, capture);
    document.addEventListener("pointerdown", down, capture);
    document.addEventListener("pointerup", suppress, capture);
    document.addEventListener("click", suppress, capture);
    document.addEventListener(
      "focusin",
      (e) => {
        const el = control(e.target);
        if (el?.matches(":focus-visible") && !armed.current && !preview)
          describe(el);
      },
      capture,
    );
    document.addEventListener(
      "focusout",
      () => {
        if (!armed.current && !preview) clear();
      },
      capture,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        consume = false;
        if (e.key === "Escape" && (armed.current || !tip.hidden)) {
          e.preventDefault();
          arm(false);
          clear();
        } else if (e.key === "Enter" || e.key === " ") clear();
      },
      capture,
    );
    const dismiss = () => {
      clear();
      arm(false);
    };
    window.addEventListener("blur", dismiss, capture);
    window.addEventListener("resize", dismiss, capture);
    window.addEventListener("scroll", dismiss, capture);
    help.addEventListener("click", ask, { signal: abort.signal });
    return () => {
      abort.abort();
      clear();
    };
  }, [power]);
  return (
    <>
      <button
        ref={toggle}
        type="button"
        className="button-help"
        data-guide
        aria-label="Button help"
        aria-pressed={inspect}
        aria-description={
          inspect ? "Cancel button help." : "Explain the next control you tap."
        }
      >
        {inspect ? <X /> : <CircleHelp />}
      </button>
      {createPortal(
        <div ref={bubble} role="tooltip" hidden className="control-hint" />,
        document.body,
      )}
    </>
  );
}
