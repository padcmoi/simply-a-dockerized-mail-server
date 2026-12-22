import { describe, it, expect, vi, beforeEach } from "vitest";

let call: ReturnType<typeof vi.fn>;

beforeEach(() => {
  call = vi.fn();
  vi.stubGlobal("useApi", () => ({ call }));
  vi.stubGlobal("useApiError", () => ({ apiErrorMessage: (err: unknown) => String(err) }));
  vi.stubGlobal("useDebounceFn", (fn: () => Promise<void>) => fn);
});

const { useRelaySpfPlan } = await import("~/composables/useRelaySpfPlan");

const domain = (name: string, covered: boolean, multiple = false) => ({
  domain: name,
  published: "v=spf1 mx -all",
  multiple,
  recommended: "v=spf1 mx include:spf.relay.test -all",
  relays: [{ spf: "include:spf.relay.test", present: covered }],
  covered,
  error: null,
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("useRelaySpfPlan", () => {
  it("reads the domains for the relays' mechanisms, and counts the ready ones", async () => {
    call.mockResolvedValue({
      mailHost: "mail.example.org",
      ips: [],
      domains: [domain("a.test", true), domain("b.test", false), domain("c.test", true, true)],
    });
    const mechanisms = ref(["include:spf.relay.test"]);
    const spf = useRelaySpfPlan(() => mechanisms.value);
    await flush();
    expect(call).toHaveBeenCalledWith("/config/postfix/relay-spf", {
      method: "POST",
      body: { mechanisms: ["include:spf.relay.test"] },
    });
    expect(spf.ready.value).toBe(1);
    expect(spf.loading.value).toBe(false);
  });

  it("asks nothing without a mechanism, and drops the previous answer", async () => {
    call.mockResolvedValue({ mailHost: "", ips: [], domains: [domain("a.test", true)] });
    const mechanisms = ref(["include:spf.relay.test"]);
    const spf = useRelaySpfPlan(() => mechanisms.value);
    await flush();
    expect(spf.plan.value).not.toBeNull();
    mechanisms.value = [];
    await flush();
    expect(call).toHaveBeenCalledTimes(1);
    expect(spf.plan.value).toBeNull();
  });

  it("keeps only the answer to the latest mechanisms", async () => {
    let answerFirst: (value: unknown) => void = () => {};
    call
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce({ mailHost: "", ips: [], domains: [domain("new.test", true)] });
    const mechanisms = ref(["include:old.test"]);
    const spf = useRelaySpfPlan(() => mechanisms.value);
    await flush();
    mechanisms.value = ["include:new.test"];
    await flush();
    answerFirst({ mailHost: "", ips: [], domains: [domain("old.test", false)] });
    await flush();
    expect(spf.plan.value?.domains.map((item) => item.domain)).toEqual(["new.test"]);
  });

  it("says why the DNS could not be read", async () => {
    call.mockRejectedValue("boom");
    const spf = useRelaySpfPlan(() => ["include:spf.relay.test"]);
    await flush();
    expect(spf.error.value).toBe("boom");
    expect(spf.loading.value).toBe(false);
  });
});
