import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Logger } from "@nestjs/common";
import { AutorouteJanitorService } from "../../src/core/autoroute/autoroute-janitor.service";
import type { AutorouteService } from "../../src/core/autoroute/autoroute.service";
import { VirtualUser } from "../../src/core/entities/virtual-user.entity";
import { type Loose, providerMock, repoMock } from "../helpers/mocks";
import type { Repository } from "typeorm";

const MAILBOXES = [
  { email: "a@example.com", maildir: "example.com/a/" },
  { email: "b@example.com", maildir: "example.com/b/" },
  { email: "c@example.com", maildir: "example.com/c/" },
];

describe("AutorouteJanitorService", () => {
  let recipients: Loose<Repository<VirtualUser>>;
  let autoroutes: Loose<AutorouteService>;
  let svc: AutorouteJanitorService;
  let info: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    recipients = repoMock<VirtualUser>();
    autoroutes = providerMock<AutorouteService>({ prune: vi.fn() });
    svc = new AutorouteJanitorService(recipients, autoroutes);
    recipients.find.mockResolvedValue(MAILBOXES);
    autoroutes.prune.mockResolvedValue({ deletedRules: 0, droppedFolders: 0 });
    info = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("prunes every mailbox and logs only those it changed", async () => {
    autoroutes.prune.mockImplementation((maildir: string) =>
      Promise.resolve(
        maildir === "example.com/b/" ? { deletedRules: 2, droppedFolders: 1 } : { deletedRules: 0, droppedFolders: 0 }
      )
    );
    await svc.sweep();

    expect(recipients.find).toHaveBeenCalledWith({ select: { email: true, maildir: true } });
    expect(autoroutes.prune.mock.calls.map(([maildir]) => maildir)).toEqual(MAILBOXES.map((m) => m.maildir));
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0]?.[0]).toMatch(
      /^b@example\.com: 2 orphan AUTOROUTER rule\(s\) deleted, 1 gone folder\(s\) unlisted$/
    );
  });

  it("goes on with the next mailbox when one fails", async () => {
    autoroutes.prune.mockImplementation((maildir: string) =>
      maildir === "example.com/a/" ? Promise.reject(new Error("EACCES")) : Promise.resolve({ deletedRules: 0, droppedFolders: 0 })
    );
    await svc.sweep();

    expect(autoroutes.prune).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith("a@example.com: the auto-routing sweep failed: EACCES");
  });

  it("does not start a second sweep while one is running", async () => {
    let release = () => {};
    recipients.find.mockReturnValueOnce(
      new Promise((resolve) => {
        release = () => resolve(MAILBOXES);
      })
    );
    const first = svc.sweep();
    await svc.sweep();
    expect(recipients.find).toHaveBeenCalledTimes(1);

    release();
    await first;
    await svc.sweep();
    expect(recipients.find).toHaveBeenCalledTimes(2);
  });

  it("schedules nothing under the test runner", () => {
    const every = vi.spyOn(globalThis, "setInterval");
    svc.onApplicationBootstrap();
    expect(every).not.toHaveBeenCalled();
  });
});
