import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import { HttpStatus } from "@nestjs/common";
import { PostfixConfigController } from "../../src/api/config/postfix-config.controller";
import { ActivityLogService } from "../../src/core/activity/activity-log.service";
import { RootGuard } from "../../src/core/auth/root.guard";
import { ApiError } from "../../src/core/common/api-error";
import { PostfixSettingsService } from "../../src/core/postfix/postfix-settings.service";
import { SpfRecordService } from "../../src/api/domains/spf-record/spf-record.service";
import { buildHarness, ROOT, USER, type Harness } from "../helpers/e2e";

const base = "/api/v1/config/postfix";
const RELAY_TEST = { host: "smtp-relay.example.net", port: 587, username: "account@example.com", secret: "relay-key" };
const SETTINGS = {
  bounceSenderLocal: "mailer-daemon",
  bounceSenderDomain: "example.com",
  delayWarningHours: 4,
  maximalQueueLifetimeDays: 3,
};
const RELAY = {
  provider: "brevo",
  host: "smtp-relay.example.net",
  port: 587,
  username: "account@example.com",
  secret: "relay-key",
  spf: "include:spf.example.net",
};
const OUTBOUND = { mode: "relay", relays: [RELAY] };
const PLAN = { mailHost: "mail.example.com", ips: ["203.0.113.10"], domains: [] };
const VIEW = {
  settings: SETTINGS,
  outbound: { mode: "local", relays: [] },
  version: 1,
  hostname: "mail.example.com",
  domains: ["example.com"],
  status: { state: "applied", appliedVersion: 1, appliedAt: null, checkedAt: null, error: null },
};

