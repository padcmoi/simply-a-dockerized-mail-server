import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { ApiError } from "../../src/core/common/api-error";
import { AppSetting } from "../../src/core/entities/app-setting.entity";
import { PostfixRelay } from "../../src/core/entities/postfix-relay.entity";
import { VirtualDomain } from "../../src/core/entities/virtual-domain.entity";
import { readFile } from "fs/promises";
import { PostfixSettingsService } from "../../src/core/postfix/postfix-settings.service";

const fsCalls: { op: string; path: string; content?: string; mode?: number }[] = [];

vi.mock("fs/promises", () => ({
  mkdir: vi.fn(async () => undefined),
  writeFile: vi.fn(async (path: string, content: string, options: { mode: number }) => {
    fsCalls.push({ op: "write", path, content, mode: options.mode });
  }),
  chmod: vi.fn(async () => undefined),
  rename: vi.fn(async (from: string, to: string) => {
    fsCalls.push({ op: "rename", path: to, content: from });
  }),
  rm: vi.fn(async (path: string) => {
    fsCalls.push({ op: "rm", path });
  }),
  readFile: vi.fn(async () => {
    throw new Error("no status yet");
  }),
}));

const verifyRelay = vi.fn();
vi.mock("../../src/core/postfix/postfix-relay.verify", () => ({ verifyRelay: (...args: unknown[]) => verifyRelay(...args) }));

const BASE = { bounceSenderLocal: "mailer-daemon", bounceSenderDomain: "", delayWarningHours: 0, maximalQueueLifetimeDays: 3 };
const RELAY = {
  provider: "brevo" as const,
  host: "Smtp-Relay.Example.Net",
  port: 587,
  username: "account@example.com",
  spf: "include:spf.example.net",
};
const KEY = "relay-key:with spaces";

function written(name: string) {
  const write = [...fsCalls].reverse().find((call) => call.op === "write" && call.path.endsWith(`.${name}.tmp`));
  return write ? { content: JSON.parse(write.content ?? "{}"), mode: write.mode } : null;
}

function setting(key: string, value: string) {
  return Object.assign(new AppSetting(), { key, typeField: "string", value });
}

