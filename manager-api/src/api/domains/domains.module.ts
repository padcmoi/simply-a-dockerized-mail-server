import { ProtectionModule } from "../../core/protection/protection.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ActivityLogModule } from "../../core/activity/activity-log.module";
import { AuditLogModule } from "../../core/audit/audit-log.module";
import { DkimModule } from "../../core/dkim/dkim.module";
import { Account } from "../../core/entities/account.entity";
import { VirtualDomain } from "../../core/entities/virtual-domain.entity";
import { VirtualQuotaDomain } from "../../core/entities/virtual-quota-domain.entity";
import { VirtualUser } from "../../core/entities/virtual-user.entity";
import { MailStorageModule } from "../../core/mail-storage/mail-storage.module";
import { CustomPermissionGuardModule } from "../../core/custom-permission-guard/custom-permission-guard.module";
import { AdminDomainsController } from "./admin-domains/admin-domains.controller";
import { DomainsAliasesModule } from "./aliases/aliases.module";
import { DomainsDelegationsModule } from "./delegations/delegations.module";
import { DomainsDkimModule } from "./dkim/dkim.module";
import { DomainsDkimCheckModule } from "./dkim-check/dkim-check.module";
import { DomainsDmarcRecordModule } from "./dmarc-record/dmarc-record.module";
import { DomainsSpfRecordModule } from "./spf-record/spf-record.module";
import { DomainsDeliverabilityModule } from "./deliverability/deliverability.module";
import { DomainsController } from "./domains.controller";
import { DomainsService } from "./domains.service";
import { DomainsQuotasModule } from "./quotas/quotas.module";
import { DomainsRecipientsModule } from "./recipients/recipients.module";
import { DomainsRspamdModule } from "./rspamd/rspamd.module";

@Module({
  imports: [
    ProtectionModule,
    TypeOrmModule.forFeature([VirtualDomain, VirtualUser, Account, VirtualQuotaDomain]),
    CustomPermissionGuardModule,
    AuditLogModule,
    ActivityLogModule,
    DkimModule,
    MailStorageModule,
    DomainsRecipientsModule,
    DomainsAliasesModule,
    DomainsDelegationsModule,
    DomainsDkimModule,
    DomainsDkimCheckModule,
    DomainsDmarcRecordModule,
    DomainsSpfRecordModule,
    DomainsDeliverabilityModule,
    DomainsQuotasModule,
    DomainsRspamdModule,
  ],
  providers: [DomainsService],
  controllers: [DomainsController, AdminDomainsController],
  exports: [DomainsService],
})
export class DomainsModule {}
