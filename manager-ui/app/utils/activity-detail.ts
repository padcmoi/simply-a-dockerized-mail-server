// A journal line's `details`, sorted into what a reader takes in: the changes as
// a diff, what went and what came, and the remaining facts as they were written.
//
// The API says a change three ways, at the top of the details or one key down:
// a set replaced as a whole (`added` / `removed`), a field that moved (`from` /
// `to`), and a field whose content is not kept (`changed`).

export interface ActivityDiffLine {
  sign: "+" | "-";
  text: string;
}

export interface ActivityDiff {
  // The field or the set that changed. Null when the details are the change itself.
  name: string | null;
  lines: ActivityDiffLine[];
  added: number;
  removed: number;
  // Changed, and what it held is not kept: a secret, or too large to read back.
  opaque: boolean;
}

export interface ActivityFact {
  key: string;
  value: string;
}

// The keys a change is said with: read as a diff, they are not facts again.
const CHANGE_KEYS = ["added", "removed", "from", "to", "changed"];

// An object to read keys from, null for anything else: a list is a value, not a level.
const objectOf = (value: unknown) => (typeof value === "object" && value !== null && !Array.isArray(value) ? value : null);

const piece = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

// A value as text: a list one entry per line, anything that is not text as JSON.
const textOf = (value: unknown) => (Array.isArray(value) ? value.map(piece).join("\n") : piece(value));

const lineOf = (sign: ActivityDiffLine["sign"], value: unknown) => ({ sign, text: textOf(value) });

// A side that held nothing is no line: a value set for the first time only came.
const sideOf = (value: unknown) => (value === null ? [] : [value]);

function diffOf(name: string | null, removed: unknown[], added: unknown[]) {
  return {
    name,
    lines: [...removed.map((value) => lineOf("-", value)), ...added.map((value) => lineOf("+", value))],
    added: added.length,
    removed: removed.length,
    opaque: false,
  };
}

// One change, whichever of the three ways it is said. Null for anything else.
function changeOf(name: string | null, value: object) {
  if ("added" in value && "removed" in value && Array.isArray(value.added) && Array.isArray(value.removed)) {
    return diffOf(name, value.removed, value.added);
  }
  if ("from" in value && "to" in value) return diffOf(name, sideOf(value.from), sideOf(value.to));
  if ("changed" in value && value.changed === true) return { name, lines: [], added: 0, removed: 0, opaque: true };
  return null;
}

export function activityDetail(details: Record<string, unknown> | null) {
  const diffs: ActivityDiff[] = [];
  const facts: ActivityFact[] = [];
  if (!details) return { diffs, facts };

  const whole = changeOf(null, details);
  if (whole) diffs.push(whole);

  // `changes` is a level of its own, one entry per field that moved: it is read
  // through, so each field stands beside the keys written at the top.
  const entries: [string, unknown][] = Object.entries(details)
    .filter(([key]) => !whole || !CHANGE_KEYS.includes(key))
    .flatMap(([key, value]) => {
      const level = key === "changes" ? objectOf(value) : null;
      return level ? Object.entries(level) : [[key, value] satisfies [string, unknown]];
    });

  for (const [key, value] of entries) {
    const inner = objectOf(value);
    const change = inner ? changeOf(key, inner) : null;
    if (change) diffs.push(change);
    else facts.push({ key, value: textOf(value) });
  }
  return { diffs, facts };
}
