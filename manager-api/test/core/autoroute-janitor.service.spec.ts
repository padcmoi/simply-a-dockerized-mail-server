import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Logger } from "@nestjs/common";
import type { ActivityLogService } from "../../src/core/activity/activity-log.service";
import { AutorouteJanitorService } from "../../src/core/autoroute/autoroute-janitor.service";
import type { AutorouteNoticeService } from "../../src/core/autoroute/autoroute-notice.service";
import type { AutorouteService, PruneReport } from "../../src/core/autoroute/autoroute.service";
import { VirtualUser } from "../../src/core/entities/virtual-user.entity";
import { type Loose, providerMock, repoMock } from "../helpers/mocks";
import type { Repository } from "typeorm";

const MAILBOXES = [
  { id: 1, email: "a@example.com", maildir: "example.com/a/", ownerId: "owner-a" },
  { id: 2, email: "b@example.com", maildir: "example.com/b/", ownerId: null },
  { id: 3, email: "c@example.com", maildir: "example.com/c/", ownerId: "owner-c" },
];
const NOTHING: PruneReport = { renamed: [], deleted: [], unlisted: [] };
const CHANGED: PruneReport = {
  renamed: [{ from: "test1", to: "Projets/test1", senders: ["x@y.fr"] }],
  deleted: [{ folder: "test2", senders: ["e@f.fr", "g@h.fr"] }],
  unlisted: ["test3"],
};

describe("AutorouteJanitorService", () => {
  let recipients: Loose<Repository<VirtualUser>>;
  let autoroutes: Loose<AutorouteService>;
  let activity: Loose<ActivityLogService>;
  let notices: Loose<AutorouteNoticeService>;
  let svc: AutorouteJanitorService;
  let info: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    recipients = repoMock<VirtualUser>();
    autoroutes = providerMock<AutorouteService>({ prune: vi.fn() });
    activity = providerMock<ActivityLogService>({ record: vi.fn() });
    notices = providerMock<AutorouteNoticeService>({ send: vi.fn() });
    svc = new AutorouteJanitorService(recipients, autoroutes, activity, notices);
    recipients.find.mockResolvedValue(MAILBOXES);
    autoroutes.prune.mockResolvedValue(NOTHING);
    activity.record.mockResolvedValue(undefined);
    notices.send.mockResolvedValue(true);
    info = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("tidy", () => {
    it("journals what changed for the mailbox's owner, notices the mailbox and logs it", async () => {
      autoroutes.prune.mockResolvedValue(CHANGED);
      await expect(svc.tidy(MAILBOXES[0]!)).resolves.toEqual(CHANGED);

      expect(autoroutes.prune).toHaveBeenCalledWith("example.com/a/");
      expect(activity.record).toHaveBeenCalledWith({
        action: "autoroute.synced",
        actorId: null,
        subjectId: "owner-a",
        entity: { type: "recipient", id: 1, label: "a@example.com" },
        details: {
          renamed: [{ from: "test1", to: "Projets/test1", rules: 1 }],
          deleted: [{ folder: "test2", rules: 2 }],
          unlisted: ["test3"],
        },
      });
      expect(notices.send).toHaveBeenCalledWith("a@example.com", CHANGED);
      expect(info.mock.calls[0]?.[0]).toBe(
        "a@example.com: 1 renamed folder(s) followed with 1 AUTOROUTER rule(s), 2 rule(s) of deleted folders removed, 1 gone folder(s) unlisted"
      );
    });

    it("writes, sends and logs nothing when nothing changed", async () => {
      await svc.tidy(MAILBOXES[0]!);
      expect(activity.record).not.toHaveBeenCalled();
      expect(notices.send).not.toHaveBeenCalled();
      expect(info).not.toHaveBeenCalled();
    });

    it("keeps the journal line when the notice cannot be sent", async () => {
      autoroutes.prune.mockResolvedValue(CHANGED);
      notices.send.mockRejectedValue(new Error("connect ECONNREFUSED"));
      await svc.tidy(MAILBOXES[1]!);
      expect(activity.record).toHaveBeenCalledWith(expect.objectContaining({ subjectId: null }));
      expect(warn).toHaveBeenCalledWith("b@example.com: the auto-routing notice was not sent: connect ECONNREFUSED");
    });
  });

  describe("sweep", () => {
    it("tidies every mailbox", async () => {
      await svc.sweep();
      expect(recipients.find).toHaveBeenCalledWith({ select: { id: true, email: true, maildir: true, ownerId: true } });
      expect(autoroutes.prune.mock.calls.map(([maildir]) => maildir)).toEqual(MAILBOXES.map((m) => m.maildir));
    });

    it("goes on with the next mailbox when one fails", async () => {
      autoroutes.prune.mockImplementation((maildir: string) =>
        maildir === "example.com/a/" ? Promise.reject(new Error("EACCES")) : Promise.resolve(NOTHING)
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
  });

  it("schedules nothing under the test runner", () => {
    const every = vi.spyOn(globalThis, "setInterval");
    svc.onApplicationBootstrap();
    expect(every).not.toHaveBeenCalled();
  });
});
