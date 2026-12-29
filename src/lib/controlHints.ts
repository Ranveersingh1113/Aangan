// One set of labels for the model, keyboard controls and phone remote.
export function radioHint(id: string, power = true, local = true) {
  switch (id) {
    case "power":
      return power ? "Turn the radio off." : "Turn the radio on.";
    case "previous":
      return "Go back to the previous recording.";
    case "rewind":
      return "Go back five seconds.";
    case "play":
      return local
        ? "Press to play. Hold to save."
        : "Play or resume on the radio.";
    case "pause":
      return "Pause playback on the radio.";
    case "next":
      return "Skip to the next recording.";
    case "save":
      return "Save a message to the Vault.";
    case "talk":
      return "Hold to record. Release to send to family.";
    case "volume":
      return "Drag to change the radio volume.";
    default:
      return "";
  }
}

// The model registers its existing hit test for touch previews before a press.
export const radioKeys = new WeakMap<
  HTMLCanvasElement,
  (event: PointerEvent) => string
>();
