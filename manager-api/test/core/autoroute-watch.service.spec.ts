import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AutorouteJanitorService } from "../../src/core/autoroute/autoroute-janitor.service";
import { AutorouteWatchService } from "../../src/core/autoroute/autoroute-watch.service";
import type { AutorouteService } from "../../src/core/autoroute/autoroute.service";
import { VirtualDomain } from "../../src/core/entities/virtual-domain.entity";
import { VirtualUser } from "../../src/core/entities/virtual-user.entity";
import { type CpgMock, type Loose, cpgMock, providerMock, repoMock } from "../helpers/mocks";
import type { Repository } from "typeorm";

const RECIPIENT = { id: 1, email: "jdoe@example.com", domain: "example.com", maildir: "example.com/jdoe/", ownerId: "owner" };
const DOMAIN = { id: 4, domain: "example.com", ownerId: "domain-owner" };
const forbidden = () => Promise.reject(new Error("forbidden"));

describe("AutorouteWatchService", () => {
  let recipients: Loose<Repository<VirtualUser>>;
  let domains: Loose<Repository<VirtualDomain>>;
  let cpg: CpgMock;
  let autoroutes: Loose<AutorouteService>;
  let janitor: Loose<AutorouteJanitorService>;
  let svc: AutorouteWatchService;

  beforeEach(() => {
    recipients = repoMock<VirtualUser>();
    domains = repoMock<VirtualDomain>();
    cpg = cpgMock();
    autoroutes = providerMock<AutorouteService>({ state: vi.fn() });
    janitor = providerMock<AutorouteJanitorService>({ tidy: vi.fn() });
    svc = new AutorouteWatchService(recipients, domains, cpg, autoroutes, janitor);
    recipients.findOne.mockResolvedValue(RECIPIENT);
    domains.findOne.mockResolvedValue(DOMAIN);
    cpg.guard.assertOne.global.mockImplementation(forbidden);
    cpg.guard.assertOne.domain.mockImplementation(forbidden);
  });

  describe("canWatch", () => {
    it("lets root, the mailbox's owner and the domain's owner follow it without a permission check", async () => {
      await expect(svc.canWatch(1, { userId: "someone", isRoot: true })).resolves.toBe(true);
      await expect(svc.canWatch(1, { userId: "owner", isRoot: false })).resolves.toBe(true);
      await expect(svc.canWatch(1, { userId: "domain-owner", isRoot: false })).resolves.toBe(true);
      expect(cpg.guard.assertOne.global).not.toHaveBeenCalled();
      expect(recipients.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(domains.findOne).toHaveBeenCalledWith({ where: { domain: "example.com" } });
    });

    it("lets an account follow it with domains:access, domain:access and recipients:view-recipient on its domain", async () => {
      cpg.guard.assertOne.global.mockResolvedValue(undefined);
      cpg.guard.assertOne.domain.mockResolvedValue(undefined);
      await expect(svc.canWatch(1, { userId: "admin", isRoot: false })).resolves.toBe(true);
      expect(cpg.guard.assertOne.global).toHaveBeenCalledWith("admin", "domains", { acrud: ["access"] });
      expect(cpg.guard.assertOne.domain).toHaveBeenCalledWith("admin", 4, "domain", { acrud: ["access"] });
      expect(cpg.guard.assertOne.domain).toHaveBeenCalledWith("admin", 4, "recipients", {
        acrud: ["access", "view-recipient"],
      });
    });

    it("refuses an account missing recipients:view-recipient on the domain", async () => {
      cpg.guard.assertOne.global.mockResolvedValue(undefined);
      cpg.guard.assertOne.domain.mockImplementation((_user: string, _domainId: number, resource: string) =>
        resource === "recipients" ? forbidden() : Promise.resolve()
      );
      await expect(svc.canWatch(1, { userId: "admin", isRoot: false })).resolves.toBe(false);
    });

    it("refuses an account with no grant at all, and anyone on a recipient that does not exist", async () => {
      await expect(svc.canWatch(1, { userId: "stranger", isRoot: false })).resolves.toBe(false);
      recipients.findOne.mockResolvedValue(null);
      await expect(svc.canWatch(9, { userId: "someone", isRoot: true })).resolves.toBe(false);
    });
  });

  describe("stateOf", () => {
    it("tidies the folders renamed or deleted from the mailbox, then reads its auto-routing", async () => {
      const state = { folders: [{ name: "test123", enabled: false }], rules: [] };
      janitor.tidy.mockResolvedValue({ renamed: [], deleted: [], unlisted: [] });
      autoroutes.state.mockResolvedValue(state);
      await expect(svc.stateOf(1)).resolves.toEqual(state);
      expect(janitor.tidy).toHaveBeenCalledWith(RECIPIENT);
      expect(autoroutes.state).toHaveBeenCalledWith("example.com/jdoe/");
      expect(janitor.tidy.mock.invocationCallOrder[0]).toBeLessThan(autoroutes.state.mock.invocationCallOrder[0] ?? 0);
    });

    it("serves nothing once the recipient is gone", async () => {
      recipients.findOne.mockResolvedValue(null);
      await expect(svc.stateOf(1)).resolves.toBeNull();
      expect(janitor.tidy).not.toHaveBeenCalled();
      expect(autoroutes.state).not.toHaveBeenCalled();
    });
  });
});
