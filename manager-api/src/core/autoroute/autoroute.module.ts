import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ActivityLogModule } from "../activity/activity-log.module";
import { CustomPermissionGuardModule } from "../custom-permission-guard/custom-permission-guard.module";
import { VirtualDomain } from "../entities/virtual-domain.entity";
import { VirtualUser } from "../entities/virtual-user.entity";
import { AutorouteJanitorService } from "./autoroute-janitor.service";
import { AutorouteNoticeService } from "./autoroute-notice.service";
import { AutorouteWatchService } from "./autoroute-watch.service";
import { AutorouteService } from "./autoroute.service";

@Module({
  imports: [TypeOrmModule.forFeature([VirtualUser, VirtualDomain]), CustomPermissionGuardModule, ActivityLogModule],
  providers: [AutorouteService, AutorouteWatchService, AutorouteJanitorService, AutorouteNoticeService],
  exports: [AutorouteService, AutorouteWatchService],
})
export class AutorouteModule {}
