import { describe, it, expect, vi, beforeEach } from "vitest";
import * as relayUtils from "~/utils/postfixRelay";

for (const [name, value] of Object.entries(relayUtils)) vi.stubGlobal(name, value);

let call: ReturnType<typeof vi.fn>;

beforeEach(() => {
  call = vi.fn();
  vi.stubGlobal("useApi", () => ({ call }));
  vi.stubGlobal("useApiError", () => ({ apiErrorMessage: (err: unknown) => String(err) }));
});

const { usePostfixOutbound } = await import("~/composables/usePostfixOutbound");

const STORED: RelayView = {
  id: "a1b2c3d4e5f60718",
  provider: "brevo",
  host: "smtp-relay.brevo.com",
  port: 587,
  username: "8a1b2c001@smtp-brevo.com",
  spf: "include:spf.brevo.com",
  hasSecret: true,
};

describe("usePostfixOutbound", () => {
  it("starts in local mode, and switching to relay mode offers a Brevo relay to fill in", () => {
    const outbound = usePostfixOutbound();
    expect(outbound.mode.value).toBe("local");
    expect(outbound.valid.value).toBe(true);
    outbound.setMode("relay");
    expect(outbound.relays.value).toHaveLength(1);
    expect(outbound.relays.value[0]).toMatchObject({ provider: "brevo", ...RELAY_PRESETS.brevo });
    expect(outbound.valid.value).toBe(false);
    const errors = outbound.errors.value[outbound.relays.value[0]!.uid];
    expect(errors).toMatchObject({
      username: "config.postfix.outbound.usernameInvalid",
      secret: "config.postfix.outbound.secretRequired",
    });
    expect(errors?.host).toBeUndefined();
  });

  it("keeps a stored key while the relay points at the same server, and drops it otherwise", () => {
    const outbound = usePostfixOutbound();
    outbound.fill({ mode: "relay", relays: [STORED], dmarcReports: false });
    const [relay] = outbound.relays.value;
    expect(outbound.keyKept(relay!)).toBe(true);
    expect(outbound.valid.value).toBe(true);
    expect(outbound.body()).toEqual({
      mode: "relay",
      relays: [
        {
          id: STORED.id,
          provider: "brevo",
          host: "smtp-relay.brevo.com",
          port: 587,
          username: STORED.username,
          spf: "include:spf.brevo.com",
        },
      ],
      dmarcReports: false,
    });
    relay!.port = 2525;
    expect(outbound.keyKept(relay!)).toBe(false);
    expect(outbound.errors.value[relay!.uid]?.secret).toBe("config.postfix.outbound.secretDropped");
    relay!.secret = "xsmtpsib-key";
    expect(outbound.valid.value).toBe(true);
    expect(outbound.body().relays[0]).toMatchObject({ port: 2525, secret: "xsmtpsib-key" });
  });

  it("refuses what postfix could not use", () => {
    const outbound = usePostfixOutbound();
    outbound.setMode("relay");
    const [relay] = outbound.relays.value;
    outbound.setProvider(relay!, "custom");
    Object.assign(relay!, { host: "smtp.example.net", username: "user", secret: "key" });
    const cases: { patch: Partial<RelayForm>; field: "host" | "port" | "username" | "secret" | "spf"; error: string }[] = [
      { patch: { port: 465 }, field: "port", error: "config.postfix.outbound.port465" },
      { patch: { port: 0 }, field: "port", error: "config.postfix.outbound.portRange" },
      { patch: { host: "not a host" }, field: "host", error: "config.postfix.outbound.hostInvalid" },
      { patch: { username: "user:name" }, field: "username", error: "config.postfix.outbound.usernameInvalid" },
      { patch: { secret: " key" }, field: "secret", error: "config.postfix.outbound.secretInvalid" },
      { patch: { spf: "spf.example.net" }, field: "spf", error: "config.postfix.outbound.spfInvalid" },
    ];
    relay!.spf = "include:spf.example.net";
    for (const { patch, field, error } of cases) {
      const before = { ...relay! };
      Object.assign(relay!, patch);
      expect(outbound.errors.value[relay!.uid]?.[field], JSON.stringify(patch)).toBe(error);
      Object.assign(relay!, before);
    }
    expect(outbound.valid.value).toBe(true);
    outbound.add();
    Object.assign(outbound.relays.value[1]!, { host: "SMTP.example.net", username: "u", secret: "k", spf: "a:x.example.net" });
    expect(outbound.errors.value[outbound.relays.value[1]!.uid]?.host).toBe("config.postfix.outbound.duplicate");
  });

  it("fills in each provider's server, and takes a username only that provider uses along with it", () => {
    const outbound = usePostfixOutbound();
    outbound.setMode("relay");
    const [relay] = outbound.relays.value;
    relay!.username = "8a1b2c001@smtp-brevo.com";
    outbound.setProvider(relay!, "sendgrid");
    expect(relay).toMatchObject({ provider: "sendgrid", ...RELAY_PRESETS.sendgrid, username: "apikey" });
    outbound.setProvider(relay!, "ses");
    expect(relay).toMatchObject({
      provider: "ses",
      host: "email-smtp.eu-west-3.amazonaws.com",
      spf: "include:amazonses.com",
      username: "",
    });
    relay!.username = "AKIAEXAMPLE";
    relay!.host = "email-smtp.us-east-1.amazonaws.com";
    outbound.setProvider(relay!, "custom");
    expect(relay).toMatchObject({ provider: "custom", host: "email-smtp.us-east-1.amazonaws.com", username: "AKIAEXAMPLE" });
    outbound.setProvider(relay!, "elastic-email");
    expect(relay).toMatchObject({ port: 2525, username: "AKIAEXAMPLE" });
    expect(outbound.providers.value).toEqual(["elastic-email"]);
    outbound.add();
    expect(outbound.providers.value).toEqual(["elastic-email", "custom"]);
  });

  it("knows the server, the SPF mechanism and the guide of every provider", () => {
    for (const provider of RELAY_PROVIDERS) {
      const preset = RELAY_PRESETS[provider];
      if (provider === "custom") {
        expect(RELAY_GUIDES[provider]).toBeNull();
        continue;
      }
      expect(RELAY_HOST.test(preset.host), provider).toBe(true);
      expect(RELAY_SPF.test(preset.spf), provider).toBe(true);
      expect(preset.port, provider).not.toBe(RELAY_IMPLICIT_TLS_PORT);
      expect(RELAY_GUIDES[provider], provider).toMatch(/^https:\/\//);
    }
  });

  it("orders the relays, five at most", () => {
    const outbound = usePostfixOutbound();
    outbound.setMode("relay");
    for (let i = 0; i < 10; i += 1) outbound.add();
    expect(outbound.relays.value).toHaveLength(MAX_RELAYS);
    const [first, second] = outbound.relays.value;
    outbound.move(0, 1);
    expect(outbound.relays.value.slice(0, 2)).toEqual([second, first]);
    outbound.move(0, -1);
    expect(outbound.relays.value[0]).toBe(second);
    outbound.remove(0);
    expect(outbound.relays.value[0]).toBe(first);
  });

  it("in local mode, sends back the stored relays untouched, or none once forgotten", () => {
    const outbound = usePostfixOutbound();
    outbound.fill({ mode: "relay", relays: [STORED], dmarcReports: false });
    outbound.relays.value[0]!.host = "edited.example.net";
    outbound.setMode("local");
    expect(outbound.valid.value).toBe(true);
    expect(outbound.body()).toEqual({
      mode: "local",
      relays: [
        {
          id: STORED.id,
          provider: "brevo",
          host: "smtp-relay.brevo.com",
          port: 587,
          username: STORED.username,
          spf: "include:spf.brevo.com",
        },
      ],
      dmarcReports: false,
    });
    outbound.forget();
    expect(outbound.body()).toEqual({ mode: "local", relays: [], dmarcReports: false });
  });

  it("sends the DMARC reports choice in both modes, and goes back to keeping them off the relays on reset", () => {
    const outbound = usePostfixOutbound();
    outbound.fill({ mode: "relay", relays: [STORED], dmarcReports: true });
    expect(outbound.dmarcReports.value).toBe(true);
    expect(outbound.body()).toMatchObject({ mode: "relay", dmarcReports: true });
    outbound.setMode("local");
    expect(outbound.body()).toMatchObject({ mode: "local", dmarcReports: true });
    outbound.reset();
    expect(outbound.dmarcReports.value).toBe(false);
    expect(outbound.body()).toMatchObject({ mode: "local", dmarcReports: false });
  });

  it("tests a relay with its stored key, and shows the verdict only for the values tested", async () => {
    const outbound = usePostfixOutbound();
    outbound.fill({ mode: "relay", relays: [STORED], dmarcReports: false });
    const [relay] = outbound.relays.value;
    call.mockResolvedValue({ ok: false, error: "535 5.7.8 Authentication failed" });
    await outbound.test(relay!);
    expect(call).toHaveBeenCalledWith("/config/postfix/relay-test", {
      method: "POST",
      body: { id: STORED.id, host: "smtp-relay.brevo.com", port: 587, username: STORED.username },
    });
    expect(outbound.verdictOf(relay!)).toEqual({ ok: false, error: "535 5.7.8 Authentication failed" });
    relay!.secret = "new-key";
    expect(outbound.verdictOf(relay!)).toBeNull();
    call.mockResolvedValue({ ok: true, error: null });
    await outbound.test(relay!);
    expect(call).toHaveBeenLastCalledWith("/config/postfix/relay-test", {
      method: "POST",
      body: { id: STORED.id, host: "smtp-relay.brevo.com", port: 587, username: STORED.username, secret: "new-key" },
    });
    expect(outbound.verdictOf(relay!)).toEqual({ ok: true, error: null });
  });
});
