import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";

let call: ReturnType<typeof vi.fn>;

beforeEach(() => {
  call = vi.fn();
  vi.stubGlobal("useApi", () => ({ call }));
});

const { spfStateOf, spfStateOk, spfParamsOf, useDomainSpfRecord } = await import("~/composables/useDomainSpfRecord");

const record = (overrides: Partial<SpfRecord> = {}): SpfRecord => ({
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
  ...overrides,
});

const RELAYS = [
  { host: "smtp-relay.example.net", spf: "include:spf.example.net", present: true },
  { host: "backup.example.org", spf: "ip4:198.51.100.0/24", present: false },
];

describe("spfStateOf", () => {
  it("says missing, then several records, then whether the server is covered", () => {
    expect(spfStateOf(record({ published: null, multiple: true }))).toBe("missing");
    expect(spfStateOf(record({ multiple: true }))).toBe("multiple");
    expect(spfStateOf(record({ covered: false }))).toBe("notCovered");
    expect(spfStateOf(record())).toBe("ok");
  });

  it("in relay mode, says whether every relay is in the published record", () => {
    expect(spfStateOf(record({ outboundMode: "relay", relays: RELAYS, covered: false }))).toBe("relayMissing");
    expect(spfStateOf(record({ outboundMode: "relay", relays: RELAYS, covered: true }))).toBe("relayOk");
    expect(spfStateOf(record({ outboundMode: "relay", relays: RELAYS, published: null }))).toBe("missing");
    expect(spfStateOk("relayOk")).toBe(true);
    expect(spfStateOk("relayMissing")).toBe(false);
  });

  it("names the server's addresses and the relays the record still lacks", () => {
    expect(spfParamsOf(record({ ips: ["203.0.113.10", "203.0.113.11"], relays: RELAYS }))).toEqual({
      ips: "203.0.113.10, 203.0.113.11",
      missing: "ip4:198.51.100.0/24",
    });
  });
});

describe("useDomainSpfRecord", () => {
  it("reads the record of the domain under a key of its own, and nothing without a domain", async () => {
    const asyncData = vi.fn<(key: () => string, handler: () => Promise<unknown>, options: { server: boolean }) => void>();
    vi.stubGlobal("useAsyncData", asyncData);
    const id = ref<number | null>(4);
    useDomainSpfRecord(() => id.value);
    const [key, handler, options] = asyncData.mock.calls[0]!;
    call.mockResolvedValue(record());
    expect(key()).toBe("domain-spf-record-4");
    await expect(handler()).resolves.toMatchObject({ covered: true });
    expect(call).toHaveBeenCalledWith("/domains/4/spf-record");
    expect(options.server).toBe(false);
    id.value = null;
    expect(key()).toBe("domain-spf-record-none");
    await expect(handler()).resolves.toBeNull();
    expect(call).toHaveBeenCalledTimes(1);
  });
});
