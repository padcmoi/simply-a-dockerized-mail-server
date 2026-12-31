import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { AppSettingsService } from "../../core/settings/app-settings.service";
import {
  GetSupervisionRetentionDocs,
  SupervisionRetentionApi,
  UpdateSupervisionRetentionDocs,
} from "./supervision-retention.openapi";
import { UpdateSupervisionRetentionDto, updateSupervisionRetentionSchema } from "./supervision-retention.validation";

@SupervisionRetentionApi()
@UseGuards(RootGuard)
@Controller({ path: "config/supervision", version: "1" })
export class SupervisionRetentionController {
  constructor(
    private readonly settings: AppSettingsService,
    private readonly activity: ActivityLogService
  ) {}

  @Get()
  @GetSupervisionRetentionDocs()
  get() {
    return this.settings.get();
  }

  @Put()
  @UpdateSupervisionRetentionDocs()
  async update(@Body(new ZodValidationPipe(updateSupervisionRetentionSchema)) body: UpdateSupervisionRetentionDto) {
    const before = { ...this.settings.get() };
    const view = await this.settings.update(body);
    await this.activity.record({
      action: "config.updated",
      details: {
        section: "supervision",
        fields: Object.keys(body),
        changes: changesOf(before, view, { only: Object.keys(body) }),
      },
    });
    return view;
  }
}