describe("PostfixConfigController (e2e: root-only /config namespace)", () => {
  let h: Harness;
  const postfix = { get: vi.fn(), update: vi.fn(), testRelay: vi.fn(), hostedDomains: vi.fn() };
  const spf = { relayPlan: vi.fn() };
  const activity = { record: vi.fn() };

  beforeAll(async () => {
    h = await buildHarness({
      controllers: [PostfixConfigController],
      providers: [
        RootGuard,
        { provide: PostfixSettingsService, useValue: postfix },
        { provide: SpfRecordService, useValue: spf },
        { provide: ActivityLogService, useValue: activity },
      ],
    });
  });
  afterAll(() => h.close());
  beforeEach(() => {
    h.cpg.reset();
    postfix.get.mockReset().mockResolvedValue(VIEW);
    postfix.update.mockReset().mockResolvedValue({ view: VIEW, changed: ["bounceSenderDomain"] });
    postfix.testRelay.mockReset().mockResolvedValue({ ok: true, error: null });
    postfix.hostedDomains.mockReset().mockResolvedValue(["example.com", "example.org"]);
    spf.relayPlan.mockReset().mockResolvedValue(PLAN);
    activity.record.mockReset().mockResolvedValue(undefined);
  });

  const api = () => request(h.app.getHttpServer());
  const root = () => `Bearer ${h.token(ROOT)}`;
  const user = () => `Bearer ${h.token(USER)}`;
  const attach = (t: request.Test, auth?: string) => (auth ? t.set("Authorization", auth) : t);
  const put = (body: Record<string, unknown>) => api().put(base).set("Authorization", root()).send(body);

  const routes: { name: string; send: (auth?: string) => request.Test }[] = [
    { name: "GET", send: (a) => attach(api().get(base), a) },
    { name: "PUT", send: (a) => attach(api().put(base).send(SETTINGS), a) },
    { name: "POST relay-test", send: (a) => attach(api().post(`${base}/relay-test`).send(RELAY_TEST), a) },
    {
      name: "POST relay-spf",
      send: (a) =>
        attach(
          api()
            .post(`${base}/relay-spf`)
            .send({ mechanisms: ["include:spf.example.net"] }),
          a
        ),
    },
  ];

  describe("root-only guard", () => {
    for (const r of routes) {
      it(`401 without a token -- ${r.name}`, async () => {
        await r.send().expect(401);
      });
      it(`403 for a non-root account -- ${r.name}`, async () => {
        await r.send(user()).expect(403);
        expect(postfix.get).not.toHaveBeenCalled();
        expect(postfix.update).not.toHaveBeenCalled();
        expect(postfix.testRelay).not.toHaveBeenCalled();
        expect(spf.relayPlan).not.toHaveBeenCalled();
      });
    }
  });

  describe("as root", () => {
    it("GET returns the settings and their apply status", async () => {
      const res = await api().get(base).set("Authorization", root()).expect(200);
      expect(res.body).toEqual(VIEW);
    });

    it("PUT updates them and records the change", async () => {
      await put(SETTINGS).expect(200);
      expect(postfix.update).toHaveBeenCalledWith(SETTINGS);
      expect(activity.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "postfix.settings-updated",
          details: expect.objectContaining({ fields: ["bounceSenderDomain"] }),
        })
      );
    });

    it("PUT takes the outbound settings, and journals the relays by their server only", async () => {
      const view = {
        ...VIEW,
        outbound: { mode: "relay", relays: [{ id: "4f1c9a2b7d3e8a60", ...RELAY, secret: undefined, hasSecret: true }] },
      };
      postfix.update.mockResolvedValue({ view, changed: ["outbound"] });
      const res = await put({ ...SETTINGS, outbound: OUTBOUND }).expect(200);
      expect(postfix.update).toHaveBeenCalledWith({ ...SETTINGS, outbound: OUTBOUND });
      const details = activity.record.mock.calls[0]?.[0]?.details;
      expect(details).toMatchObject({ fields: ["outbound"], outboundMode: "relay", relays: ["smtp-relay.example.net:587"] });
      expect(JSON.stringify(activity.record.mock.calls)).not.toContain("relay-key");
      expect(JSON.stringify(res.body)).not.toContain("relay-key");
    });

    it("PUT keeps a stored key when the relay comes back with its id and no secret", async () => {
      const { secret: _secret, ...kept } = RELAY;
      await put({ ...SETTINGS, outbound: { mode: "relay", relays: [{ ...kept, id: "4f1c9a2b7d3e8a60" }] } }).expect(200);
      expect(postfix.update).toHaveBeenCalled();
    });

    it("PUT relays a missing relay key as a 400", async () => {
      postfix.update.mockRejectedValue(
        new ApiError(HttpStatus.BAD_REQUEST, "postfix.relaySecretMissing", "No key is stored for smtp-relay.example.net", {
          host: "smtp-relay.example.net",
        })
      );
      const res = await put({ ...SETTINGS, outbound: OUTBOUND }).expect(400);
      expect(res.body.code).toBe("postfix.relaySecretMissing");
    });

    it("POST relay-test answers what the relay said, and saves nothing", async () => {
      postfix.testRelay.mockResolvedValue({ ok: false, error: "Invalid login: 535 Authentication failed" });
      const res = await api().post(`${base}/relay-test`).set("Authorization", root()).send(RELAY_TEST).expect(200);
      expect(res.body).toEqual({ ok: false, error: "Invalid login: 535 Authentication failed" });
      expect(postfix.testRelay).toHaveBeenCalledWith(RELAY_TEST);
      expect(postfix.update).not.toHaveBeenCalled();
      expect(activity.record).not.toHaveBeenCalled();
    });

    it("POST relay-test refuses port 465 and an unknown field", async () => {
      await api()
        .post(`${base}/relay-test`)
        .set("Authorization", root())
        .send({ ...RELAY_TEST, port: 465 })
        .expect(400);
      await api()
        .post(`${base}/relay-test`)
        .set("Authorization", root())
        .send({ ...RELAY_TEST, spf: "include:x.test" })
        .expect(400);
      expect(postfix.testRelay).not.toHaveBeenCalled();
    });

    it("POST relay-spf reads the SPF record of every active hosted domain, and saves nothing", async () => {
      const res = await api()
        .post(`${base}/relay-spf`)
        .set("Authorization", root())
        .send({ mechanisms: ["include:spf.example.net"] })
        .expect(200);
      expect(res.body).toEqual(PLAN);
      expect(spf.relayPlan).toHaveBeenCalledWith(["example.com", "example.org"], ["include:spf.example.net"]);
      expect(postfix.update).not.toHaveBeenCalled();
      expect(activity.record).not.toHaveBeenCalled();
    });

    it("POST relay-spf refuses no mechanism, six of them, and a term that is not one", async () => {
      const send = (body: Record<string, unknown>) =>
        api().post(`${base}/relay-spf`).set("Authorization", root()).send(body).expect(400);
      await send({ mechanisms: [] });
      await send({ mechanisms: Array.from({ length: 6 }, (_, i) => `include:spf${i}.example.net`) });
      await send({ mechanisms: ["-all"] });
      await send({ mechanisms: ["include:spf.example.net"], domains: ["example.com"] });
      expect(spf.relayPlan).not.toHaveBeenCalled();
    });

    it("PUT with nothing changed records nothing", async () => {
      postfix.update.mockResolvedValue({ view: VIEW, changed: [] });
      await put(SETTINGS).expect(200);
      expect(activity.record).not.toHaveBeenCalled();
    });

    it("PUT relays a domain that is not hosted here as a 400", async () => {
      postfix.update.mockRejectedValue(
        new ApiError(
          HttpStatus.BAD_REQUEST,
          "postfix.domainNotHosted",
          "microsoft.com is not an active domain hosted on this server",
          {
            domain: "microsoft.com",
          }
        )
      );
      const res = await put({ ...SETTINGS, bounceSenderDomain: "microsoft.com" }).expect(400);
      expect(res.body.code).toBe("postfix.domainNotHosted");
    });
  });

  describe("validation (400)", () => {
    const invalid: [string, Record<string, unknown>][] = [
      ["an uppercase local part", { ...SETTINGS, bounceSenderLocal: "MAILER-DAEMON" }],
      ["a local part with a space", { ...SETTINGS, bounceSenderLocal: "mailer daemon" }],
      ["a local part starting with a dot", { ...SETTINGS, bounceSenderLocal: ".mailer" }],
      ["a local part with two dots in a row", { ...SETTINGS, bounceSenderLocal: "mailer..daemon" }],
      ["a local part over 64 characters", { ...SETTINGS, bounceSenderLocal: "a".repeat(65) }],
      ["a domain that is not a domain", { ...SETTINGS, bounceSenderDomain: "not a domain" }],
      ["a domain without a dot", { ...SETTINGS, bounceSenderDomain: "localhost" }],
      ["a bounce language, English being the only text", { ...SETTINGS, bounceLanguage: "fr" }],
      ["a delay warning over 24 hours", { ...SETTINGS, delayWarningHours: 25 }],
      ["a negative delay warning", { ...SETTINGS, delayWarningHours: -1 }],
      ["a fractional delay warning", { ...SETTINGS, delayWarningHours: 1.5 }],
      ["a queue lifetime of 0 days", { ...SETTINGS, maximalQueueLifetimeDays: 0 }],
      ["a queue lifetime over 5 days", { ...SETTINGS, maximalQueueLifetimeDays: 6 }],
      ["a delay warning not before the give-up", { ...SETTINGS, delayWarningHours: 24, maximalQueueLifetimeDays: 1 }],
      ["a missing field", { ...SETTINGS, delayWarningHours: undefined }],
      ["a free Postfix parameter", { ...SETTINGS, myhostname: "evil.example.com" }],
      ["an unknown outbound mode", { ...SETTINGS, outbound: { ...OUTBOUND, mode: "smarthost" } }],
      ["relay mode without any relay", { ...SETTINGS, outbound: { mode: "relay", relays: [] } }],
      [
        "six relays",
        { ...SETTINGS, outbound: { mode: "relay", relays: Array.from({ length: 6 }, (_, i) => ({ ...RELAY, port: 2520 + i })) } },
      ],
      ["the same relay twice", { ...SETTINGS, outbound: { mode: "relay", relays: [RELAY, RELAY] } }],
      ["a relay on port 465", { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, port: 465 }] } }],
      [
        "a relay host that is not a host",
        { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, host: "smtp relay" }] } },
      ],
      ["a relay username with a colon", { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, username: "a:b" }] } }],
      [
        "a relay key with a line break",
        { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, secret: "key\nmore" }] } },
      ],
      ["a relay key with a trailing space", { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, secret: "key " }] } }],
      [
        "an SPF that is not a mechanism",
        { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, spf: "v=spf1 -all" }] } },
      ],
      ["an unknown relay provider", { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, provider: "acme" }] } }],
      ["a free field on a relay", { ...SETTINGS, outbound: { mode: "relay", relays: [{ ...RELAY, tls: "none" }] } }],
    ];
    for (const [name, body] of invalid) {
      it(`rejects ${name}`, async () => {
        await put(body).expect(400);
        expect(postfix.update).not.toHaveBeenCalled();
      });
    }

    it("accepts an empty domain, the default sender", async () => {
      await put({ ...SETTINGS, bounceSenderDomain: "" }).expect(200);
    });

    it("accepts local mode with no relay, and a body without outbound settings as a 2.0 client sends it", async () => {
      await put({ ...SETTINGS, outbound: { mode: "local", relays: [] } }).expect(200);
      await put(SETTINGS).expect(200);
      expect(postfix.update).toHaveBeenLastCalledWith(SETTINGS);
    });
  });
});
