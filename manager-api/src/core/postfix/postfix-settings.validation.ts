import { z } from "zod";

const HOSTNAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

const postfixSettingsShape = z.object({
  bounceSenderLocal: z
    .string()
    .max(64)
    .regex(/^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/)
    .refine((v) => !v.includes(".."), "Two dots in a row are not allowed"),
  bounceSenderDomain: z.union([z.literal(""), z.string().max(253).regex(HOSTNAME)]),
  delayWarningHours: z.number().int().min(0).max(24),
  maximalQueueLifetimeDays: z.number().int().min(1).max(5),
});

type PostfixSettingsShape = z.infer<typeof postfixSettingsShape>;

const delayBeforeGiveUp = (v: PostfixSettingsShape, ctx: z.RefinementCtx) => {
  if (v.delayWarningHours >= v.maximalQueueLifetimeDays * 24) {
    ctx.addIssue({
      code: "custom",
      path: ["delayWarningHours"],
      message: "The delay warning must come before the message is given up",
    });
  }
};

export const postfixSettingsSchema = postfixSettingsShape.strict().superRefine(delayBeforeGiveUp);

export type PostfixSettingsDto = z.infer<typeof postfixSettingsSchema>;

export const OUTBOUND_MODES = ["local", "relay"] as const;
export type OutboundMode = (typeof OUTBOUND_MODES)[number];

export const RELAY_PROVIDERS = [
  "brevo",
  "ses",
  "scaleway",
  "mailgun-eu",
  "mailgun",
  "sendgrid",
  "postmark",
  "mailjet",
  "sparkpost-eu",
  "sparkpost",
  "smtp2go",
  "elastic-email",
  "mandrill",
  "google-workspace",
  "custom",
] as const;
export type RelayProvider = (typeof RELAY_PROVIDERS)[number];

export const MAX_RELAYS = 5;

const relayHost = z.string().max(253).regex(HOSTNAME);

// Implicit TLS (465) is set per postfix transport, not per relay: STARTTLS only.
const relayPort = z
  .number()
  .int()
  .min(1)
  .max(65535)
  .refine((port) => port !== 465, "Port 465 is not supported, use 587 or 2525 (STARTTLS)");

// Postfix splits `username:key` at the first colon.
const relayUsername = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^\s:\p{Cc}]+$/u);

const relaySecret = z
  .string()
  .min(1)
  .max(512)
  .regex(/^\S(.*\S)?$/u)
  .refine((v) => !/\p{Cc}/u.test(v), "Control characters are not allowed");

const relaySpf = z
  .string()
  .max(255)
  .regex(/^(include|a|mx|ip4|ip6|exists):\S+$/i);

const relayId = z.string().regex(/^[a-z0-9]{8,32}$/);

export const relayInputSchema = z
  .object({
    id: relayId.optional(),
    provider: z.enum(RELAY_PROVIDERS),
    host: relayHost,
    port: relayPort,
    username: relayUsername,
    // Left out to keep the key already stored for this relay.
    secret: relaySecret.optional(),
    spf: relaySpf,
  })
  .strict();

export type RelayInputDto = z.infer<typeof relayInputSchema>;

export const outboundSchema = z
  .object({
    mode: z.enum(OUTBOUND_MODES),
    relays: z.array(relayInputSchema).max(MAX_RELAYS),
    // Left out by a client that does not know it: the stored choice stays.
    dmarcReports: z.boolean().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.mode === "relay" && v.relays.length === 0) {
      ctx.addIssue({ code: "custom", path: ["relays"], message: "Relay mode needs at least one relay" });
    }
    const seen = new Set<string>();
    v.relays.forEach((relay, index) => {
      const key = `${relay.host}:${relay.port}`;
      if (seen.has(key)) {
        ctx.addIssue({ code: "custom", path: ["relays", index, "host"], message: "The same relay is listed twice" });
      }
      seen.add(key);
    });
  });

export type OutboundDto = z.infer<typeof outboundSchema>;

// Optional, so that a 2.0 client keeps working.
export const postfixUpdateSchema = postfixSettingsShape
  .extend({ outbound: outboundSchema.optional() })
  .strict()
  .superRefine(delayBeforeGiveUp);

export type PostfixUpdateDto = z.infer<typeof postfixUpdateSchema>;

export const relayTestSchema = z
  .object({
    id: relayId.optional(),
    host: relayHost,
    port: relayPort,
    username: relayUsername,
    secret: relaySecret.optional(),
  })
  .strict();

export type RelayTestDto = z.infer<typeof relayTestSchema>;

export const relaySpfCheckSchema = z.object({ mechanisms: z.array(relaySpf).min(1).max(MAX_RELAYS) }).strict();

export type RelaySpfCheckDto = z.infer<typeof relaySpfCheckSchema>;
