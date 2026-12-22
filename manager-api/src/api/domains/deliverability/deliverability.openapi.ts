import { applyDecorators } from "@nestjs/common";
import { ApiOperation, ApiParam, ApiResponse, ApiSecurity, ApiTags } from "@nestjs/swagger";

export const DeliverabilityApi = () => applyDecorators(ApiTags("deliverability"), ApiSecurity("apiToken"));

export const RunDeliverabilityDocs = () =>
  applyDecorators(
    ApiParam({ name: "domainId", type: Number, example: 1, description: "Domain id" }),
    ApiOperation({
      summary: "The deliverability report of this domain",
      description:
        "Answers the report kept for this domain, and produces one only when there is none; `refresh=true` runs " +
        "every check again and replaces the kept report. A report is made of independent checks across four " +
        "sections (identity, dns, server, reputation), read from DNS, from the mail server's own SMTP port and from " +
        "the public blocklists, and mirrors docs/delivery/deliverability.md. A check answers `pass`, `warn` or " +
        "`fail`, with a stable `id` the interface translates and the raw evidence that was read. `outbound` says how " +
        "mail left the server when the report was produced: in `relay` mode the faults of the server's own sending " +
        "address are reported as `pass` with `params.relayMode`, since it only sends the bounces, and two rows are " +
        "added per relay, `relay-spf-<n>` (the domain's SPF grants it) and `relay-auth-<n>` (it accepts the account " +
        "it was given). `outboundChanged` is true when the mode or the relays changed since the report was produced.",
    }),
    ApiResponse({
      status: 200,
      description: "The report",
      schema: {
        example: {
          domain: "example.org",
          checkedAt: "2026-12-22T19:00:00.000Z",
          mxHost: "mail.example.org",
          mailIp: "203.0.113.10",
          probedFrom: "203.0.113.10",
          outbound: { mode: "relay", relays: ["smtp-relay.example.net:587"] },
          outboundChanged: false,
          counts: { pass: 22, warn: 3, fail: 1 },
          checks: [
            {
              id: "ptr-fcrdns",
              section: "identity",
              status: "pass",
              evidence: "vps-1.host.example -> -",
              params: { ip: "203.0.113.10", relayMode: 1 },
            },
            { id: "dkim-published", section: "dns", status: "fail", evidence: "dkim202601._domainkey.example.org" },
            {
              id: "relay-spf-1",
              section: "dns",
              status: "pass",
              evidence: "include:spf.example.net",
              params: { host: "smtp-relay.example.net", spf: "include:spf.example.net" },
            },
            {
              id: "relay-auth-1",
              section: "server",
              status: "pass",
              evidence: "smtp-relay.example.net:587",
              params: { host: "smtp-relay.example.net", port: 587 },
            },
          ],
        },
      },
    })
  );
