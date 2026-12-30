import { describe, it, expect, vi, beforeEach } from "vitest";
import activity from "~~/i18n/locales/en_GB/activity";
import type { ActivityRow } from "~/types/app/activity";

const { useActivityLabel } = await import("~/composables/useActivityLabel");

// The real English messages, flattened to their keys, so a sentence that names
// a placeholder the composable never fills, or a key one side lacks, fails here.
function flatten(node: unknown, prefix: string, out: Record<string, string>) {
  if (typeof node === "string") out[prefix] = node;
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) flatten(value, `${prefix}.${key}`, out);
  }
  return out;
}
const MESSAGES = flatten(activity, "activity", {});

beforeEach(() => {
  vi.stubGlobal("useI18n", () => ({
    t: (key: string, values?: Record<string, unknown>) => {
      const message = MESSAGES[key];
      if (message === undefined) return key;
      return message.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ""));
    },
    te: (key: string) => key in MESSAGES,
  }));
});

function row(action: string, entityLabel: string | null, details: Record<string, unknown> | null = null): ActivityRow {
  return {
    id: "1",
    action,
    actorId: "acc-1",
    actorEmail: "owner@example.org",
    subjectId: "acc-1",
    entityType: null,
    entityId: null,
    entityLabel,
    details,
    ip: null,
    country: "",
    userAgent: null,
    createdAt: "2026-12-30T10:00:00.000Z",
  };
}

const MB = 1024 * 1024;

describe("useActivityLabel", () => {
  it("names the domain created and its quota", () => {
    const { label } = useActivityLabel();
    expect(label(row("domains.created", "example.org", { quota: 10 * 1024 * MB }))).toBe(
      "Created the domain example.org (10.0 GB)"
    );
  });

  it("names the mailbox created with its quota, and leaves the size out of a line written before it was kept", () => {
    const { label } = useActivityLabel();
    expect(label(row("recipients.created", "box@example.org", { quota: 133 * MB }))).toBe(
      "Created the mailbox box@example.org (133 MB)"
    );
    expect(label(row("recipients.created", "box@example.org"))).toBe("Created the mailbox box@example.org");
  });

  it("spells out what a delegation allows, an empty cap reading as unlimited", () => {
    const { label } = useActivityLabel();
    expect(
      label(
        row("delegations.granted", "example.org", { email: "bob@example.org", maxRecipients: 2, maxAliases: null, quotaMb: 500 })
      )
    ).toBe("Delegated the domain example.org to bob@example.org (mailboxes: 2, aliases: unlimited, quota: 500 MB)");
  });

  it("tells a delegation invitation by its email, or by the note of an open link", () => {
    const { label } = useActivityLabel();
    expect(label(row("delegations.invitation-revoked", "example.org", { email: "new@example.org" }))).toBe(
      "Cancelled a delegation invitation on example.org for new@example.org"
    );
    expect(label(row("delegations.invitation-revoked", "example.org", { email: null, note: "intern" }))).toBe(
      "Cancelled a delegation invitation on example.org for “intern”"
    );
  });

  it("says which way Postfix sends after a change", () => {
    const { label } = useActivityLabel();
    expect(label(row("postfix.settings-updated", "postfix", { fields: ["outbound"], outboundMode: "relay" }))).toBe(
      "Changed the Postfix settings (outbound), sending through a relay"
    );
    expect(label(row("postfix.settings-updated", "postfix", { fields: ["outbound"], outboundMode: "local" }))).toBe(
      "Changed the Postfix settings (outbound), sending locally"
    );
  });

  it("says whether the DMARC report sending was turned on or off", () => {
    const { label } = useActivityLabel();
    expect(label(row("dmarc.settings-updated", "dmarc", { sendingEnabled: false }))).toBe(
      "Changed the DMARC report settings: sending off"
    );
  });

  it("names the DKIM key renewed and the configuration section changed", () => {
    const { label } = useActivityLabel();
    expect(label(row("dkim.rotated", "example.org", { selector: "dkim202612" }))).toBe(
      "Renewed the DKIM key of example.org (dkim202612)"
    );
    expect(label(row("config.updated", null, { section: "general", fields: ["managerUrl"] }))).toBe(
      "Changed the general settings (managerUrl)"
    );
  });

  it("reads a sender block switched off", () => {
    const { label } = useActivityLabel();
    expect(label(row("reject-senders.updated", "spam@example.net", { enabled: false }))).toBe(
      "Turned off the block on the sender spam@example.net"
    );
  });

  it("names the former owner of a released mailbox, and the target of a new alias", () => {
    const { label } = useActivityLabel();
    expect(label(row("recipients.owner-cleared", "box@example.org", { email: "bob@example.org" }))).toBe(
      "Released the mailbox box@example.org (held by bob@example.org)"
    );
    expect(label(row("aliases.created", "sales@example.org", { destination: "box@example.org" }))).toBe(
      "Created the alias sales@example.org to box@example.org"
    );
  });

  it("gives each new kind of event an icon of its own family", () => {
    const { icon } = useActivityLabel();
    expect(icon("domains.created")).toBe("i-lucide-globe");
    expect(icon("dkim.rotated")).toBe("i-lucide-file-key");
    expect(icon("groups.member-added")).toBe("i-lucide-users-round");
    expect(icon("delegations.granted")).toBe("i-lucide-user-plus");
  });

  it("has a short name and a sentence for every event the interface lists", () => {
    const actions = Object.keys(activity.action);
    for (const key of actions) expect(activity.event, key).toHaveProperty(key);
  });
});
