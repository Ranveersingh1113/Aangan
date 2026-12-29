export const languages: Record<string, string> = {
  "hi-IN": "Hindi",
  "en-IN": "English",
  "mr-IN": "Marathi",
  "ta-IN": "Tamil",
};
export const supported = (x: unknown): x is string =>
  typeof x === "string" && Object.hasOwn(languages, x);
export function route(source: string, target: string, understood: string[]) {
  return supported(source) &&
    supported(target) &&
    source !== target &&
    !understood.includes(source)
    ? target
    : null;
}
