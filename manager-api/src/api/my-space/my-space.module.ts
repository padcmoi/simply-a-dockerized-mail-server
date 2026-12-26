import { ProtectionModule } from "../../core/protection/protection.module";
import { ActivityLogModule } from "../../core/activity/activity-log.module";
import { AutorouteModule } from "../../core/autoroute/autoroute.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { VirtualAlias } from "../../core/entities/virtual-alias.entity";
import { VirtualUser } from "../../core/entities/virtual-user.entity";
import { DomainsAliasesModule } from "../domains/aliases/aliases.module";
import { DomainsDelegationsModule } from "../domains/delegations/delegations.module";
import { DomainsRecipientsModule } from "../domains/recipients/recipients.module";
import { MySpaceController } from "./my-space.controller";
import { MySpaceService } from "./my-space.service";

@Module({
  imports: [
    ProtectionModule,
    ActivityLogModule,
    AutorouteModule,
    TypeOrmModule.forFeature([VirtualUser, VirtualAlias]),
    DomainsRecipientsModule,
    DomainsAliasesModule,
    DomainsDelegationsModule,
  ],
  providers: [MySpaceService],
  controllers: [MySpaceController],
})
export class MySpaceModule {}
