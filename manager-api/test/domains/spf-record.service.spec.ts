import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { freshDns } from "../../src/core/dns/fresh-dns";
import {
  SpfRecordService,
  ipv4InRange,
  recommendedSpfRecord,
  spfHolds,
  spfTerms,
} from "../../src/api/domains/spf-record/spf-record.service";

describe("the SPF record helpers", () => {
  it("tells whether an address sits in a range, a bare address being a /32", () => {
    expect(ipv4InRange("203.0.113.10", "203.0.113.0/24")).toBe(true);
    expect(ipv4InRange("203.0.113.10", "203.0.113.10")).toBe(true);
    expect(ipv4InRange("203.0.113.10", "203.0.113.11")).toBe(false);
    expect(ipv4InRange("203.0.113.10", "0.0.0.0/0")).toBe(true);
    expect(ipv4InRange("203.0.113.10", "203.0.113.0/33")).toBe(false);
    expect(ipv4InRange("203.0.113.10", "2001:db8::/32")).toBe(false);
    expect(ipv4InRange("nope", "203.0.113.0/24")).toBe(false);
  });

  it("splits a record into its terms, version aside", () => {
    expect(spfTerms("  v=spf1   mx  ip4:203.0.113.10 -all ")).toEqual(["mx", "ip4:203.0.113.10", "-all"]);
  });

  it("proposes mx, the server's addresses and -all for a domain that publishes nothing", () => {
    expect(recommendedSpfRecord(null, ["203.0.113.10"])).toBe("v=spf1 mx ip4:203.0.113.10 -all");
    expect(recommendedSpfRecord(null, [])).toBe("v=spf1 mx -all");
  });

  it("always names the server's own addresses, never an address it cannot vouch for", () => {
    expect(recommendedSpfRecord("v=spf1 mx ip4:203.0.113.11 -all", ["203.0.113.10"])).toBe("v=spf1 mx ip4:203.0.113.10 -all");
    expect(recommendedSpfRecord("v=spf1 mx -all", ["203.0.113.10"])).toBe("v=spf1 mx ip4:203.0.113.10 -all");
    expect(recommendedSpfRecord("v=spf1 +ip4:203.0.113.10/32 ip6:2001:db8::1 a:x.test", ["203.0.113.10", "198.51.100.7"])).toBe(
      "v=spf1 mx ip4:203.0.113.10 ip4:198.51.100.7 a:x.test -all"
    );
  });

  it("keeps the third-party senders and the published ending", () => {
    expect(recommendedSpfRecord("v=spf1 include:_spf.example.net mx:relay.example.net a ~all", ["203.0.113.10"])).toBe(
      "v=spf1 mx ip4:203.0.113.10 include:_spf.example.net mx:relay.example.net a ~all"
    );
    expect(recommendedSpfRecord("v=spf1 redirect=_spf.example.net", ["203.0.113.10"])).toBe(
      "v=spf1 mx ip4:203.0.113.10 redirect=_spf.example.net"
    );
    expect(recommendedSpfRecord("v=spf1 ?all redirect=_spf.example.net", ["203.0.113.10"])).toBe(
      "v=spf1 mx ip4:203.0.113.10 ?all"
    );
  });

  it("keeps the published addresses when the server's own could not be found", () => {
    expect(recommendedSpfRecord("v=spf1 ip4:203.0.113.11 -all", [])).toBe("v=spf1 mx ip4:203.0.113.11 -all");
  });
});

