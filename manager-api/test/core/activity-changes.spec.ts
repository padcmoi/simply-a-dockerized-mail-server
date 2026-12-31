import { describe, it, expect } from "vitest";
import { changesOf, createdOf, deletedOf, setChangeOf } from "../../src/core/activity/activity-changes";

describe("changesOf", () => {
  it("keeps the fields that moved, the old value against the new one", () => {
    expect(changesOf({ sendHour: 3, enabled: true }, { sendHour: 23, enabled: true })).toEqual({
      sendHour: { from: 3, to: 23 },
    });
  });

  it("compares only the fields an update set when given the whole state", () => {
    expect(changesOf({ quota: "1000", active: 1 }, { quota: "5000", active: 0 }, { only: ["quota"] })).toEqual({
      quota: { from: "1000", to: "5000" },
    });
  });

  it("says a secret changed without its value, and nothing when it stays", () => {
    expect(changesOf({ password: "old-hash" }, { password: "new-hash" }, { secret: ["password"] })).toEqual({
      password: { changed: true },
    });
    expect(changesOf({ password: "same" }, { password: "same" }, { secret: ["password"] })).toEqual({});
  });

  it("reads a nested object field by field under a dotted key", () => {
    expect(changesOf({ outbound: { mode: "local", relays: [] } }, { outbound: { mode: "relay", relays: ["brevo"] } })).toEqual({
      "outbound.mode": { from: "local", to: "relay" },
      "outbound.relays": { from: [], to: ["brevo"] },
    });
  });

  it("writes a date as its ISO text and an absent value as null", () => {
    const at = new Date("2026-12-31T08:00:00.000Z");
    expect(changesOf({ expiresAt: null }, { expiresAt: at })).toEqual({ expiresAt: { from: null, to: at.toISOString() } });
    expect(changesOf(null, { note: "x" })).toEqual({ note: { from: null, to: "x" } });
  });

  it("skips a field the update left undefined", () => {
    expect(changesOf({ name: "a" }, { name: undefined, description: "d" })).toEqual({ description: { from: null, to: "d" } });
  });
});

describe("createdOf / deletedOf", () => {
  it("a creation is all added, its secrets left out of the values", () => {
    expect(createdOf({ email: "a@b.test", quota: 10, password: "pw" }, ["password"])).toEqual({
      email: { from: null, to: "a@b.test" },
      quota: { from: null, to: 10 },
      password: { changed: true },
    });
  });

  it("a deletion is all removed, its empty fields and secrets left out", () => {
    expect(deletedOf({ domain: "d.test", userEndDate: null, password: "pw" }, ["password"])).toEqual({
      domain: { from: "d.test", to: null },
    });
  });
});

describe("setChangeOf", () => {
  it("says what entered and what left a set replaced whole", () => {
    expect(setChangeOf(["a", "b"], ["b", "c"])).toEqual({ added: ["c"], removed: ["a"] });
  });
});
