import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { VirtualUser } from "../entities/virtual-user.entity";
import { AutorouteService } from "./autoroute.service";

export const PRUNE_EVERY_MS = 60_000;

// Folders deleted or renamed from a mail client take their AUTOROUTER rules and
// their place in the enabled list with them, whether or not anyone has the
// mailbox open in the manager.
@Injectable()
export class AutorouteJanitorService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(AutorouteJanitorService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    @InjectRepository(VirtualUser) private readonly recipients: Repository<VirtualUser>,
    private readonly autoroutes: AutorouteService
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
      const mailboxes = await this.recipients.find({ select: { email: true, maildir: true } });
      for (const { email, maildir } of mailboxes) {
        try {
          const { deletedRules, droppedFolders } = await this.autoroutes.prune(maildir);
          if (deletedRules > 0 || droppedFolders > 0) {
            this.log.log(
              `${email}: ${deletedRules} orphan AUTOROUTER rule(s) deleted, ${droppedFolders} gone folder(s) unlisted`
            );
          }
        } catch (e) {
          this.log.warn(`${email}: the auto-routing sweep failed: ${(e as Error).message}`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
