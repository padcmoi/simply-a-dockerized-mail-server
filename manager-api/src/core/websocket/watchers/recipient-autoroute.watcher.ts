import { AutorouteWatchService } from "../../autoroute/autoroute-watch.service";
import { Watcher } from "../watcher.type";

// Folders created, renamed or removed from a mail client, and rules written by
// a move, reach the open page without a reload.
export function recipientAutorouteWatcher(autoroutes: AutorouteWatchService): Watcher {
  return {
    topic: "recipient-autoroute",
    parameterized: true,
    permissions: [],
    authorize: (caller, param) => {
      const id = Number(param);
      return Number.isInteger(id) ? autoroutes.canWatch(id, caller) : Promise.resolve(false);
    },
    fn: (param) => autoroutes.stateOf(Number(param)),
  };
}
