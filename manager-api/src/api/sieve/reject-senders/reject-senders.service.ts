import { changesOf, createdOf, deletedOf } from "../../../core/activity/activity-changes";
import { ActivityLogService } from "../../../core/activity/activity-log.service";
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Like, Repository } from "typeorm";
import { resolveSortColumn, type PaginationQuery } from "../../../core/common/pagination.validation";
import { SieveRejectSender } from "../../../core/entities/sieve-reject-sender.entity";

export const REJECT_SENDERS_SORTABLE_COLUMNS = ["sender", "enabled", "createdAt", "updatedAt"] as const;

@Injectable()
export class RejectSendersService {
  constructor(
    @InjectRepository(SieveRejectSender)
    private readonly repo: Repository<SieveRejectSender>,
    private readonly activity: ActivityLogService
  ) {}

  // `query.limit` absent = legacy unpaginated behavior, still relied on by
  // dashboard.vue's blocked-senders stat card (needs the full count/list).
  async list(query: PaginationQuery) {
    if (query.limit === undefined) {
      return this.repo.find({ order: { sender: "ASC" } });
    }
    const where = query.search ? { sender: Like(`%${query.search}%`) } : {};
    const sortBy = resolveSortColumn(query.sortBy, REJECT_SENDERS_SORTABLE_COLUMNS, "createdAt");
    const [items, total] = await this.repo.findAndCount({
      where,
      order: { [sortBy]: query.sortDir === "asc" ? "ASC" : "DESC" },
      skip: query.offset,
      take: query.limit,
    });
    return { items, total };
  }

  async create(sender: string) {
    if (await this.repo.findOne({ where: { sender } })) {
      throw new ConflictException(`Sender ${sender} already blocked`);
    }
    const saved = await this.repo.save(this.repo.create({ sender, enabled: 1, createdAt: new Date(), updatedAt: new Date() }));
    await this.activity.record({
      action: "reject-senders.created",
      entity: { type: "reject-sender", id: saved.id, label: sender },
      details: { changes: createdOf({ sender, enabled: true }) },
    });
    return saved;
  }

  async toggle(id: number, enabled: boolean) {
    const current = await this.repo.findOne({ where: { id } });
    if (!current) throw new NotFoundException();
    const was = current.enabled === 1;
    current.enabled = enabled ? 1 : 0;
    const saved = await this.repo.save(current);
    await this.activity.record({
      action: "reject-senders.updated",
      entity: { type: "reject-sender", id, label: current.sender },
      details: { enabled, changes: changesOf({ enabled: was }, { enabled }) },
    });
    return saved;
  }

  async remove(id: number) {
    const current = await this.repo.findOne({ where: { id } });
    if (!current) throw new NotFoundException();
    await this.repo.remove(current);
    await this.activity.record({
      action: "reject-senders.deleted",
      entity: { type: "reject-sender", id, label: current.sender },
      details: { changes: deletedOf({ sender: current.sender, enabled: current.enabled === 1 }) },
    });
    return { ok: true };
  }
}
