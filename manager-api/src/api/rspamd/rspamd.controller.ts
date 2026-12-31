import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Delete, Get, Patch, Query, UseGuards } from "@nestjs/common";
import { paginationQuerySchema, type PaginationQuery } from "../../core/common/pagination.validation";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { GlobalPermissionGuard } from "../../core/custom-permission-guard/global-permission.guard";
import { RequireGlobalPermissions } from "../../core/custom-permission-guard/require-permissions.decorator";
import type { RspamdStats } from "../../core/rspamd/rspamd.service";
import { RspamdService } from "../../core/rspamd/rspamd.service";
import { GetActionsDocs, GetHistoryDocs, GetStatsDocs, ResetActionsDocs, RspamdApi, SaveActionsDocs } from "./rspamd.openapi";
import { saveRspamdActionsSchema, type SaveRspamdActionsDto } from "./rspamd.validation";

export type { RspamdStats };

@RspamdApi()
@Controller({ path: "rspamd", version: "1" })
@UseGuards(GlobalPermissionGuard)
export class RspamdController {
  constructor(
    private readonly rspamd: RspamdService,
    private readonly activity: ActivityLogService
  ) {}

  @RequireGlobalPermissions([{ resource: "rspamd", actions: ["access", "view-rspamd-stats"] }])
  @GetStatsDocs()
  @Get("stats")
  stats() {
    return this.rspamd.stats();
  }

  @RequireGlobalPermissions([{ resource: "rspamd", actions: ["access", "view-rspamd-history"] }])
  @GetHistoryDocs()
  @Get("history")
  history(
    @Query("domain") domain: string | undefined,
    @Query("size") size: string | undefined,
    @Query(new ZodValidationPipe(paginationQuerySchema)) query: PaginationQuery
  ) {
    return this.rspamd.history(domain, size ? parseInt(size, 10) : undefined, query);
  }

  @RequireGlobalPermissions([{ resource: "rspamd", actions: ["access", "view-rspamd-thresholds"] }])
  @GetActionsDocs()
  @Get("actions")
  getActions() {
    return this.rspamd.getActions();
  }

  // Writing arbitrary thresholds is unbounded: a bad value here silently breaks
  // spam filtering server-wide. Its own action, held by nobody by default.
  @RequireGlobalPermissions([{ resource: "rspamd", actions: ["access", "edit-rspamd-thresholds"] }])
  @SaveActionsDocs()
  @Patch("actions")
  async saveActions(@Body(new ZodValidationPipe(saveRspamdActionsSchema)) body: SaveRspamdActionsDto) {
    const before = await this.rspamd.getActions().catch(() => null);
    const result = await this.rspamd.saveActions(body);
    await this.activity.record({
      action: "rspamd.actions-updated",
      entity: { type: "service", label: "rspamd" },
      details: { ...body, changes: changesOf(before, body) },
    });
    return result;
  }

  // Deliberately NOT the same action as the save above, now that actions can be
  // named for what they do. Resetting only ever writes this project's shipped
  // baseline (RSPAMD_FACTORY_ACTIONS): its outcome is bounded and known, where
  // an arbitrary save is neither. Separating them lets an operator hand out
  // "restore the defaults" without handing out "tune the filter".
  @RequireGlobalPermissions([{ resource: "rspamd", actions: ["access", "reset-rspamd-thresholds"] }])
  @ResetActionsDocs()
  @Delete("actions")
  async resetActions() {
    const before = await this.rspamd.getActions().catch(() => null);
    const result = await this.rspamd.resetActions();
    const after = await this.rspamd.getActions().catch(() => null);
    await this.activity.record({
      action: "rspamd.actions-reset",
      entity: { type: "service", label: "rspamd" },
      details: after ? { changes: changesOf(before, after) } : null,
    });
    return result;
  }
}
