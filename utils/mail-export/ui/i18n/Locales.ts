// The contract both locales fill: a missing or extra key fails the typecheck.
export interface Locales {
  app: { title: string; subtitle: string; language: string; theme: string };
  layout: { system: string; light: string; dark: string };
  form: {
    provider: string;
    custom: string;
    host: string;
    port: string;
    security: string;
    insecure: string;
    user: string;
    password: string;
    show: string;
    hide: string;
    note: string;
    known: string;
    start: string;
    find: string;
    orPassword: string;
  };
  security: { tls: string; starttls: string; none: string };
  hint: { gmail: string; microsoft: string; app_password: string };
  signIn: {
    microsoftMailbox: string;
    microsoftOrganization: string;
    googleMailbox: string;
    googleOrganization: string;
    noteMicrosoft: string;
    noteGoogle: string;
  };
  job: {
    queued: string;
    queuedAt: string;
    running: string;
    building: string;
    done: string;
    interrupted: string;
    progress: string;
    folder: string;
    buildingProgress: string;
    archive: string;
    expires: string;
    download: string;
    password: string;
    continue: string;
    again: string;
    delete: string;
    back: string;
    confirmDelete: string;
    confirmAgain: string;
  };
  account: {
    microsoft: string;
    google: string;
    workspace: string;
    organization: string;
    signOut: string;
    mailboxes: string;
    mailboxesLead: string;
    list: string;
    listing: string;
    accessYes: string;
    accessNo: string;
    accessUnknown: string;
    noAccessHelp: string;
    more: string;
    morePlaceholder: string;
    exportSelected: string;
    exportOwn: string;
    exports: string;
    none: string;
  };
  confirm: { cancel: string; confirm: string };
  toast: {
    started: string;
    startedMany: string;
    found: string;
    done: string;
    deleted: string;
    password: string;
    signedIn: string;
    signedOut: string;
    nothingTicked: string;
    about: string;
  };
  error: Record<
    | "invalid"
    | "unknown_host"
    | "private_host"
    | "timeout"
    | "unreachable"
    | "refused"
    | "certificate"
    | "tls"
    | "signin"
    | "ascii_password"
    | "source"
    | "validity"
    | "disk_full"
    | "build_disk"
    | "restarted"
    | "internal"
    | "no_export"
    | "too_many"
    | "not_found"
    | "not_ready"
    | "network"
    | "session"
    | "signin_cancelled"
    | "signin_failed"
    | "signin_off"
    | "signin_expired"
    | "state"
    | "not_admin"
    | "delegation"
    | "not_allowed"
    | "no_access"
    | "provider",
    string
  >;
}
