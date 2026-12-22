import { applyDecorators } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

export const PostfixConfigApi = () => applyDecorators(ApiTags("config"));

const settings = {
  bounceSenderLocal: "mailer-daemon",
  bounceSenderDomain: "example.com",
  delayWarningHours: 4,
  maximalQueueLifetimeDays: 3,
};

const relay = {
  provider: "custom",
  host: "smtp-relay.example.net",
  port: 587,
  username: "account@example.com",
  spf: "include:spf.example.net",
};

const view = {
  settings,
  outbound: { mode: "relay", relays: [{ id: "4f1c9a2b7d3e8a60", ...relay, hasSecret: true }], dmarcReports: false },
  version: 2,
  hostname: "mail.example.com",
  domains: ["example.com", "example.org"],
  status: {
    state: "applied",
    appliedVersion: 2,
    appliedAt: "2026-09-29T10:00:00Z",
    checkedAt: "2026-09-29T10:00:00Z",
    error: null,
    outboundMode: "relay",
  },
};

const RootOnly = () =>
  applyDecorators(
    ApiResponse({ status: 401, description: "No valid access token" }),
    ApiResponse({ status: 403, description: "Authenticated but not a root account" })
  );

export const GetPostfixConfigDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: "Read the Postfix settings managed from here, and whether Postfix has applied them",
      description:
        "`settings` holds only the allowed settings. `bounceSenderDomain` empty keeps the default sender, mailer-daemon at `hostname`. " +
        "`domains` are the active hosted domains the sender may use. `outbound.mode` is `local` (the default: Postfix delivers every " +
        "message to the recipient's server itself) or `relay` (the mail of the hosted domains goes through `outbound.relays`, tried in " +
        "order). A relay's key is never returned, `hasSecret` only tells that one is stored. `version` grows with every change. " +
        "`status.state` is `applied` when Postfix runs this version, `pending` while it has not read it yet, `error` when it refused it " +
        "(then `status.error` holds why and the previous version stays in force) and `unknown` when Postfix has never reported. " +
        "`status.outboundMode` is the outbound mode Postfix runs with, read from its own configuration whatever the version stored " +
        "here: `local`, `relay`, or null when its image predates 2.1.",
    }),
    ApiResponse({ status: 200, schema: { example: view } }),
    RootOnly()
  );

export const UpdatePostfixConfigDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: "Update the Postfix settings managed from here",
      description:
        "The four bounce and queue settings are required. `bounceSenderLocal` is 1 to 64 of `a-z 0-9 . _ -`; `bounceSenderDomain` is " +
        "empty or an active hosted domain; `delayWarningHours` is 0 (no warning) to 24 and must stay below " +
        "`maximalQueueLifetimeDays` (1 to 5) in hours. `outbound` is optional and left unchanged when absent. Its `mode` is `local` or " +
        "`relay`; `relay` needs at least one of the 5 `relays`. A relay has a `host`, a STARTTLS `port` (465 is refused), a `username` " +
        "without spaces or colon, a `secret` (its key or password) and the `spf` mechanism its provider asks the domains to publish. " +
        "Send back the `id` of a stored relay without `secret` to keep its key; a relay that moves to another host or port needs its key " +
        "again. Only mail whose sender is a hosted domain goes through the relays; bounces and messages forwarded from an outside sender " +
        "keep going out directly. `dmarcReports`, optional and kept when absent, is the switch of the DMARC report settings that sends " +
        "the aggregate reports (`sendingEnabled` of `/dmarc/settings`), shown again here since in relay mode each report goes out " +
        "through the relays and counts against their quota; changing it alone makes no new Postfix version. " +
        "Postfix revalidates the whole set, applies it all or nothing and reloads without dropping a connection. " +
        "Recorded in the activity journal when something changed, the relays by their server only.",
    }),
    ApiBody({
      schema: {
        example: { ...settings, outbound: { mode: "relay", relays: [{ ...relay, secret: "relay-key" }], dmarcReports: false } },
      },
    }),
    ApiResponse({ status: 200, schema: { example: view } }),
    ApiResponse({
      status: 400,
      description:
        "A value is out of its allowed range, the domain is not an active hosted domain, or a relay has no key " +
        "(`postfix.relaySecretMissing`)",
    }),
    RootOnly()
  );

export const TestRelayDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: "Sign in to a relay the way Postfix will, without sending anything",
      description:
        "Connects to `host`:`port`, requires STARTTLS and signs in with `username` and `secret`. Without `secret`, the key stored for " +
        "the relay `id` is used, as long as it still points at the same host and port. `ok` false carries the relay's own answer in " +
        "`error`. Nothing is saved.",
    }),
    ApiBody({ schema: { example: { id: "4f1c9a2b7d3e8a60", host: relay.host, port: relay.port, username: relay.username } } }),
    ApiResponse({ status: 200, schema: { example: { ok: false, error: "Invalid login: 535 5.7.8 Authentication failed" } } }),
    ApiResponse({ status: 400, description: "A value is out of its allowed range, or no key is stored for that relay" }),
    RootOnly()
  );

export const RelaySpfDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: "Read the SPF record of every active hosted domain against the relays' mechanisms",
      description:
        "Looks up the TXT records of each active hosted domain and tells, mechanism by mechanism, whether the published SPF record " +
        "authorizes it. `recommended` is the record to publish instead: the server's own `mx` and addresses stay in it, so going back " +
        "to local delivery needs no DNS change, and the third-party terms already there are kept. `covered` is true when every " +
        "mechanism is present. `multiple` flags a domain publishing more than one SPF record, which receivers treat as an error. " +
        "Nothing is saved.",
    }),
    ApiBody({ schema: { example: { mechanisms: ["include:spf.example.net"] } } }),
    ApiResponse({
      status: 200,
      schema: {
        example: {
          mailHost: "mail.example.com",
          ips: ["203.0.113.10"],
          domains: [
            {
              domain: "example.com",
              published: "v=spf1 mx -all",
              multiple: false,
              recommended: "v=spf1 mx ip4:203.0.113.10 include:spf.example.net -all",
              relays: [{ spf: "include:spf.example.net", present: false }],
              covered: false,
              error: null,
            },
          ],
        },
      },
    }),
    ApiResponse({ status: 400, description: "No mechanism, more than five, or one that is not an SPF mechanism" }),
    RootOnly()
  );
