import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { AppSettingsService } from "../../core/settings/app-settings.service";
import { GetLoginRiskDocs, LoginRiskApi, UpdateLoginRiskDocs } from "./login-risk.openapi";
import { UpdateLoginRiskDto, updateLoginRiskSchema } from "./login-risk.validation";

@LoginRiskApi()
@UseGuards(RootGuard)
@Controller({ path: "config/login-risk", version: "1" })
export class LoginRiskController {
  constructor(
    private readonly settings: AppSettingsService,
    private readonly activity: ActivityLogService
  ) {}

  @Get()
  @GetLoginRiskDocs()
  get() {
    return this.view();
  }

  @Put()
  @UpdateLoginRiskDocs()
  async update(@Body(new ZodValidationPipe(updateLoginRiskSchema)) body: UpdateLoginRiskDto) {
    const before = { ...this.settings.get() };
    await this.settings.update(body);
    await this.activity.record({
      action: "config.updated",
      details: {
        section: "login-risk",
        fields: Object.keys(body),
        changes: changesOf(before, this.settings.get(), { only: Object.keys(body) }),
      },
    });
    return this.view();
  }

  private view() {
    const view = this.settings.get();
    return {
      loginRadiusKm: view.loginRadiusKm,
      loginChallengeOrder: view.loginChallengeOrder,
      loginChallengeExclusive: view.loginChallengeExclusive,
      geoipCacheDays: view.geoipCacheDays,
      loginAddressDays: view.loginAddressDays,
      loginNetworkDays: view.loginNetworkDays,
    };
  }
}
