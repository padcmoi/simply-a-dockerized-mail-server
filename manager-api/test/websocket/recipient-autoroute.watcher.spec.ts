import { describe, it, expect, vi } from "vitest";
import { recipientAutorouteWatcher } from "../../src/core/websocket/watchers/recipient-autoroute.watcher";
import type { AutorouteWatchService } from "../../src/core/autoroute/autoroute-watch.service";
import { providerMock } from "../helpers/mocks";

describe("recipientAutorouteWatcher", () => {
  it("serves the auto-routing of the recipient its parameter names", async () => {
    const state = { folders: [{ name: "test123", enabled: false }], rules: [] };
    const autoroutes = providerMock<AutorouteWatchService>({ stateOf: vi.fn().mockResolvedValue(state) });
    await expect(recipientAutorouteWatcher(autoroutes).fn("1")).resolves.toEqual(state);
    expect(autoroutes.stateOf).toHaveBeenCalledWith(1);
  });

  it("delegates the subscribe decision to canWatch with the numeric id", async () => {
    const autoroutes = providerMock<AutorouteWatchService>({ canWatch: vi.fn().mockResolvedValue(true) });
    const w = recipientAutorouteWatcher(autoroutes);
    await expect(w.authorize!({ userId: "u1", isRoot: false }, "7")).resolves.toBe(true);
    expect(autoroutes.canWatch).toHaveBeenCalledWith(7, { userId: "u1", isRoot: false });
  });

  it("refuses a parameter that is not a recipient id without calling the service", async () => {
    const autoroutes = providerMock<AutorouteWatchService>({ canWatch: vi.fn() });
    const w = recipientAutorouteWatcher(autoroutes);
    await expect(w.authorize!({ userId: "u1", isRoot: false }, "nope")).resolves.toBe(false);
    await expect(w.authorize!({ userId: "u1", isRoot: false }, "1.5")).resolves.toBe(false);
    expect(autoroutes.canWatch).not.toHaveBeenCalled();
  });
});
