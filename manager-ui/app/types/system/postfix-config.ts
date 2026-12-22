export interface PostfixSettings {
  bounceSenderLocal: string;
  bounceSenderDomain: string;
  delayWarningHours: number;
  maximalQueueLifetimeDays: number;
}

export type PostfixApplyState = "applied" | "pending" | "error" | "unknown";

export interface PostfixApplyStatus {
  state: PostfixApplyState;
  appliedVersion: number | null;
  appliedAt: string | null;
  checkedAt: string | null;
  error: string | null;
  outboundMode: OutboundMode | null;
}

export type OutboundMode = "local" | "relay";
export type RelayProvider =
  | "brevo"
  | "ses"
  | "scaleway"
  | "mailgun-eu"
  | "mailgun"
  | "sendgrid"
  | "postmark"
  | "mailjet"
  | "sparkpost-eu"
  | "sparkpost"
  | "smtp2go"
  | "elastic-email"
  | "mandrill"
  | "google-workspace"
  | "custom";

export interface RelayView {
  id: string;
  provider: RelayProvider;
  host: string;
  port: number;
  username: string;
  spf: string;
  hasSecret: boolean;
}

export interface OutboundView {
  mode: OutboundMode;
  relays: RelayView[];
  // The DMARC report settings' switch that sends the aggregate reports, shown again for relay mode.
  dmarcReports: boolean;
}

// `stored`: what the server holds. It drops the key once the host or the port changes.
export interface RelayForm {
  uid: string;
  id: string | null;
  provider: RelayProvider;
  host: string;
  port: number;
  username: string;
  secret: string;
  spf: string;
  stored: { host: string; port: number; hasSecret: boolean } | null;
}

export interface RelayVerdict {
  ok: boolean;
  error: string | null;
}

export interface RelaySpfDomain {
  domain: string;
  published: string | null;
  multiple: boolean;
  recommended: string;
  relays: { spf: string; present: boolean }[];
  covered: boolean;
  error: string | null;
}

export interface RelaySpfPlan {
  mailHost: string;
  ips: string[];
  domains: RelaySpfDomain[];
}

export interface PostfixSettingsView {
  settings: PostfixSettings;
  outbound: OutboundView;
  version: number;
  hostname: string;
  domains: string[];
  status: PostfixApplyStatus;
}
