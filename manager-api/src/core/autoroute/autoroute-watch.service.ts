import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CustomPermissionGuardService } from "../custom-permission-guard/custom-permission-guard.service";
import { VirtualDomain } from "../entities/virtual-domain.entity";
import { VirtualUser } from "../entities/virtual-user.entity";
import type { TopicCaller } from "../websocket/watcher.type";
import { AutorouteJanitorService } from "./autoroute-janitor.service";
import { AutorouteService } from "./autoroute.service";

// The live feed of a mailbox's auto-routing, keyed by the recipient's id, for
// the My space page and the domain's recipient edit page alike.
@Injectable()
export class AutorouteWatchService {
  constructor(
    @InjectRepository(VirtualUser) private readonly recipients: Repository<VirtualUser>,
    @InjectRepository(VirtualDomain) private readonly domains: Repository<VirtualDomain>,
    private readonly cpg: CustomPermissionGuardService,
    private readonly autoroutes: AutorouteService,
    private readonly janitor: AutorouteJanitorService
  ) {}

  // Whoever may read it over HTTP may follow it: the mailbox's owner, root, the
  // domain's owner, or an account holding recipients:view-recipient on the domain
  // (with the domains:access and domain:access the HTTP guard asks first).
  async canWatch(id: number, caller: TopicCaller) {
    const recipient = await this.recipients.findOne({ where: { id } });
    if (!recipient) return false;
    if (caller.isRoot || recipient.ownerId === caller.userId) return true;
    const domain = await this.domains.findOne({ where: { domain: recipient.domain } });
    if (!domain) return false;
    if (domain.ownerId === caller.userId) return true;
    try {
      await this.cpg.guard.assertOne.global(caller.userId, "domains", { acrud: ["access"] });
      await this.cpg.guard.assertOne.domain(caller.userId, domain.id, "domain", { acrud: ["access"] });
      await this.cpg.guard.assertOne.domain(caller.userId, domain.id, "recipients", { acrud: ["access", "view-recipient"] });
      return true;
    } catch {
      return false;
    }
  }

  // Tidied first: a folder renamed or deleted from a mail client shows on the
  // open page, rules included, within one poll, not at the next sweep.
  async stateOf(id: number) {
    const recipient = await this.recipients.findOne({ where: { id } });
    if (!recipient) return null;
    await this.janitor.tidy(recipient);
    return this.autoroutes.state(recipient.maildir);
  }
}
