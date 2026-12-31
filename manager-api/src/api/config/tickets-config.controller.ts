import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { AppSettingsService } from "../../core/settings/app-settings.service";
import { GetTicketsConfigDocs, TicketsConfigApi, UpdateTicketsConfigDocs } from "./tickets-config.openapi";
import { UpdateTicketsConfigDto, updateTicketsConfigSchema } from "./tickets-config.validation";

@TicketsConfigApi()
@UseGuards(RootGuard)
@Controller({ path: "config/tickets", version: "1" })
export class TicketsConfigController {
  constructor(
    private readonly settings: AppSettingsService,
    private readonly activity: ActivityLogService
  ) {}

  @Get()
  @GetTicketsConfigDocs()
  get() {
    return this.settings.get();
  }

  @Put()
  @UpdateTicketsConfigDocs()
  async update(@Body(new ZodValidationPipe(updateTicketsConfigSchema)) body: UpdateTicketsConfigDto) {
    const before = { ...this.settings.get() };
    const view = await this.settings.update(body);
    await this.activity.record({
      action: "config.updated",
      details: { section: "tickets", fields: Object.keys(body), changes: changesOf(before, view, { only: Object.keys(body) }) },
    });
    return view;
  }
}
