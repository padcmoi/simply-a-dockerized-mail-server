import { Module } from "@nestjs/common";
import { ActivityLogModule } from "../../core/activity/activity-log.module";
import { PassportAuthModule } from "../../core/auth/passport/passport.module";
import { MailerModule } from "../../core/mailer/mailer.module";
import { PostfixSettingsModule } from "../../core/postfix/postfix-settings.module";
import { SettingsModule } from "../../core/settings/settings.module";
import { DomainsSpfRecordModule } from "../domains/spf-record/spf-record.module";
import { MailConfigController } from "./mail-config.controller";
import { MailCadenceController } from "./mail-cadence.controller";
import { AlertController } from "./alert.controller";
import { GeneralController } from "./general.controller";
import { LoginRiskController } from "./login-risk.controller";
import { PassportConfigController } from "./passport-config.controller";
import { PostfixConfigController } from "./postfix-config.controller";
import { SupervisionRetentionController } from "./supervision-retention.controller";
import { TicketsConfigController } from "./tickets-config.controller";

@Module({
  imports: [MailerModule, SettingsModule, PassportAuthModule, PostfixSettingsModule, DomainsSpfRecordModule, ActivityLogModule],
  controllers: [
    MailConfigController,
    MailCadenceController,
    AlertController,
    GeneralController,
    LoginRiskController,
    SupervisionRetentionController,
    TicketsConfigController,
    PassportConfigController,
    PostfixConfigController,
  ],
})
export class ConfigApiModule {}
