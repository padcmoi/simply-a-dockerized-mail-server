export type BackupResult = "success" | "partial" | "failed";

export interface BackupConfig {
  time: string;
  keepDays: number;
  dir: string;
  offsite: string;
  offsiteDeleteLocal: boolean;
  timezone: string;
  publishedAt: string | null;
}

export type BackupRequestAction = "configure" | "install" | "uninstall";

export interface BackupRequestStatus {
  action: BackupRequestAction;
  state: "applied" | "error";
  error: string;
  at: string | null;
}

export interface BackupRun {
  id: number;
  startedAt: string;
  finishedAt: string;
  result: BackupResult;
  step: string;
  error: string;
  durationSeconds: number;
  outageSeconds: number;
  archive: string;
  archiveBytes: number;
  storedIn: string;
  offsiteTarget: string;
  offsiteSent: number;
}

export interface BackupRetrieval {
  pending: { id: string; name: string } | null;
  last: { id: string; name: string; state: "ready" | "done" | "error"; error: string; at: string | null } | null;
}

export interface BackupOffsiteCheck {
  pending: boolean;
  target: string;
  listed: boolean;
  checkedAt: string | null;
}

export interface BackupOverview {
  configured: boolean;
  config: BackupConfig | null;
  // True while the server runs scripts/backup.apply.sh: the backup can then be
  // installed from the manager.
  listening: boolean;
  // The server's clock, the zone of the times it is given.
  timezone: string;
  pending: boolean;
  pendingAction: BackupRequestAction | null;
  lastRequest: BackupRequestStatus | null;
  lastRun: BackupRun | null;
  projectReadable: boolean;
  retrieval: BackupRetrieval | null;
  offsite?: BackupOffsiteCheck | null;
}

export interface BackupFile {
  name: string;
  bytes: number;
  createdAt: string;
  localDir: string;
  localProjectDir: string | null;
  localPresent: number;
  localDeletedAt: string | null;
  offsiteTarget: string;
  offsiteSentAt: string | null;
  offsiteDeletedAt: string | null;
  verifiable: boolean;
  downloadable: boolean;
  retrievable: boolean;
  offsitePresent: boolean | null;
  offsiteCheckedAt: string | null;
  offsiteChecking: boolean;
}

export interface BackupRunLog {
  id: number;
  startedAt: string;
  lines: string[];
}

export interface BackupConfigForm {
  time: string;
  keepDays: number;
  offsite: string;
  offsiteDeleteLocal: boolean;
}
