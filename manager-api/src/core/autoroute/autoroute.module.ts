import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CustomPermissionGuardModule } from "../custom-permission-guard/custom-permission-guard.module";
import { VirtualDomain } from "../entities/virtual-domain.entity";
import { VirtualUser } from "../entities/virtual-user.entity";
import { AutorouteJanitorService } from "./autoroute-janitor.service";
import { AutorouteWatchService } from "./autoroute-watch.service";
import { AutorouteService } from "./autoroute.service";

@Module({
  imports: [TypeOrmModule.forFeature([VirtualUser, VirtualDomain]), CustomPermissionGuardModule],
  providers: [AutorouteService, AutorouteWatchService, AutorouteJanitorService],
  exports: [AutorouteService, AutorouteWatchService],
})
export class AutorouteModule {}
