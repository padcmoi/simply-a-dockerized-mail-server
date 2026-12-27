import { describe, it, expect, beforeEach, vi } from "vitest";
import { promises as dns } from "dns";
import { freshDns } from "../../src/core/dns/fresh-dns";

const coded = (code: string) => Object.assign(new Error(code), { code });

describe("freshDns (lookups asked of the zone's own nameservers)", () => {
  let servers: string[][];

  beforeEach(() => {
    vi.restoreAllMocks();
    servers = [];
    vi.spyOn(dns, "resolveNs").mockImplementation(async (name: string) => {
      if (name === "x.test") return ["ns1.host.test", "ns2.host.test"];
      throw coded("ENODATA");
    });
    vi.spyOn(dns, "resolve4").mockImplementation(async (host: string) =>
      host === "ns1.host.test" ? ["192.0.2.1"] : ["192.0.2.2"]
    );
    vi.spyOn(dns.Resolver.prototype, "setServers").mockImplementation((list: readonly string[]) => {
      servers.push([...list]);
    });
    vi.spyOn(dns, "resolveTxt").mockResolvedValue([["cached"]]);
  });

  it("walks up to the zone and asks its nameservers, not the system resolver", async () => {
    vi.spyOn(dns.Resolver.prototype, "resolveTxt").mockResolvedValue([["v=DKIM1; ", "p=NEW"]]);

    expect(await freshDns.resolveTxt("dkim202612._domainkey.x.test")).toEqual([["v=DKIM1; ", "p=NEW"]]);
    expect(dns.resolveNs).toHaveBeenCalledWith("dkim202612._domainkey.x.test");
    expect(dns.resolveNs).toHaveBeenCalledWith("_domainkey.x.test");
    expect(servers).toEqual([["192.0.2.1", "192.0.2.2"]]);
    expect(dns.resolveTxt).not.toHaveBeenCalled();
  });

  it("takes the zone's answer that the record is missing as final, with no fallback", async () => {
    vi.spyOn(dns.Resolver.prototype, "resolveTxt").mockRejectedValue(coded("ENODATA"));

    await expect(freshDns.resolveTxt("_dmarc.x.test")).rejects.toMatchObject({ code: "ENODATA" });
    expect(dns.resolveTxt).not.toHaveBeenCalled();
  });

  it("falls back to the system resolver when the zone's nameservers cannot be reached", async () => {
    vi.spyOn(dns.Resolver.prototype, "resolveTxt").mockRejectedValue(coded("ETIMEOUT"));

    expect(await freshDns.resolveTxt("_dmarc.x.test")).toEqual([["cached"]]);
    expect(dns.resolveTxt).toHaveBeenCalledWith("_dmarc.x.test");
  });

  it("falls back to the system resolver when no zone is found, never asking the top-level domain", async () => {
    vi.spyOn(dns, "resolveNs").mockRejectedValue(coded("ENOTFOUND"));

    expect(await freshDns.resolveTxt("_dmarc.other.test")).toEqual([["cached"]]);
    expect(dns.resolveNs).not.toHaveBeenCalledWith("test");
  });

  it("asks the zone for MX and A records too", async () => {
    vi.spyOn(dns.Resolver.prototype, "resolveMx").mockResolvedValue([{ exchange: "mail.x.test", priority: 1 }]);
    vi.spyOn(dns.Resolver.prototype, "resolve4").mockResolvedValue(["198.51.100.7"]);

    expect(await freshDns.resolveMx("x.test")).toEqual([{ exchange: "mail.x.test", priority: 1 }]);
    expect(await freshDns.resolve4("mail.x.test")).toEqual(["198.51.100.7"]);
  });
});
