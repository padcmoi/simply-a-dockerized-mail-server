import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, readdir, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { BackupConfigService } from "../../src/core/backups/backup-config.service";
import { ApiError } from "../../src/core/common/api-error";

class TestConfigService extends BackupConfigService {
  constructor(protected readonly dir: string) {
    super();
  }
}

const PUBLISHED = [
  "BACKUP_TIME=02:30",
  "BACKUP_KEEP_DAYS=5",
  "BACKUP_DIR=./backup",
  "BACKUP_OFFSITE=bob@backup.example.com:/srv/mail",
  "BACKUP_OFFSITE_DELETE_LOCAL=no",
  "TIMEZONE=Europe/Paris",
  "PUBLISHED_AT=2026-10-01T14:24:00Z",
  "",
].join("\n");

describe("BackupConfigService", () => {
  let dir: string;
  let svc: TestConfigService;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "backup-managed-"));
    svc = new TestConfigService(dir);
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("says the backup is not configured while the host published nothing", async () => {
    expect(await svc.state()).toEqual({
      configured: false,
      config: null,
      listening: false,
      timezone: "UTC",
      pending: false,
      pendingAction: null,
      lastRequest: null,
    });
  });

  it("reads the configuration the host published", async () => {
    await writeFile(join(dir, "config.conf"), PUBLISHED);
    expect(await svc.state()).toEqual({
      configured: true,
      config: {
        time: "02:30",
        keepDays: 5,
        dir: "./backup",
        offsite: "bob@backup.example.com:/srv/mail",
        offsiteDeleteLocal: false,
        timezone: "Europe/Paris",
        publishedAt: "2026-10-01T14:24:00Z",
      },
      listening: false,
      timezone: "Europe/Paris",
      pending: false,
      pendingAction: null,
      lastRequest: null,
    });
  });

  it("treats a published file it cannot trust as not configured", async () => {
    await writeFile(join(dir, "config.conf"), "BACKUP_TIME=later\nBACKUP_KEEP_DAYS=many\n");
    expect((await svc.state()).configured).toBe(false);
  });

  it("drops an off-site destination that is not user@host:/path", async () => {
    await writeFile(join(dir, "config.conf"), PUBLISHED.replace("bob@backup.example.com:/srv/mail", "/mnt/disk; rm -rf /"));
    expect((await svc.state()).config?.offsite).toBe("");
  });

  it("refuses a change when the backup is not installed on the server, and writes nothing", async () => {
    const err = await svc.request({ time: "03:00", keepDays: 3, offsite: "", offsiteDeleteLocal: true }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).getStatus()).toBe(409);
    expect(await readdir(dir)).toEqual([]);
  });

  it("writes the request for the host and reports it as pending", async () => {
    await writeFile(join(dir, "config.conf"), PUBLISHED);
    const state = await svc.request({ time: "03:00", keepDays: 3, offsite: "", offsiteDeleteLocal: false });
    expect(state.pending).toBe(true);
    expect(state.pendingAction).toBe("configure");
    const lines = (await readFile(join(dir, "request.conf"), "utf8")).trim().split("\n");
    expect(lines[0]).toMatch(/^REQUEST_ID=[0-9a-f-]{36}$/);
    expect(lines.slice(1)).toEqual([
      "ACTION=configure",
      "BACKUP_TIME=03:00",
      "BACKUP_KEEP_DAYS=3",
      "BACKUP_OFFSITE=",
      "BACKUP_OFFSITE_DELETE_LOCAL=no",
    ]);
    expect((await readdir(dir)).sort()).toEqual(["config.conf", "request.conf"]);
  });

  it("reports what the host answered to the last request", async () => {
    await writeFile(join(dir, "config.conf"), PUBLISHED);
    await writeFile(
      join(dir, "status.conf"),
      "REQUEST_ID=x\nSTATE=error\nERROR=the time is not HH:MM\nAT=2026-10-02T09:00:00Z\n"
    );
    expect((await svc.state()).lastRequest).toEqual({
      action: "configure",
      state: "error",
      error: "the time is not HH:MM",
      at: "2026-10-02T09:00:00Z",
    });
  });

  describe("installed and uninstalled from the manager", () => {
    const heard = (at: string) => writeFile(join(dir, "host.conf"), `TIMEZONE=Europe/Berlin\nDEFAULT_DIR=./backup\nAT=${at}\n`);
    const input = { time: "03:00", keepDays: 3, offsite: "", offsiteDeleteLocal: true };

    it("says the server listens while it rewrote host.conf a moment ago, and gives its clock", async () => {
      await heard(new Date(Date.now() - 60_000).toISOString());
      const state = await svc.state();
      expect(state.listening).toBe(true);
      expect(state.timezone).toBe("Europe/Berlin");
      expect(state.configured).toBe(false);
    });

    it("says nothing listens once host.conf is stale", async () => {
      await heard(new Date(Date.now() - 10 * 60_000).toISOString());
      expect((await svc.state()).listening).toBe(false);
    });

    it("asks the listening server to install the backup", async () => {
      await heard(new Date().toISOString());
      const state = await svc.install(input);
      expect(state.pending).toBe(true);
      expect(state.pendingAction).toBe("install");
      const lines = (await readFile(join(dir, "request.conf"), "utf8")).trim().split("\n");
      expect(lines.slice(1)).toEqual([
        "ACTION=install",
        "BACKUP_TIME=03:00",
        "BACKUP_KEEP_DAYS=3",
        "BACKUP_OFFSITE=",
        "BACKUP_OFFSITE_DELETE_LOCAL=yes",
      ]);
    });

    it("refuses to install when nothing on the server listens, and writes nothing", async () => {
      const err = await svc.install(input).catch((e) => e);
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).getStatus()).toBe(409);
      expect((err as ApiError).getResponse()).toMatchObject({ code: "backup.notListening" });
      expect(await readdir(dir)).toEqual([]);
    });

    it("refuses to install a backup that is already installed", async () => {
      await writeFile(join(dir, "config.conf"), PUBLISHED);
      await heard(new Date().toISOString());
      const err = await svc.install(input).catch((e) => e);
      expect((err as ApiError).getResponse()).toMatchObject({ code: "backup.alreadyInstalled" });
      expect((await readdir(dir)).sort()).toEqual(["config.conf", "host.conf"]);
    });

    it("asks the server to uninstall the backup, with no value to apply", async () => {
      await writeFile(join(dir, "config.conf"), PUBLISHED);
      const state = await svc.uninstall();
      expect(state.pendingAction).toBe("uninstall");
      const lines = (await readFile(join(dir, "request.conf"), "utf8")).trim().split("\n");
      expect(lines).toHaveLength(2);
      expect(lines[0]).toMatch(/^REQUEST_ID=[0-9a-f-]{36}$/);
      expect(lines[1]).toBe("ACTION=uninstall");
    });

    it("refuses to uninstall a backup that is not installed, and writes nothing", async () => {
      const err = await svc.uninstall().catch((e) => e);
      expect((err as ApiError).getResponse()).toMatchObject({ code: "backup.notConfigured" });
      expect(await readdir(dir)).toEqual([]);
    });

    it("reports the uninstall the server applied", async () => {
      await heard(new Date().toISOString());
      await writeFile(
        join(dir, "status.conf"),
        "REQUEST_ID=x\nACTION=uninstall\nSTATE=applied\nERROR=\nAT=2026-10-03T09:12:00Z\n"
      );
      expect((await svc.state()).lastRequest).toEqual({
        action: "uninstall",
        state: "applied",
        error: "",
        at: "2026-10-03T09:12:00Z",
      });
    });

    it("leaves a request with an unknown action out of what is pending", async () => {
      await writeFile(join(dir, "config.conf"), PUBLISHED);
      await writeFile(join(dir, "request.conf"), "REQUEST_ID=x\nACTION=reboot\n");
      const state = await svc.state();
      expect(state.pending).toBe(false);
      expect(state.pendingAction).toBeNull();
    });
  });
});
