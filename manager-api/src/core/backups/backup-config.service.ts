import { HttpStatus, Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import { ApiError } from "../common/api-error";
import { BACKUP_MANAGED_PATH, readManagedFile, writeManagedFile } from "./backup-managed";
import { BACKUP_OFFSITE_PATTERN, BACKUP_TIME_PATTERN, type BackupConfigDto } from "./backup.validation";

export interface BackupConfigView {
  time: string;
  keepDays: number;
  dir: string;
  offsite: string;
  offsiteDeleteLocal: boolean;
  timezone: string;
  publishedAt: string | null;
}

export const BACKUP_REQUEST_ACTIONS = ["configure", "install", "uninstall"] as const;
export type BackupRequestAction = (typeof BACKUP_REQUEST_ACTIONS)[number];

export interface BackupRequestStatus {
  action: BackupRequestAction;
  state: "applied" | "error";
  error: string;
  at: string | null;
}

export interface BackupConfigState {
  configured: boolean;
  config: BackupConfigView | null;
  listening: boolean;
  timezone: string;
  pending: boolean;
  pendingAction: BackupRequestAction | null;
  lastRequest: BackupRequestStatus | null;
}

// scripts/backup.apply.sh rewrites host.conf every minute: older than this,
// nothing on the server listens for the manager anymore.
const LISTENING_STALE_MS = 5 * 60_000;

function actionOf(raw: string | undefined): BackupRequestAction | null {
  const value = raw || "configure";
  return BACKUP_REQUEST_ACTIONS.find((action) => action === value) ?? null;
}

@Injectable()
export class BackupConfigService {
  protected readonly dir: string = BACKUP_MANAGED_PATH;

  async state(): Promise<BackupConfigState> {
    const [published, request, status, host] = await Promise.all([
      readManagedFile(this.dir, "config.conf"),
      readManagedFile(this.dir, "request.conf"),
      readManagedFile(this.dir, "status.conf"),
      readManagedFile(this.dir, "host.conf"),
    ]);
    const config = published ? this.viewOf(published) : null;
    const heardAt = Date.parse(host?.AT ?? "");
    const listening = Number.isFinite(heardAt) && Date.now() - heardAt < LISTENING_STALE_MS;
    const pendingAction = request && (config !== null || listening) ? actionOf(request.ACTION) : null;
    const statusAction = status ? actionOf(status.ACTION) : null;
    return {
      configured: config !== null,
      config,
      listening,
      timezone: config?.timezone ?? (host?.TIMEZONE || "UTC"),
      pending: pendingAction !== null,
      pendingAction,
      lastRequest:
        status && statusAction && (status.STATE === "applied" || status.STATE === "error")
          ? { action: statusAction, state: status.STATE, error: status.ERROR ?? "", at: status.AT || null }
          : null,
    };
  }

  async request(input: BackupConfigDto): Promise<BackupConfigState> {
    const current = await this.state();
    if (!current.configured) {
      throw new ApiError(HttpStatus.CONFLICT, "backup.notConfigured", "The backup is not installed on the server");
    }
    await this.ask("configure", input);
    return this.state();
  }

  async install(input: BackupConfigDto): Promise<BackupConfigState> {
    const current = await this.state();
    if (current.configured) {
      throw new ApiError(HttpStatus.CONFLICT, "backup.alreadyInstalled", "The backup is already installed on the server");
    }
    if (!current.listening) {
      throw new ApiError(
        HttpStatus.CONFLICT,
        "backup.notListening",
        "Nothing on the server listens for the manager: run ./backup.sh there once"
      );
    }
    await this.ask("install", input);
    return this.state();
  }

  async uninstall(): Promise<BackupConfigState> {
    const current = await this.state();
    if (!current.configured) {
      throw new ApiError(HttpStatus.CONFLICT, "backup.notConfigured", "The backup is not installed on the server");
    }
    await this.ask("uninstall", null);
    return this.state();
  }

  private async ask(action: BackupRequestAction, input: BackupConfigDto | null) {
    const lines = [`REQUEST_ID=${randomUUID()}`, `ACTION=${action}`];
    if (input) {
      lines.push(
        `BACKUP_TIME=${input.time}`,
        `BACKUP_KEEP_DAYS=${input.keepDays}`,
        `BACKUP_OFFSITE=${input.offsite}`,
        `BACKUP_OFFSITE_DELETE_LOCAL=${input.offsiteDeleteLocal ? "yes" : "no"}`
      );
    }
    await writeManagedFile(this.dir, "request.conf", lines);
  }

  private viewOf(raw: Record<string, string>): BackupConfigView | null {
    const keepDays = Number(raw.BACKUP_KEEP_DAYS);
    if (!BACKUP_TIME_PATTERN.test(raw.BACKUP_TIME ?? "") || !Number.isInteger(keepDays) || keepDays < 1) return null;
    const offsite = raw.BACKUP_OFFSITE ?? "";
    return {
      time: raw.BACKUP_TIME,
      keepDays,
      dir: raw.BACKUP_DIR ?? "",
      offsite: BACKUP_OFFSITE_PATTERN.test(offsite) ? offsite : "",
      offsiteDeleteLocal: (raw.BACKUP_OFFSITE_DELETE_LOCAL ?? "yes") !== "no",
      timezone: raw.TIMEZONE ?? "UTC",
      publishedAt: raw.PUBLISHED_AT || null,
    };
  }
}
