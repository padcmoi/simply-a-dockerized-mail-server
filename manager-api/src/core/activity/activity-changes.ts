// What an action moved, for the journal's side panel to read as a diff, one
// entry per field whose value differs: `{ from, to }`, or `{ changed: true }`
// for a secret, whose value never goes into a line. A nested object is read
// field by field under a dotted key, so a setting deep in a view stands alone.

export type ActivityChange = { from: unknown; to: unknown } | { changed: true } | { added: string[]; removed: string[] };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);

// A value as a line keeps it: a date as its ISO text, nothing as null.
const kept = (value: unknown) => (value instanceof Date ? value.toISOString() : (value ?? null));

function flatten(source: object | null | undefined, prefix = "", into: Record<string, unknown> = {}) {
  for (const [key, value] of Object.entries(source ?? {})) {
    if (value === undefined) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(value) && Object.keys(value).length) flatten(value, path, into);
    else into[path] = kept(value);
  }
  return into;
}

const same = (left: unknown, right: unknown) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

interface ChangesOptions {
  // The fields an update set, when `after` is the whole state it left.
  only?: readonly string[];
  // Fields whose value never goes into a line.
  secret?: readonly string[];
}

const rootOf = (key: string) => key.split(".")[0] ?? key;

// `after` names the fields compared, all of them or the ones in `only`. A field
// of `before` it does not name was not touched. A secret field it names counts
// as changed, its old and new values both out of reach.
export function changesOf(before: object | null | undefined, after: object, { only, secret = [] }: ChangesOptions = {}) {
  const from = flatten(before);
  const to = Object.fromEntries(Object.entries(flatten(after)).filter(([key]) => !only || only.includes(rootOf(key))));
  const changes: Record<string, ActivityChange> = {};
  for (const [key, value] of Object.entries(to)) {
    if (secret.includes(key) || secret.includes(rootOf(key))) {
      if (!same(from[key], value)) changes[key] = { changed: true };
      continue;
    }
    if (!same(from[key], value)) changes[key] = { from: from[key] ?? null, to: value };
  }
  return changes;
}

// The fields a creation set, as a diff where nothing was there before.
export const createdOf = (after: object, secret: readonly string[] = []) => changesOf(null, after, { secret });

// The fields a deletion took away, as a diff where nothing is left after.
export function deletedOf(before: object, secret: readonly string[] = []) {
  const changes: Record<string, ActivityChange> = {};
  for (const [key, value] of Object.entries(flatten(before))) {
    if (secret.includes(key) || secret.includes(rootOf(key))) continue;
    if (value !== null) changes[key] = { from: value, to: null };
  }
  return changes;
}

// A set replaced as a whole, its members as text: what went and what came.
export function setChangeOf(before: readonly string[], after: readonly string[]) {
  const was = new Set(before);
  const is = new Set(after);
  return {
    added: [...is].filter((entry) => !was.has(entry)).sort(),
    removed: [...was].filter((entry) => !is.has(entry)).sort(),
  };
}
