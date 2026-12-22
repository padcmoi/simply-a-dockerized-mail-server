export const RELAY_PROVIDERS: RelayProvider[] = [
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
];

// `username` is set only where the provider fixes it for every account.
export const RELAY_PRESETS = {
  brevo: { host: "smtp-relay.brevo.com", port: 587, spf: "include:spf.brevo.com", username: "" },
  // The region of the host has to match the one of the SES account.
  ses: { host: "email-smtp.eu-west-3.amazonaws.com", port: 587, spf: "include:amazonses.com", username: "" },
  scaleway: { host: "smtp.tem.scaleway.com", port: 587, spf: "include:_spf.tem.scaleway.com", username: "" },
  "mailgun-eu": { host: "smtp.eu.mailgun.org", port: 587, spf: "include:eu.mailgun.org", username: "" },
  mailgun: { host: "smtp.mailgun.org", port: 587, spf: "include:mailgun.org", username: "" },
  sendgrid: { host: "smtp.sendgrid.net", port: 587, spf: "include:sendgrid.net", username: "apikey" },
  postmark: { host: "smtp.postmarkapp.com", port: 587, spf: "include:spf.mtasv.net", username: "" },
  mailjet: { host: "in-v3.mailjet.com", port: 587, spf: "include:spf.mailjet.com", username: "" },
  "sparkpost-eu": {
    host: "smtp.eu.sparkpostmail.com",
    port: 587,
    spf: "include:eu.sparkpostmail.com",
    username: "SMTP_Injection",
  },
  sparkpost: { host: "smtp.sparkpostmail.com", port: 587, spf: "include:sparkpostmail.com", username: "SMTP_Injection" },
  smtp2go: { host: "mail.smtp2go.com", port: 587, spf: "include:spf.smtp2go.com", username: "" },
  "elastic-email": { host: "smtp.elasticemail.com", port: 2525, spf: "include:_spf.elasticemail.com", username: "" },
  mandrill: { host: "smtp.mandrillapp.com", port: 587, spf: "include:spf.mandrillapp.com", username: "" },
  "google-workspace": { host: "smtp-relay.gmail.com", port: 587, spf: "include:_spf.google.com", username: "" },
  custom: { host: "", port: 587, spf: "", username: "" },
} satisfies Record<RelayProvider, { host: string; port: number; spf: string; username: string }>;

// The provider's own guide to authenticate a sending domain.
export const RELAY_GUIDES = {
  brevo: "https://help.brevo.com/hc/en-us/articles/12163873383186",
  ses: "https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html",
  scaleway: "https://www.scaleway.com/en/docs/transactional-email/how-to/configure-domain-with-transactional-email/",
  "mailgun-eu": "https://help.mailgun.com/hc/en-us/articles/32884700912923-Domain-Verification-Setup-Guide",
  mailgun: "https://help.mailgun.com/hc/en-us/articles/32884700912923-Domain-Verification-Setup-Guide",
  sendgrid: "https://www.twilio.com/docs/sendgrid/ui/account-and-settings/how-to-set-up-domain-authentication",
  postmark: "https://postmarkapp.com/support/article/1046-how-do-i-verify-a-domain",
  mailjet: "https://documentation.mailjet.com/hc/en-us/articles/360049641733",
  "sparkpost-eu": "https://support.sparkpost.com/docs/getting-started/setting-up-domains",
  sparkpost: "https://support.sparkpost.com/docs/getting-started/setting-up-domains",
  smtp2go: "https://support.smtp2go.com/hc/en-gb/articles/115004408567",
  "elastic-email": "https://help.elasticemail.com/en/articles/2281249-how-to-verify-your-domain",
  mandrill: "https://mailchimp.com/developer/transactional/docs/authentication-delivery/",
  "google-workspace": "https://support.google.com/a/answer/2956491",
  custom: null,
} satisfies Record<RelayProvider, string | null>;

// Rewriting links for click tracking breaks the server's own DKIM signature.
// Brevo is left out: its account settings cannot turn tracking off.
export const RELAY_TRACKS_LINKS: RelayProvider[] = [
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
  "custom",
];

export const MAX_RELAYS = 5;

// Same rules as the API.
export const RELAY_HOST = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
export const RELAY_USERNAME = /^[^\s:\p{Cc}]+$/u;
export const RELAY_SECRET = /^\S(.*\S)?$/u;
export const RELAY_SPF = /^(include|a|mx|ip4|ip6|exists):\S+$/i;
// Implicit TLS is set per postfix transport, not per relay: 587 or 2525 only.
export const RELAY_IMPLICIT_TLS_PORT = 465;
