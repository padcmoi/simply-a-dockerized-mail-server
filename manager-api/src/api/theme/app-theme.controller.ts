import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { Public } from "../../core/auth/auth.decorator";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { THEME_ALIASES, THEME_SURFACES } from "../../core/theme/theme.catalog";
import { ThemeService } from "../../core/theme/theme.service";
import { GetAppThemeDocs, ThemeApi, UpdateAppThemeDocs } from "./theme.openapi";
import { UpdateThemeDto, updateThemeSchema } from "./theme.validation";

@ThemeApi()
@Controller({ path: "config/theme", version: "1" })
export class AppThemeController {
  constructor(
    private readonly theme: ThemeService,
    private readonly activity: ActivityLogService
  ) {}

  // Read without a token, on purpose and alone in this namespace: the login
  // screen wears this theme, and the interface's own server fetches it before it
  // has anyone to be authenticated as. What it exposes is a list of colours.
  @Public()
  @Get()
  @GetAppThemeDocs()
  async get() {
    return { tokens: { aliases: THEME_ALIASES, surfaces: THEME_SURFACES }, ...(await this.theme.readApp()) };
  }

  // Writing is another matter entirely: what everyone sees is a server decision,
  // like the rest of `/config`.
  @UseGuards(RootGuard)
  @Put()
  @UpdateAppThemeDocs()
  async update(@Body(new ZodValidationPipe(updateThemeSchema)) body: UpdateThemeDto) {
    const before = await this.theme.readApp();
    const view = await this.theme.saveApp(body);
    await this.activity.record({
      action: "config.updated",
      details: { section: "theme", fields: Object.keys(body), changes: changesOf(before, view) },
    });
    return view;
  }
}
