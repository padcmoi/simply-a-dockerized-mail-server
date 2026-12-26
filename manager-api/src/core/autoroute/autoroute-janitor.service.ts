import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ActivityLogService } from "../activity/activity-log.service";
import { VirtualUser } from "../entities/virtual-user.entity";
import { AutorouteNoticeService } from "./autoroute-notice.service";
import { AutorouteService } from "./autoroute.service";

export const PRUNE_EVERY_MS = 60_000;

type TidiedMailbox = Pick<VirtualUser, "id" | "email" | "maildir" | "ownerId">;

// Folders renamed or deleted from a mail client take their AUTOROUTER rules
// and their place in the enabled list with them, whether or not anyone has the
// mailbox open in the manager. What changed goes to the journal and, when a
// rule moved or went, to the mailbox as a postmaster notice.
@Injectable()
export class AutorouteJanitorService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(AutorouteJanitorService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    @InjectRepository(VirtualUser) private readonly recipients: Repository<VirtualUser>,
    private readonly autoroutes: AutorouteService,
    private readonly activity: ActivityLogService,
    private readonly notices: AutorouteNoticeService
  ) {}

  onApplicationBootstrap() {
    if (process.env.VITEST || process.env.NODE_ENV === "test") return;
    this.timer = setInterval(() => {
      void this.sweep().catch((e) => this.log.warn(`the auto-routing sweep failed: ${(e as Error).message}`));
    }, PRUNE_EVERY_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async sweep() {
    if (this.running) return;
    this.running = true;
    try {
      const mailboxes = await this.recipients.find({ select: { id: true, email: true, maildir: true, ownerId: true } });
      for (const mailbox of mailboxes) {
        try {
          await this.tidy(mailbox);
        } catch (e) {
          this.log.warn(`${mailbox.email}: the auto-routing sweep failed: ${(e as Error).message}`);
        }
      }
    } finally {
      this.running = false;
    }
  }

  async tidy(mailbox: TidiedMailbox) {
    const report = await this.autoroutes.prune(mailbox.maildir);
    const { renamed, deleted, unlisted } = report;
    if (renamed.length === 0 && deleted.length === 0 && unlisted.length === 0) return report;
    const moved = renamed.reduce((sum, change) => sum + change.senders.length, 0);
    const removed = deleted.reduce((sum, change) => sum + change.senders.length, 0);
    this.log.log(
      `${mailbox.email}: ${renamed.length} renamed folder(s) followed with ${moved} AUTOROUTER rule(s), ${removed} rule(s) of deleted folders removed, ${unlisted.length} gone folder(s) unlisted`
    );
    await this.activity.record({
      action: "autoroute.synced",
      actorId: null,
      subjectId: mailbox.ownerId,
      entity: { type: "recipient", id: mailbox.id, label: mailbox.email },
      details: {
        ...(renamed.length > 0 ? { renamed: renamed.map(({ from, to, senders }) => ({ from, to, rules: senders.length })) } : {}),
        ...(deleted.length > 0 ? { deleted: deleted.map(({ folder, senders }) => ({ folder, rules: senders.length })) } : {}),
        ...(unlisted.length > 0 ? { unlisted } : {}),
      },
    });
    try {
      await this.notices.send(mailbox.email, report);
    } catch (e) {
      this.log.warn(`${mailbox.email}: the auto-routing notice was not sent: ${(e as Error).message}`);
    }
    return report;
  }
}
