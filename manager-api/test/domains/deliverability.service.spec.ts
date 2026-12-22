import { describe, it, expect, beforeEach, vi } from "vitest";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { DeliverabilityService } from "../../src/api/domains/deliverability/deliverability.service";
import { SpfRecordService } from "../../src/api/domains/spf-record/spf-record.service";
import { DkimKeyEntity } from "../../src/core/entities/dkim-key.entity";
import { VirtualAlias } from "../../src/core/entities/virtual-alias.entity";
import { VirtualUser } from "../../src/core/entities/virtual-user.entity";
import { PostfixSettingsService } from "../../src/core/postfix/postfix-settings.service";

const askProbe = vi.fn();
vi.mock("../../src/api/domains/deliverability/deliverability.probe", () => ({
  askProbe: (...args: unknown[]) => askProbe(...args),
}));

const verifyRelay = vi.fn();
vi.mock("../../src/core/postfix/postfix-relay.verify", () => ({ verifyRelay: (...args: unknown[]) => verifyRelay(...args) }));

const readStoredReport = vi.fn();
vi.mock("../../src/api/domains/deliverability/deliverability.store", () => ({
  readStoredReport: (...args: unknown[]) => readStoredReport(...args),
  storeReport: async () => undefined,
}));

const PROBED = [
  { id: "mx-present", section: "identity", status: "pass", evidence: "mail.example.com" },
  { id: "ptr-fcrdns", section: "identity", status: "fail", evidence: "vps-1.host.test -> -", params: { ip: "203.0.113.10" } },
  { id: "helo-matches-ptr", section: "server", status: "warn", evidence: "HELO mail.example.com, PTR vps-1.host.test" },
  { id: "spf-covers-ip", section: "dns", status: "fail", evidence: "not covered", params: { ip: "203.0.113.10" } },
  { id: "dkim-published", section: "dns", status: "fail", evidence: "dkim202612" },
  { id: "blocklists", section: "reputation", status: "pass", evidence: "6/6" },
];

const RELAYS = [
  {
    id: "a1b2c3d4e5f60718",
    provider: "brevo",
    host: "smtp-relay.example.net",
    port: 587,
    username: "u",
    spf: "include:spf.example.net",
    hasSecret: true,
  },
  {
    id: "b1b2c3d4e5f60718",
    provider: "custom",
    host: "backup.example.org",
    port: 2525,
    username: "u",
    spf: "ip4:198.51.100.0/24",
    hasSecret: true,
  },
];

