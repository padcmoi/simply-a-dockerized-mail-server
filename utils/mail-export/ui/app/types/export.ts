// The shapes the Python API answers, see api/server.py and api/jobs.py.

export type Security = "tls" | "starttls" | "none";
export type Provider = "microsoft" | "google";
export type SignInMode = "mailbox" | "organization";
export type ExportState = "queued" | "running" | "building" | "done" | "interrupted";

export interface Preset {
  id: string;
  name: string;
  host: string;
  port: number;
  security: Security;
  hint: "gmail" | "microsoft" | "app_password" | null;
  signIn?: Provider;
}

export interface SignInWays {
  mailbox: boolean;
  organization: boolean;
}

export interface PresetsAnswer {
  presets: Preset[];
  plainAllowed: boolean;
  signIn: Record<Provider, SignInWays>;
}

export interface ApiProblem {
  code: string;
  detail: string | null;
}

export interface MailboxSettings {
  host: string;
  port: number;
  security: Security;
  insecure: boolean;
  user: string;
}

export interface ExportJob {
  id: string;
  state: ExportState;
  source: MailboxSettings;
  signIn: string | null;
  progress: {
    folders: number;
    foldersDone: number;
    messages: number;
    messagesDone: number;
    bytes: number;
    folder: string | null;
  };
  error: ApiProblem | null;
  archive: { size: number; name: string } | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  expiresAt: string | null;
  position: number | null;
}

export interface ExportAnswer {
  export: ExportJob;
  token: string;
}

export interface AccountInfo {
  kind: "microsoft" | "google" | "workspace";
  mode: SignInMode;
  email: string;
  name: string;
}

export interface AccountAnswer {
  account: AccountInfo;
  exports: ExportJob[];
  errors?: { address: string; error: ApiProblem }[];
}

export interface Mailbox {
  address: string;
  name: string;
  access: boolean | null;
}

export interface MailboxesAnswer {
  mailboxes: Mailbox[];
}

// What the browser keeps between two visits: never the password.
export interface SavedForm {
  preset: string;
  host: string;
  port: number | undefined;
  security: Security;
  insecure: boolean;
  user: string;
  known: { user: string; at: string } | null;
}
