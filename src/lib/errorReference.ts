import type { ErrorDetailKind } from "../types/governance";

const SYMBOLS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TYPED = new Map<string, string>([
  ["O", "0"],
  ["I", "1"],
  ["L", "1"],
]);

export const ERROR_REFERENCE_INVALID = "That isn't an error reference. They look like E-7K3Q-9XDM.";

/** Mirrors DaCom ErrorReference.normalized: returns `E-XXXX-XXXX` or null. */
export function normalizeErrorReference(text: string): string | null {
  const typed: string[] = [];
  for (const char of text) {
    if (char === " " || char === "\t" || char === "\n" || char === "\r") continue;
    if (char.charCodeAt(0) >= 0x80 || char.length > 1) return null;
    if (typed.length >= 11) return null;
    typed.push(char);
  }
  if (typed[0] !== "E" && typed[0] !== "e") return null;
  let body = typed.slice(1);
  if (body[0] === "-") body = body.slice(1);
  if (body.length === 9 && body[4] === "-") body.splice(4, 1);
  if (body.length !== 8) return null;
  let out = "E-";
  for (let index = 0; index < body.length; index += 1) {
    const upper = body[index].toUpperCase();
    const symbol = TYPED.get(upper) ?? upper;
    if (!SYMBOLS.includes(symbol) || symbol.length !== 1) return null;
    if (index === 4) out += "-";
    out += symbol;
  }
  return out;
}

export function errorKindLabel(kind: ErrorDetailKind | string): string {
  switch (kind) {
    case "provider":
      return "AI provider";
    case "tool":
      return "Tool";
    case "engine":
      return "Engine";
    default:
      return "Unknown";
  }
}