describe("DeliverabilityService", () => {
  let svc: DeliverabilityService;
  const postfix = { outbound: vi.fn(), relayCredentials: vi.fn() };
  const spf = { txt: vi.fn() };

  beforeEach(async () => {
    askProbe.mockReset().mockResolvedValue({
      report: {
        domain: "example.com",
        mxHost: "mail.example.com",
        mailIp: "203.0.113.10",
        source: "203.0.113.10",
        counts: {},
        checks: PROBED,
      },
      error: null,
    });
    verifyRelay.mockReset();
    readStoredReport.mockReset().mockResolvedValue(null);
    postfix.outbound.mockReset();
    postfix.relayCredentials.mockReset();
    spf.txt.mockReset();
    const deliverable = { where: () => deliverable, andWhere: () => deliverable, getCount: async () => 1 };
    const module = await Test.createTestingModule({
      providers: [
        DeliverabilityService,
        { provide: getRepositoryToken(DkimKeyEntity), useValue: { findOne: async () => ({ selector: "dkim202612" }) } },
        { provide: getRepositoryToken(VirtualUser), useValue: { count: async () => 1, createQueryBuilder: () => deliverable } },
        { provide: getRepositoryToken(VirtualAlias), useValue: { count: async () => 0 } },
        { provide: PostfixSettingsService, useValue: postfix },
        { provide: SpfRecordService, useValue: spf },
      ],
    }).compile();
    svc = module.get(DeliverabilityService);
  });

  it("reports exactly what the probe found in local mode, and says so", async () => {
    postfix.outbound.mockResolvedValue({ mode: "local", relays: [] });
    const report = await svc.report("example.com", true);
    expect(report.outbound).toEqual({ mode: "local", relays: [] });
    expect(report.outboundChanged).toBe(false);
    expect(report.checks.find((check) => check.id === "ptr-fcrdns")?.status).toBe("fail");
    expect(report.checks.some((check) => check.id.startsWith("relay-"))).toBe(false);
    expect(spf.txt).not.toHaveBeenCalled();
    expect(verifyRelay).not.toHaveBeenCalled();
  });

  it("in relay mode, counts the faults of the server's own address as passed and leaves the rest alone", async () => {
    postfix.outbound.mockResolvedValue({ mode: "relay", relays: RELAYS });
    postfix.relayCredentials.mockResolvedValue([]);
    spf.txt.mockResolvedValue({ records: ["v=spf1 mx include:spf.example.net ip4:198.51.100.0/24 -all"], error: null });
    const report = await svc.report("example.com", true);
    const byId = (id: string) => report.checks.find((check) => check.id === id);

    expect(byId("ptr-fcrdns")).toMatchObject({ status: "pass", params: { ip: "203.0.113.10", relayMode: 1 } });
    expect(byId("helo-matches-ptr")).toMatchObject({ status: "pass", params: { relayMode: 1 } });
    expect(byId("spf-covers-ip")).toMatchObject({ status: "pass", params: { relayMode: 1 } });
    expect(byId("blocklists")).toMatchObject({ status: "pass" });
    expect(byId("blocklists")?.params).toBeUndefined();
    expect(byId("dkim-published")).toMatchObject({ status: "fail" });
    expect(report.outbound).toEqual({ mode: "relay", relays: ["smtp-relay.example.net:587", "backup.example.org:2525"] });
  });

  it("checks that the domain's SPF grants every relay", async () => {
    postfix.outbound.mockResolvedValue({ mode: "relay", relays: RELAYS });
    postfix.relayCredentials.mockResolvedValue([]);
    spf.txt.mockResolvedValue({ records: ["v=spf1 mx include:spf.example.net -all"], error: null });
    const report = await svc.report("example.com", true);

    expect(report.checks.find((check) => check.id === "relay-spf-1")).toMatchObject({
      section: "dns",
      status: "pass",
      params: { host: "smtp-relay.example.net", spf: "include:spf.example.net" },
    });
    expect(report.checks.find((check) => check.id === "relay-spf-2")).toMatchObject({
      status: "fail",
      evidence: "v=spf1 mx include:spf.example.net -all",
      params: { spf: "ip4:198.51.100.0/24" },
    });

    spf.txt.mockResolvedValue({ records: [], error: "ENODATA" });
    const without = await svc.report("example.com", true);
    expect(without.checks.find((check) => check.id === "relay-spf-1")).toMatchObject({
      status: "fail",
      evidence: "no SPF record",
    });
  });

  it("signs in to every relay, a refusal being a fault while another one still works", async () => {
    postfix.outbound.mockResolvedValue({ mode: "relay", relays: RELAYS });
    postfix.relayCredentials.mockResolvedValue([
      { host: "smtp-relay.example.net", port: 587, username: "u", password: "k1" },
      { host: "backup.example.org", port: 2525, username: "u", password: "k2" },
    ]);
    spf.txt.mockResolvedValue({ records: [], error: null });
    verifyRelay
      .mockResolvedValueOnce({ ok: true, error: null })
      .mockResolvedValueOnce({ ok: false, error: "535 Authentication failed" });
    const report = await svc.report("example.com", true);
    expect(report.checks.find((check) => check.id === "relay-auth-1")).toMatchObject({
      section: "server",
      status: "pass",
      evidence: "smtp-relay.example.net:587",
    });
    expect(report.checks.find((check) => check.id === "relay-auth-2")).toMatchObject({
      status: "warn",
      evidence: "535 Authentication failed",
    });

    verifyRelay.mockResolvedValue({ ok: false, error: "connect ECONNREFUSED" });
    const none = await svc.report("example.com", true);
    expect(none.checks.filter((check) => check.id.startsWith("relay-auth-")).map((check) => check.status)).toEqual([
      "fail",
      "fail",
    ]);
    expect(none.counts.fail).toBeGreaterThanOrEqual(2);
  });

  it("leaves out of the report the relays kept unused in local mode", async () => {
    postfix.outbound.mockResolvedValue({ mode: "local", relays: RELAYS });
    const report = await svc.report("example.com", true);
    expect(report.outbound).toEqual({ mode: "local", relays: [] });
    expect(postfix.relayCredentials).not.toHaveBeenCalled();
  });

  it("says when the way mail leaves the server changed since the stored report", async () => {
    const stored = {
      domain: "example.com",
      checkedAt: "2026-12-20T10:00:00.000Z",
      mxHost: "mail.example.com",
      mailIp: "203.0.113.10",
      probedFrom: "203.0.113.10",
      counts: { pass: 1, warn: 0, fail: 0 },
      checks: [],
    };

    // Kept since before 2.1: produced in local mode.
    readStoredReport.mockResolvedValue(stored);
    postfix.outbound.mockResolvedValue({ mode: "local", relays: RELAYS });
    expect((await svc.report("example.com")).outboundChanged).toBe(false);
    postfix.outbound.mockResolvedValue({ mode: "relay", relays: RELAYS });
    expect((await svc.report("example.com")).outboundChanged).toBe(true);

    readStoredReport.mockResolvedValue({
      ...stored,
      outbound: { mode: "relay", relays: ["smtp-relay.example.net:587", "backup.example.org:2525"] },
    });
    expect((await svc.report("example.com")).outboundChanged).toBe(false);
    postfix.outbound.mockResolvedValue({ mode: "relay", relays: [RELAYS[1], RELAYS[0]] });
    expect((await svc.report("example.com")).outboundChanged).toBe(true);
    expect(askProbe).not.toHaveBeenCalled();
  });
});
