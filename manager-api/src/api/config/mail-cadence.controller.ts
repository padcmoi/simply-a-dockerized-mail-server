import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { AppSettingsService } from "../../core/settings/app-settings.service";
import { GetMailCadenceDocs, MailCadenceApi, UpdateMailCadenceDocs } from "./mail-cadence.openapi";
import { UpdateMailCadenceDto, updateMailCadenceSchema } from "./mail-cadence.validation";

@MailCadenceApi()
@UseGuards(RootGuard)
@Controller({ path: "config/mail-cadence", version: "1" })
export class MailCadenceController {
  constructor(
    private readonly settings: AppSettingsService,
    private readonly activity: ActivityLogService
  ) {}

  @Get()
  @GetMailCadenceDocs()
  get() {
    return this.settings.get();
  }

  @Put()
  @UpdateMailCadenceDocs()
  async update(@Body(new ZodValidationPipe(updateMailCadenceSchema)) body: UpdateMailCadenceDto) {
    const before = { ...this.settings.get() };
    const view = await this.settings.update(body);
    await this.activity.record({
      action: "config.updated",
      details: {
        section: "mail-cadence",
        fields: Object.keys(body),
        changes: changesOf(before, view, { only: Object.keys(body) }),
      },
    });
    return view;
  }
}