describe("PostfixSettingsService, outbound delivery", () => {
  let rows: Map<string, AppSetting>;
  let relays: PostfixRelay[];
  let svc: PostfixSettingsService;

  beforeEach(async () => {
    vi.stubEnv("MANAGER_API_TOKEN_PEPPER", "test-pepper");
    fsCalls.length = 0;
    verifyRelay.mockReset();
    rows = new Map();
    relays = [];
    const manager = {
      upsert: vi.fn(async (_entity: unknown, next: AppSetting[]) => {
        for (const row of next) rows.set(row.key, Object.assign(new AppSetting(), row));
      }),
      createQueryBuilder: () => ({
        delete: () => ({
          from: () => ({
            execute: async () => {
              relays = [];
            },
          }),
        }),
      }),
      insert: vi.fn(async (_entity: unknown, next: Partial<PostfixRelay>[]) => {
        relays = next.map((row) => Object.assign(new PostfixRelay(), row));
      }),
    };
    const module = await Test.createTestingModule({
      providers: [
        PostfixSettingsService,
        {
          provide: getRepositoryToken(AppSetting),
          useValue: {
            find: vi.fn(async () => [...rows.values()]),
            upsert: vi.fn(async (next: AppSetting[]) => {
              for (const row of next) rows.set(row.key, Object.assign(new AppSetting(), row));
            }),
          },
        },
        { provide: getRepositoryToken(VirtualDomain), useValue: { find: vi.fn(async () => [{ domain: "example.com" }]) } },
        {
          provide: getRepositoryToken(PostfixRelay),
          useValue: {
            find: vi.fn(async () => [...relays].sort((a, b) => a.position - b.position)),
            manager: { transaction: async (work: (m: typeof manager) => Promise<void>) => work(manager) },
          },
        },
      ],
    }).compile();
    svc = module.get(PostfixSettingsService);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reads local delivery when nothing was ever stored, the 2.0 state", async () => {
    const view = await svc.get();
    expect(view.outbound).toEqual({ mode: "local", relays: [], dmarcReports: false });
    expect(view.status.outboundMode).toBeNull();
  });

  it("tells the mode postfix runs with, apart from the one stored, and nothing from a 2.0 image", async () => {
    const status = (data: Record<string, unknown>) =>
      vi.mocked(readFile).mockResolvedValueOnce(JSON.stringify({ version: 0, appliedVersion: 0, ...data }));
    status({ outboundMode: "relay" });
    expect((await svc.get()).status).toMatchObject({ state: "applied", outboundMode: "relay" });
    status({ outboundMode: "local" });
    expect((await svc.get()).status.outboundMode).toBe("local");
    status({});
    expect((await svc.get()).status.outboundMode).toBeNull();
    status({ outboundMode: "smarthost" });
    expect((await svc.get()).status.outboundMode).toBeNull();
  });

  it("stores the key encrypted, hands it to postfix in its own file first, and never shows it", async () => {
    const { view, changed } = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });

    expect(changed).toEqual(["outbound"]);
    expect(rows.get("postfix_outbound_mode")?.value).toBe("relay");
    expect(relays).toHaveLength(1);
    expect(relays[0]?.secretCipher).toMatch(/^v1\$/);
    expect(relays[0]?.secretCipher).not.toContain(KEY);

    const credentials = written("relay-credentials.json");
    expect(credentials?.mode).toBe(0o600);
    expect(credentials?.content).toEqual({
      version: 1,
      relays: [{ host: "smtp-relay.example.net", port: 587, username: "account@example.com", password: KEY }],
    });
    const settings = written("settings.json");
    expect(settings?.content).toEqual({
      version: 1,
      ...BASE,
      outboundMode: "relay",
      relays: [{ host: "smtp-relay.example.net", port: 587, username: "account@example.com" }],
    });
    const order = fsCalls.filter((call) => call.op === "rename").map((call) => call.path.split("/").pop());
    expect(order).toEqual(["relay-credentials.json", "settings.json"]);

    expect(view.outbound.mode).toBe("relay");
    expect(view.outbound.relays).toEqual([
      expect.objectContaining({ host: "smtp-relay.example.net", spf: "include:spf.example.net", hasSecret: true }),
    ]);
    expect(JSON.stringify(view)).not.toContain(KEY);
    expect(JSON.stringify(view)).not.toContain(relays[0]?.secretCipher ?? "-");
  });

  it("keeps the stored key for the same relay, and asks for it again once the relay moves", async () => {
    const first = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    const id = first.view.outbound.relays[0]?.id;

    const kept = await svc.update({
      ...BASE,
      outbound: { mode: "relay", relays: [{ ...RELAY, id, username: "other@example.com" }] },
    });
    expect(kept.changed).toEqual(["outbound"]);
    expect(written("relay-credentials.json")?.content.relays[0]).toMatchObject({ username: "other@example.com", password: KEY });

    await expect(
      svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, id, host: "elsewhere.example.org" }] } })
    ).rejects.toMatchObject({ response: { code: "postfix.relaySecretMissing" } });
    await expect(svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY }] } })).rejects.toBeInstanceOf(ApiError);
  });

  it("changes nothing when the same outbound settings come back without a key", async () => {
    const first = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    const id = first.view.outbound.relays[0]?.id;
    const again = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, id }] } });
    expect(again.changed).toEqual([]);
    expect(again.view.version).toBe(1);
  });

  it("leaves the outbound settings alone when a 2.0 client sends only the four others", async () => {
    await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    const { view, changed } = await svc.update({ ...BASE, delayWarningHours: 4 });
    expect(changed).toEqual(["delayWarningHours"]);
    expect(view.outbound.mode).toBe("relay");
  });

  it("goes back to local delivery, removing the keys file but keeping the relays for later", async () => {
    const first = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    const id = first.view.outbound.relays[0]?.id;
    fsCalls.length = 0;

    const { view } = await svc.update({ ...BASE, outbound: { mode: "local", relays: [{ ...RELAY, id }] } });

    expect(fsCalls).toContainEqual({ op: "rm", path: expect.stringMatching(/relay-credentials\.json$/) });
    expect(written("relay-credentials.json")).toBeNull();
    expect(written("settings.json")?.content).toMatchObject({ outboundMode: "local", relays: [] });
    expect(view.outbound).toMatchObject({ mode: "local", relays: [{ id, hasSecret: true }] });
  });

  it("shows and writes the DMARC report settings' own sending switch, without a new Postfix version", async () => {
    rows.set("dmarc_sending_enabled", setting("dmarc_sending_enabled", "true"));
    expect((await svc.get()).outbound.dmarcReports).toBe(true);

    const first = await svc.update({
      ...BASE,
      outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }], dmarcReports: false },
    });
    const id = first.view.outbound.relays[0]?.id;
    expect(first.changed).toEqual(["outbound", "dmarcReports"]);
    expect(rows.get("dmarc_sending_enabled")?.value).toBe("false");
    expect(written("settings.json")?.content).not.toHaveProperty("dmarcReports");
    expect(first.view.version).toBe(1);

    const only = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, id }], dmarcReports: true } });
    expect(only.changed).toEqual(["dmarcReports"]);
    expect(only.view.version).toBe(1);
    expect(only.view.outbound.dmarcReports).toBe(true);

    const kept = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, id }] } });
    expect(kept.changed).toEqual([]);
    expect(rows.get("dmarc_sending_enabled")?.value).toBe("true");
  });

  it("reads a relay mode left without any relay, or an unknown mode, as local", async () => {
    rows.set("postfix_outbound_mode", setting("postfix_outbound_mode", "relay"));
    expect((await svc.get()).outbound).toEqual({ mode: "local", relays: [], dmarcReports: false });
    rows.set("postfix_outbound_mode", setting("postfix_outbound_mode", "smarthost"));
    expect((await svc.get()).outbound).toEqual({ mode: "local", relays: [], dmarcReports: false });
  });

  it("keeps the relays in the order given, and tells postfix that order", async () => {
    await svc.update({
      ...BASE,
      outbound: {
        mode: "relay",
        relays: [
          { ...RELAY, secret: KEY },
          { ...RELAY, host: "backup.example.net", port: 2525, secret: "second" },
        ],
      },
    });
    expect(relays.map((relay) => [relay.position, relay.host])).toEqual([
      [0, "smtp-relay.example.net"],
      [1, "backup.example.net"],
    ]);
    expect(written("settings.json")?.content.relays.map((relay: { host: string }) => relay.host)).toEqual([
      "smtp-relay.example.net",
      "backup.example.net",
    ]);
    expect(written("relay-credentials.json")?.content.relays.map((relay: { password: string }) => relay.password)).toEqual([
      KEY,
      "second",
    ]);
  });

  it("tests a relay with the key typed, or with the one stored for that very relay", async () => {
    verifyRelay.mockResolvedValue({ ok: true, error: null });
    await svc.testRelay({ host: "Smtp.Example.Net", port: 587, username: "u@example.com", secret: "typed" });
    expect(verifyRelay).toHaveBeenLastCalledWith({
      host: "smtp.example.net",
      port: 587,
      username: "u@example.com",
      password: "typed",
    });

    const first = await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    const id = first.view.outbound.relays[0]?.id;
    await svc.testRelay({ id, host: RELAY.host, port: 587, username: RELAY.username });
    expect(verifyRelay).toHaveBeenLastCalledWith(expect.objectContaining({ host: "smtp-relay.example.net", password: KEY }));

    await expect(svc.testRelay({ id, host: "elsewhere.example.org", port: 587, username: RELAY.username })).rejects.toMatchObject(
      {
        response: { code: "postfix.relaySecretMissing" },
      }
    );
  });

  it("gives the relay keys to whoever checks deliverability, in relay mode only", async () => {
    expect(await svc.relayCredentials()).toEqual([]);
    await svc.update({ ...BASE, outbound: { mode: "relay", relays: [{ ...RELAY, secret: KEY }] } });
    expect(await svc.relayCredentials()).toEqual([
      { host: "smtp-relay.example.net", port: 587, username: "account@example.com", password: KEY },
    ]);
  });
});
