import { Module } from "@nestjs/common";
import { AutorouteService } from "./autoroute.service";

@Module({
  providers: [AutorouteService],
  exports: [AutorouteService],
})
export class AutorouteModule {}
