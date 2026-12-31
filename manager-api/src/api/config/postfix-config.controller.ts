import { Body, Controller, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import { changesOf } from "../../core/activity/activity-changes";
import { ActivityLogService } from "../../core/activity/activity-log.service";
import { RootGuard } from "../../core/auth/root.guard";
import { ZodValidationPipe } from "../../core/common/zod.pipe";
import { PostfixSettingsService, type PostfixSettingsView } from "../../core/postfix/postfix-settings.service";
import {
  postfixUpdateSchema,
  relaySpfCheckSchema,
  relayTestSchema,
  type PostfixUpdateDto,
  type RelaySpfCheckDto,
  type RelayTestDto,
} from "../../core/postfix/postfix-settings.validation";
import { SpfRecordService } from "../domains/spf-record/spf-record.service";
import {
  GetPostfixConfigDocs,
  PostfixConfigApi,
  RelaySpfDocs,
  TestRelayDocs,
  UpdatePostfixConfigDocs,
} from "./postfix-config.openapi";

// What a reader compares from one save to the next: the settings, the route and
// its relays by provider, account and address, never their key.
const comparable = (view: PostfixSettingsView) => ({
  settings: view.settings,
  outbound: {
    mode: view.outbound.mode,
    dmarcReports: view.outbound.dmarcReports,
    relays: view.outbound.relays.map((relay) => `${relay.provider} ${relay.username}@${relay.host}:${relay.port}`),
  },
});

@PostfixConfigApi()
@UseGuards(RootGuard)
@Controller({ path: "config/postfix", version: "1" })
export class PostfixConfigController {
  constructor(
    private readonly postfix: PostfixSettingsService,
    private readonly spf: SpfRecordService,
    private readonly activity: ActivityLogService
  ) {}

  @Get()
  @GetPostfixConfigDocs()
  get() {
    return this.postfix.get();
  }

  @Put()
  @UpdatePostfixConfigDocs()
  async update(@Body(new ZodValidationPipe(postfixUpdateSchema)) body: PostfixUpdateDto) {
    const before = comparable(await this.postfix.get());
    const { view, changed } = await this.postfix.update(body);
    if (changed.length) {
      const secretChanged = body.outbound?.relays.some((relay) => relay.secret !== undefined) ?? false;
      await this.activity.record({
        action: "postfix.settings-updated",
        entity: { type: "service", label: "postfix" },
        details: {
          changes: {
            ...changesOf(before, comparable(view)),
            ...(secretChanged ? { "outbound.relays.secret": { changed: true } } : {}),
          },
          fields: changed,
          version: view.version,
          ...view.settings,
          outboundMode: view.outbound.mode,
          relays: view.outbound.relays.map((relay) => `${relay.host}:${relay.port}`),
          dmarcReports: view.outbound.dmarcReports,
        },
      });
    }
    return view;
  }

  @Post("relay-test")
  @HttpCode(200)
  @TestRelayDocs()
  testRelay(@Body(new ZodValidationPipe(relayTestSchema)) body: RelayTestDto) {
    return this.postfix.testRelay(body);
  }

  @Post("relay-spf")
  @HttpCode(200)
  @RelaySpfDocs()
  async relaySpf(@Body(new ZodValidationPipe(relaySpfCheckSchema)) body: RelaySpfCheckDto) {
    return this.spf.relayPlan(await this.postfix.hostedDomains(), body.mechanisms);
  }
}