describe("SpfRecordService", () => {
  let svc: SpfRecordService;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv("MAIL_HOSTNAME", "Mail.Example.org");
    svc = new SpfRecordService();
    vi.spyOn(freshDns, "resolve4").mockImplementation(async (host: string) => {
      if (host === "mail.example.org" || host === "mx1.example.org") return ["203.0.113.10"];
      if (host === "example.org") return ["198.51.100.7"];
      throw Object.assign(new Error("nx"), { code: "ENOTFOUND" });
    });
    vi.spyOn(freshDns, "resolveMx").mockImplementation(async (domain: string) => {
      if (domain === "example.org") return [{ exchange: "mx1.example.org", priority: 10 }];
      throw Object.assign(new Error("nx"), { code: "ENODATA" });
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  const published = (...records: string[]) =>
    vi.spyOn(freshDns, "resolveTxt").mockResolvedValue(records.map((record) => [record.slice(0, 5), record.slice(5)]));

  it("describes a domain whose record covers the server through mx", async () => {
    published("google-site-verification=abc", "v=spf1 mx -all");
    await expect(svc.describe("Example.org")).resolves.toEqual({
      dnsName: "example.org",
      txtRecord: "v=spf1 mx ip4:203.0.113.10 -all",
      mailHost: "mail.example.org",
      ips: ["203.0.113.10"],
      published: "v=spf1 mx -all",
      multiple: false,
      covered: true,
      outboundMode: "local",
      relays: [],
      error: null,
    });
  });

  it("counts an address, an a host or a range as covering, never a failing or softfailing term", async () => {
    await expect(svc.authorizes("example.org", "v=spf1 ip4:203.0.113.0/24 -all", "203.0.113.10")).resolves.toBe(true);
    await expect(svc.authorizes("example.org", "v=spf1 +a:mail.example.org/24 -all", "203.0.113.10")).resolves.toBe(true);
    await expect(svc.authorizes("example.org", "v=spf1 mx:example.org -all", "203.0.113.10")).resolves.toBe(true);
    await expect(svc.authorizes("example.org", "v=spf1 a -all", "198.51.100.7")).resolves.toBe(true);
    await expect(
      svc.authorizes("example.org", "v=spf1 ~ip4:203.0.113.10 -ip4:203.0.113.10 ?mx -all", "203.0.113.10")
    ).resolves.toBe(false);
    await expect(
      svc.authorizes("example.org", "v=spf1 include:_spf.example.net a:gone.test mx:gone.test -all", "203.0.113.10")
    ).resolves.toBe(false);
  });

  it("adds the server to a record that leaves it out, and says when DNS answers two records", async () => {
    published("v=spf1 include:_spf.example.net ~all", "v=spf1 -all");
    const record = await svc.describe("example.org");
    expect(record).toMatchObject({
      txtRecord: "v=spf1 mx ip4:203.0.113.10 include:_spf.example.net ~all",
      published: "v=spf1 include:_spf.example.net ~all",
      multiple: true,
      covered: false,
    });
  });

  it("proposes a whole record when nothing is published, and says why", async () => {
    vi.spyOn(freshDns, "resolveTxt").mockRejectedValue(Object.assign(new Error("nx"), { code: "ENODATA" }));
    await expect(svc.describe("example.org")).resolves.toMatchObject({
      txtRecord: "v=spf1 mx ip4:203.0.113.10 -all",
      published: null,
      covered: false,
      error: "ENODATA",
    });
  });

  it("keeps the message of a lookup failure without a code, and covers nothing without a mail host", async () => {
    vi.stubEnv("MAIL_HOSTNAME", "");
    vi.spyOn(freshDns, "resolveTxt").mockRejectedValue(new Error("timeout"));
    await expect(svc.describe("example.org")).resolves.toMatchObject({ mailHost: "", ips: [], error: "timeout", covered: false });
    published("v=spf1 mx -all");
    await expect(svc.describe("example.org")).resolves.toMatchObject({ covered: false, txtRecord: "v=spf1 mx -all" });
    published("v=spf1 mx ip4:203.0.113.11 -all");
    vi.stubEnv("MAIL_HOSTNAME", "mail.example.org");
    await expect(svc.describe("example.org")).resolves.toMatchObject({
      covered: true,
      txtRecord: "v=spf1 mx ip4:203.0.113.10 -all",
    });
  });
});

describe("the SPF record in relay mode", () => {
  it("adds each relay's mechanism after the server, once, and keeps the ending", () => {
    expect(recommendedSpfRecord(null, ["203.0.113.10"], ["include:spf.relay.test"])).toBe(
      "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test -all"
    );
    expect(
      recommendedSpfRecord(
        "v=spf1 mx INCLUDE:spf.relay.test ~all",
        ["203.0.113.10"],
        ["include:spf.relay.test", "ip4:198.51.100.0/24"]
      )
    ).toBe("v=spf1 mx ip4:203.0.113.10 include:spf.relay.test ip4:198.51.100.0/24 ~all");
  });

  it("counts a relay as granted only by a passing term", () => {
    expect(spfHolds("v=spf1 mx include:spf.relay.test -all", "include:spf.relay.test")).toBe(true);
    expect(spfHolds("v=spf1 mx +INCLUDE:Spf.Relay.Test -all", "include:spf.relay.test")).toBe(true);
    expect(spfHolds("v=spf1 mx ~include:spf.relay.test -all", "include:spf.relay.test")).toBe(false);
    expect(spfHolds("v=spf1 mx include:spf.relay.test.evil -all", "include:spf.relay.test")).toBe(false);
  });

  describe("SpfRecordService.describe", () => {
    let svc: SpfRecordService;
    const outbound = {
      mode: "relay" as const,
      relays: [
        { host: "smtp.relay.test", spf: "include:spf.relay.test" },
        { host: "backup.relay.test", spf: "include:spf.backup.test" },
      ],
    };

    beforeEach(() => {
      vi.restoreAllMocks();
      vi.stubEnv("MAIL_HOSTNAME", "mail.example.org");
      svc = new SpfRecordService();
      vi.spyOn(freshDns, "resolve4").mockResolvedValue(["203.0.113.10"]);
      vi.spyOn(freshDns, "resolveMx").mockResolvedValue([]);
    });
    afterEach(() => vi.unstubAllEnvs());

    const published = (record: string) => vi.spyOn(freshDns, "resolveTxt").mockResolvedValue([[record]]);

    it("is covered once every relay is granted, the server's own address no longer deciding", async () => {
      published("v=spf1 include:spf.relay.test include:spf.backup.test -all");
      await expect(svc.describe("example.org", outbound)).resolves.toMatchObject({
        outboundMode: "relay",
        covered: true,
        relays: [
          { host: "smtp.relay.test", spf: "include:spf.relay.test", present: true },
          { host: "backup.relay.test", spf: "include:spf.backup.test", present: true },
        ],
        txtRecord: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test include:spf.backup.test -all",
      });
    });

    it("is not covered while one relay is missing, and proposes the record that adds it", async () => {
      published("v=spf1 mx include:spf.relay.test -all");
      await expect(svc.describe("example.org", outbound)).resolves.toMatchObject({
        covered: false,
        relays: [{ present: true }, { present: false }],
        txtRecord: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test include:spf.backup.test -all",
      });
    });

    it("grants nothing without a published record", async () => {
      vi.spyOn(freshDns, "resolveTxt").mockRejectedValue(Object.assign(new Error("nx"), { code: "ENODATA" }));
      await expect(svc.describe("example.org", outbound)).resolves.toMatchObject({
        covered: false,
        published: null,
        relays: [{ present: false }, { present: false }],
      });
    });
  });

  describe("SpfRecordService.relayPlan", () => {
    let svc: SpfRecordService;
    const records: Record<string, string[] | Error> = {
      "a.test": ["v=spf1 mx include:spf.relay.test -all"],
      "b.test": ["v=spf1 include:_spf.google.com ~all"],
      "c.test": ["v=spf1 -all", "v=spf1 mx -all"],
      "d.test": Object.assign(new Error("nx"), { code: "ENODATA" }),
    };

    beforeEach(() => {
      vi.restoreAllMocks();
      vi.stubEnv("MAIL_HOSTNAME", "Mail.Example.org");
      svc = new SpfRecordService();
      vi.spyOn(freshDns, "resolve4").mockResolvedValue(["203.0.113.10"]);
      vi.spyOn(freshDns, "resolveTxt").mockImplementation(async (name: string) => {
        const found = records[name];
        if (!found || found instanceof Error) throw found ?? new Error("nx");
        return found.map((record) => [record]);
      });
    });
    afterEach(() => vi.unstubAllEnvs());

    it("reads every domain and proposes, domain by domain, the record that grants the relays", async () => {
      const plan = await svc.relayPlan(
        ["a.test", "B.test", "c.test", "d.test"],
        ["include:SPF.relay.test", "include:spf.relay.test"]
      );
      expect(plan).toEqual({
        mailHost: "mail.example.org",
        ips: ["203.0.113.10"],
        domains: [
          {
            domain: "a.test",
            published: "v=spf1 mx include:spf.relay.test -all",
            multiple: false,
            recommended: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test -all",
            relays: [{ spf: "include:spf.relay.test", present: true }],
            covered: true,
            error: null,
          },
          {
            domain: "b.test",
            published: "v=spf1 include:_spf.google.com ~all",
            multiple: false,
            recommended: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test include:_spf.google.com ~all",
            relays: [{ spf: "include:spf.relay.test", present: false }],
            covered: false,
            error: null,
          },
          {
            domain: "c.test",
            published: "v=spf1 -all",
            multiple: true,
            recommended: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test -all",
            relays: [{ spf: "include:spf.relay.test", present: false }],
            covered: false,
            error: null,
          },
          {
            domain: "d.test",
            published: null,
            multiple: false,
            recommended: "v=spf1 mx ip4:203.0.113.10 include:spf.relay.test -all",
            relays: [{ spf: "include:spf.relay.test", present: false }],
            covered: false,
            error: "ENODATA",
          },
        ],
      });
    });

    it("looks no address up without a mail hostname", async () => {
      vi.stubEnv("MAIL_HOSTNAME", "");
      const plan = await svc.relayPlan(["d.test"], ["include:spf.relay.test"]);
      expect(plan.ips).toEqual([]);
      expect(freshDns.resolve4).not.toHaveBeenCalled();
      expect(plan.domains[0]?.recommended).toBe("v=spf1 mx include:spf.relay.test -all");
    });
  });
});
