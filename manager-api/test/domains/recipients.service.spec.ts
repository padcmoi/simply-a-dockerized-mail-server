import { describe, it, expect, beforeEach, vi } from "vitest";
import { NotFoundException } from "@nestjs/common";
import type { Repository } from "typeorm";
import { RecipientsService } from "../../src/api/domains/recipients/recipients.service";
import { ApiError } from "../../src/core/common/api-error";
import type { CreateRecipientDto } from "../../src/api/domains/recipients/recipients.validation";
import type { PaginationQuery } from "../../src/core/common/pagination.validation";
import { VirtualDomain } from "../../src/core/entities/virtual-domain.entity";
import { Account } from "../../src/core/entities/account.entity";
import { VirtualQuotaUser } from "../../src/core/entities/virtual-quota-user.entity";
import { VirtualUser } from "../../src/core/entities/virtual-user.entity";
import type { MailStorageService } from "../../src/core/mail-storage/mail-storage.service";
import type { DelegationsService } from "../../src/api/domains/delegations/delegations.service";
import { type Loose, providerMock, repoMock } from "../helpers/mocks";
import type { ActivityLogService } from "../../src/core/activity/activity-log.service";
import type { AutorouteService } from "../../src/core/autoroute/autoroute.service";

// No openssl process is spawned: the crypt helper is replaced with a
// deterministic, synchronous double so a saved `password` is assertable.
vi.mock("../../src/core/common/sha512-crypt", () => ({
  sha512crypt: vi.fn(async (plain: string) => `hashed:${plain}`),
}));

const FQDN = "example.com";

// A valid PaginationQuery: offset/sortDir always survive parsing; an absent
// limit selects the legacy unpaginated path.
const q = (over: Partial<PaginationQuery> = {}): PaginationQuery => ({ offset: 0, sortDir: "desc", ...over });

// Chainable QueryBuilder double, shared by `list` (paginated) and `headroom`.
// Every builder step returns the same object; terminals carry sane defaults a
// test overrides when it asserts a specific value.
function makeQb() {
  const qb: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ["leftJoin", "addSelect", "select", "where", "andWhere", "orderBy", "addOrderBy", "skip", "take"]) {
    qb[m] = vi.fn(() => qb);
  }
  qb.getCount = vi.fn(async () => 0);
  qb.getRawAndEntities = vi.fn(async () => ({ entities: [], raw: [] }));
  qb.getRawOne = vi.fn(async () => ({ allocated: "0" }));
  return qb;
}

// Resolve a promise expected to reject, returning the thrown error.
async function rejection(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error("expected the promise to reject, but it resolved");
}

const activityMock = () => providerMock<ActivityLogService>({ record: vi.fn(async () => undefined) });

describe("RecipientsService", () => {
  let recipients: ReturnType<typeof makeRecipientsRepo>;
  let domains: Loose<Repository<VirtualDomain>>;
  let recipientQuotas: Loose<Repository<VirtualQuotaUser>>;
  let accounts: Loose<Repository<Account>>;
  let storage: Loose<MailStorageService>;
  let delegations: Loose<DelegationsService>;
  let activity: Loose<ActivityLogService>;
  let autoroutes: Loose<AutorouteService>;
  let qb: ReturnType<typeof makeQb>;
  let svc: RecipientsService;

  function makeRecipientsRepo() {
    const repo = repoMock<VirtualUser>();
    // Echo the saved row (the DB default), mirroring the original double.
    repo.save.mockImplementation(async (x: object) => x);
    repo.createQueryBuilder.mockReturnValue(qb);
    return repo;
  }

  beforeEach(() => {
    qb = makeQb();
    recipients = makeRecipientsRepo();
    domains = repoMock<VirtualDomain>();
    recipientQuotas = repoMock<VirtualQuotaUser>();
    accounts = repoMock<Account>();
    storage = providerMock<MailStorageService>({ removeRecipient: vi.fn() });
    delegations = providerMock<DelegationsService>({ reservedForAccountsBytes: vi.fn(async () => 0) });
    activity = activityMock();
    autoroutes = providerMock<AutorouteService>({ state: vi.fn(), setEnabledFolders: vi.fn() });
    svc = new RecipientsService(recipients, domains, recipientQuotas, accounts, storage, delegations, activity, autoroutes);
  });

  describe("resolveDomain", () => {
    it("returns the parent's FQDN", async () => {
      domains.findOne.mockResolvedValue({ id: 1, domain: FQDN });
      await expect(svc.resolveDomain(1)).resolves.toBe(FQDN);
      expect(domains.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it("404s on an unknown parent", async () => {
      domains.findOne.mockResolvedValue(null);
      await expect(svc.resolveDomain(9)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("list (legacy, no limit)", () => {
    it("returns rows ordered by email with usedBytes attached (matched + back-filled '0')", async () => {
      recipients.find.mockResolvedValue([{ email: "a@example.com" }, { email: "b@example.com" }]);
      recipientQuotas.find.mockResolvedValue([{ email: "a@example.com", bytes: "123" }]);

      const res = await svc.list(FQDN, q());

      expect(recipients.find).toHaveBeenCalledWith({ where: { domain: FQDN }, order: { email: "ASC" } });
      expect(res).toEqual([
        { email: "a@example.com", usedBytes: "123", reserved: null },
        { email: "b@example.com", usedBytes: "0", reserved: null },
      ]);
    });

    it("says which rows are the reserved mailboxes", async () => {
      recipients.find.mockResolvedValue([
        { email: `postmaster@${FQDN}` },
        { email: `DMARC_reports@${FQDN}` },
        { email: `dmarc_reports@other.test` },
      ]);
      recipientQuotas.find.mockResolvedValue([]);
      const res = (await svc.list(FQDN, q())) as { reserved: string | null }[];
      expect(res.map((row) => row.reserved)).toEqual(["postmaster", "dmarc_reports", null]);
    });

    it("skips the quota lookup entirely for an empty domain", async () => {
      recipients.find.mockResolvedValue([]);
      const res = await svc.list(FQDN, q());
      expect(res).toEqual([]);
      expect(recipientQuotas.find).not.toHaveBeenCalled();
    });
  });

  describe("list (paginated)", () => {
    it("searches over the mailbox and its owner, sorts on the joined usedBytes column, and maps raw usedBytes (missing -> '0')", async () => {
      qb.getCount.mockResolvedValueOnce(2);
      qb.getRawAndEntities.mockResolvedValueOnce({
        entities: [
          { id: 1, email: "a@example.com" },
          { id: 2, email: "b@example.com" },
        ],
        raw: [{ usedBytes: "999", ownerEmail: "owner@example.com" }, {}],
      });

      const res = await svc.list(FQDN, q({ limit: 10, search: "jd", sortBy: "usedBytes", sortDir: "asc" }));

      expect(qb.where).toHaveBeenCalledWith("r.domain = :domain", { domain: FQDN });
      expect(qb.andWhere).toHaveBeenCalledWith("(r.email LIKE :search OR o.email LIKE :search)", { search: "%jd%" });
      expect(qb.orderBy).toHaveBeenCalledWith("usedBytes", "ASC");
      expect(qb.skip).toHaveBeenCalledWith(0);
      expect(qb.take).toHaveBeenCalledWith(10);
      expect(res).toEqual({
        items: [
          { id: 1, email: "a@example.com", usedBytes: "999", ownerEmail: "owner@example.com", reserved: null },
          { id: 2, email: "b@example.com", usedBytes: "0", ownerEmail: null, reserved: null },
        ],
        total: 2,
      });
    });

    // The owner lives in `accounts`, not in `virtual_users`, so the sort has to
    // reach the joined address rather than the `owner_id` uuid the row carries.
    it("sorts on the joined owner address when sortBy is ownerEmail", async () => {
      qb.getCount.mockResolvedValueOnce(0);
      qb.getRawAndEntities.mockResolvedValueOnce({ entities: [], raw: [] });

      await svc.list(FQDN, q({ limit: 10, sortBy: "ownerEmail", sortDir: "asc" }));

      expect(qb.orderBy).toHaveBeenCalledWith("ownerEmail", "ASC");
      expect(qb.orderBy).not.toHaveBeenCalledWith("r.ownerEmail", "ASC");
    });

    it("sorts on the creation date with the id as a stable tie-breaker", async () => {
      await svc.list(FQDN, q({ limit: 10, sortBy: "createdAt", sortDir: "desc" }));
      expect(qb.orderBy).toHaveBeenCalledWith("r.createdAt", "DESC");
      expect(qb.addOrderBy).toHaveBeenCalledWith("r.id", "DESC");
    });

    it("sorts on whether today falls inside the validity window", async () => {
      await svc.list(FQDN, q({ limit: 10, sortBy: "validity", sortDir: "asc" }));
      expect(qb.addSelect).toHaveBeenCalledWith(expect.stringContaining("CURDATE()"), "validNow");
      expect(qb.orderBy).toHaveBeenCalledWith("validNow", "ASC");
      expect(qb.addOrderBy).toHaveBeenCalledWith("r.id", "ASC");
    });

    it("without a search term, falls back to the id column on an unknown sortBy and orders on r.<col>", async () => {
      qb.getCount.mockResolvedValueOnce(0);
      qb.getRawAndEntities.mockResolvedValueOnce({ entities: [], raw: [] });

      await svc.list(FQDN, q({ limit: 25, offset: 25, sortBy: "bogus" }));

      expect(qb.andWhere).not.toHaveBeenCalled();
      expect(qb.orderBy).toHaveBeenCalledWith("r.id", "DESC");
      expect(qb.skip).toHaveBeenCalledWith(25);
      expect(qb.take).toHaveBeenCalledWith(25);
    });
  });

  describe("get", () => {
    it("returns a recipient scoped to its domain", async () => {
      recipients.findOne.mockResolvedValue({ id: 5, email: "jdoe@example.com" });
      await expect(svc.get(5, FQDN)).resolves.toMatchObject({ id: 5 });
      expect(recipients.findOne).toHaveBeenCalledWith({ where: { id: 5, domain: FQDN } });
    });

    it("getWithUsage attaches dovecot's usedBytes to the entity", async () => {
      recipients.findOne.mockResolvedValue({ id: 5, email: "jdoe@example.com" });
      recipientQuotas.find.mockResolvedValue([{ email: "jdoe@example.com", bytes: "42" }]);
      await expect(svc.getWithUsage(5, FQDN)).resolves.toMatchObject({ id: 5, usedBytes: "42" });
    });

    it("getWithUsage back-fills usedBytes '0' when the mailbox has no quota row", async () => {
      recipients.findOne.mockResolvedValue({ id: 6, email: "new@example.com" });
      recipientQuotas.find.mockResolvedValue([]);
      await expect(svc.getWithUsage(6, FQDN)).resolves.toMatchObject({ id: 6, usedBytes: "0" });
    });

    it("404s (ApiError recipients.notFound) when absent from the domain", async () => {
      recipients.findOne.mockResolvedValue(null);
      const e = await rejection(svc.get(5, FQDN));
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).getStatus()).toBe(404);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.notFound" });
    });
  });

  describe("headroom", () => {
    it("404s on an unknown domain", async () => {
      domains.findOne.mockResolvedValue(null);
      await expect(svc.headroom(FQDN)).rejects.toBeInstanceOf(NotFoundException);
    });

    it("sums allocations for the whole domain when no recipient is excluded", async () => {
      domains.findOne.mockResolvedValue({ quota: "1000" });
      qb.getRawOne.mockResolvedValueOnce({ allocated: "200" });

      const res = await svc.headroom(FQDN);

      expect(res).toEqual({ domainQuota: 1000, allocated: 200, available: 800 });
      expect(qb.select).toHaveBeenCalledWith("COALESCE(SUM(r.quota), 0)", "allocated");
      expect(qb.andWhere).not.toHaveBeenCalled();
    });

    it("excludes the recipient being resized and treats a null aggregate as 0", async () => {
      domains.findOne.mockResolvedValue({ quota: "1000" });
      qb.getRawOne.mockResolvedValueOnce(null);

      const res = await svc.headroom(FQDN, 7);

      expect(qb.andWhere).toHaveBeenCalledWith("r.id != :id", { id: 7 });
      expect(res).toEqual({ domainQuota: 1000, allocated: 0, available: 1000 });
    });
  });

  describe("create", () => {
    const dto = (over: Partial<CreateRecipientDto> = {}): CreateRecipientDto => ({
      localPart: "jdoe",
      password: "correcthorse",
      quota: 104857600,
      ...over,
    });

    it("409s when the local-part is postmaster (case-insensitive, reserved)", async () => {
      const e = await rejection(svc.create(dto({ localPart: "Postmaster" }), FQDN));
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).getStatus()).toBe(409);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.postmasterReserved" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("409s when the local-part is dmarc_reports (case-insensitive, reserved)", async () => {
      const e = await rejection(svc.create(dto({ localPart: "DMARC_Reports" }), FQDN));
      expect((e as ApiError).getStatus()).toBe(409);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.dmarcReportsReserved" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("409s on a duplicate address", async () => {
      recipients.findOne.mockResolvedValue({ id: 9 });
      const e = await rejection(svc.create(dto(), FQDN));
      expect((e as ApiError).getStatus()).toBe(409);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.alreadyExists" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("400s (quotaExceedsDomain) when the quota does not fit the domain's headroom", async () => {
      recipients.findOne.mockResolvedValue(null);
      domains.findOne.mockResolvedValue({ quota: "1000000" }); // ~1 MB, less than the requested 100 MB
      const e = await rejection(svc.create(dto(), FQDN));
      expect((e as ApiError).getStatus()).toBe(400);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.quotaExceedsDomain" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("saves a new recipient (active default 1, null end-date, derived email/maildir, hashed password)", async () => {
      recipients.findOne.mockResolvedValue(null);
      domains.findOne.mockResolvedValue({ quota: "1000000000" });

      await svc.create(dto(), FQDN);

      const saved = recipients.save.mock.calls[0][0] as Record<string, unknown>;
      expect(saved).toMatchObject({
        email: "jdoe@example.com",
        domain: FQDN,
        password: "hashed:correcthorse",
        maildir: "example.com/jdoe/",
        quota: "104857600",
        active: 1,
        uid: "vmail",
        gid: "vmail",
        userEndDate: null,
      });
      expect(saved.userStartDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("stores an explicit start date, and 1970-01-01 for an unlimited (null) start", async () => {
      recipients.findOne.mockResolvedValue(null);
      domains.findOne.mockResolvedValue({ quota: "1000000000" });
      await svc.create(dto({ userStartDate: "2030-02-01" }), FQDN);
      expect(recipients.save.mock.calls[0][0]).toMatchObject({ userStartDate: "2030-02-01" });
      await svc.create(dto({ userStartDate: null }), FQDN);
      expect(recipients.save.mock.calls[1][0]).toMatchObject({ userStartDate: "1970-01-01" });
    });

    it("400s (windowReversed) when the end date comes before the start date", async () => {
      recipients.findOne.mockResolvedValue(null);
      domains.findOne.mockResolvedValue({ quota: "1000000000" });
      const e = await rejection(svc.create(dto({ userStartDate: "2030-02-01", userEndDate: "2030-01-01" }), FQDN));
      expect((e as ApiError).getStatus()).toBe(400);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.windowReversed" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("honours active:false (-> 0) and a provided end-date", async () => {
      recipients.findOne.mockResolvedValue(null);
      domains.findOne.mockResolvedValue({ quota: "1000000000" });

      await svc.create(dto({ active: false, userEndDate: "2027-01-01" }), FQDN);

      expect(recipients.save.mock.calls[0][0]).toMatchObject({ active: 0, userEndDate: "2027-01-01" });
    });
  });

  describe("update", () => {
    const current = (over: Record<string, unknown> = {}) => ({
      id: 5,
      email: "jdoe@example.com",
      domain: FQDN,
      password: "old",
      quota: "1048576",
      active: 1,
      userEndDate: null,
      ...over,
    });

    it("403s (postmasterImmutable) for postmaster@<domain>", async () => {
      recipients.findOne.mockResolvedValue(current({ email: `postmaster@${FQDN}` }));
      const e = await rejection(svc.update(5, {}, FQDN));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.postmasterImmutable" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("403s (dmarcReportsImmutable) for dmarc_reports@<domain>", async () => {
      recipients.findOne.mockResolvedValue(current({ email: `dmarc_reports@${FQDN}` }));
      const e = await rejection(svc.update(5, { active: false }, FQDN));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.dmarcReportsImmutable" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("400s (quotaBelowUsage) when the new quota is under what the mailbox already stores", async () => {
      recipients.findOne.mockResolvedValue(current({ quota: "104857600" }));
      recipientQuotas.findOne.mockResolvedValue({ bytes: "5000000" }); // ~5 MB used
      const e = await rejection(svc.update(5, { quota: 1048576 }, FQDN));
      expect((e as ApiError).getStatus()).toBe(400);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.quotaBelowUsage" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("400s (quotaExceedsDomain) when a raised quota does not fit the domain", async () => {
      recipients.findOne.mockResolvedValue(current({ quota: "1048576" }));
      recipientQuotas.findOne.mockResolvedValue({ bytes: "0" });
      domains.findOne.mockResolvedValue({ quota: "2000000" }); // ~2 MB headroom, request is 100 MB
      const e = await rejection(svc.update(5, { quota: 104857600 }, FQDN));
      expect((e as ApiError).getStatus()).toBe(400);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.quotaExceedsDomain" });
    });

    it("shrinking a quota bypasses the domain-fit check (headroom never consulted); a mailbox with no quota row yet reads as 0 used", async () => {
      recipients.findOne.mockResolvedValue(current({ quota: "104857600" }));
      recipientQuotas.findOne.mockResolvedValue(null); // dovecot never delivered here -> used treated as 0

      await svc.update(5, { quota: 52428800, active: true }, FQDN);

      // The resize bypass means assertQuotaFitsDomain returns before headroom,
      // so no parent lookup and no aggregate query ran.
      expect(domains.findOne).not.toHaveBeenCalled();
      expect(recipients.createQueryBuilder).not.toHaveBeenCalled();
      expect(recipients.save.mock.calls[0][0]).toMatchObject({ quota: "52428800", active: 1 });
    });

    it("applies password, a raised (fitting) quota, active:false and end-date, then saves", async () => {
      recipients.findOne.mockResolvedValue(current({ quota: "1048576", active: 1 }));
      recipientQuotas.findOne.mockResolvedValue({ bytes: "1000" });
      domains.findOne.mockResolvedValue({ quota: "1000000000" });

      await svc.update(5, { password: "newpass", quota: 104857600, active: false, userEndDate: "2027-06-01" }, FQDN);

      expect(recipients.save.mock.calls[0][0]).toMatchObject({
        password: "hashed:newpass",
        quota: "104857600",
        active: 0,
        userEndDate: "2027-06-01",
      });
    });

    it("updates the start date, storing an unlimited start as 1970-01-01", async () => {
      recipients.findOne.mockResolvedValue(current({ userStartDate: "2026-01-01" }));
      await svc.update(5, { userStartDate: null }, FQDN);
      expect(recipients.save.mock.calls[0][0]).toMatchObject({ userStartDate: "1970-01-01" });
    });

    it("400s (windowReversed) when the new end date comes before the stored start", async () => {
      recipients.findOne.mockResolvedValue(current({ userStartDate: "2030-06-01" }));
      const e = await rejection(svc.update(5, { userEndDate: "2030-01-01" }, FQDN));
      expect((e as ApiError).getStatus()).toBe(400);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.windowReversed" });
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("with no quota in the body, never touches the usage/domain checks", async () => {
      recipients.findOne.mockResolvedValue(current({ active: 1 }));

      await svc.update(5, { active: false }, FQDN);

      expect(recipientQuotas.findOne).not.toHaveBeenCalled();
      expect(domains.findOne).not.toHaveBeenCalled();
      expect(recipients.save.mock.calls[0][0]).toMatchObject({ active: 0 });
    });
  });

  describe("autoroute", () => {
    const row = (over: Record<string, unknown> = {}) => ({
      id: 5,
      email: "jdoe@example.com",
      domain: FQDN,
      maildir: "example.com/jdoe/",
      ...over,
    });
    const state = {
      folders: [
        { name: "Factures", enabled: true },
        { name: "Perso", enabled: false },
      ],
      rules: [{ sender: "a@b.fr", folder: "Factures", condition: null, disabled: false, folderEnabled: true }],
    };

    it("reads the auto-routing of a recipient of the domain from its maildir", async () => {
      recipients.findOne.mockResolvedValue(row());
      autoroutes.state.mockResolvedValue(state);

      expect(await svc.autoroute(5, FQDN)).toEqual(state);
      expect(recipients.findOne).toHaveBeenCalledWith({ where: { id: 5, domain: FQDN } });
      expect(autoroutes.state).toHaveBeenCalledWith("example.com/jdoe/");
    });

    it("404s and touches no file for a recipient outside the domain", async () => {
      recipients.findOne.mockResolvedValue(null);
      const read = await rejection(svc.autoroute(5, FQDN));
      const write = await rejection(svc.setAutorouteFolders(5, FQDN, ["Factures"]));
      expect((read as ApiError).getStatus()).toBe(404);
      expect((write as ApiError).getStatus()).toBe(404);
      expect(autoroutes.state).not.toHaveBeenCalled();
      expect(autoroutes.setEnabledFolders).not.toHaveBeenCalled();
    });

    it("writes the folders, then journals the ones left enabled", async () => {
      recipients.findOne.mockResolvedValue(row());
      autoroutes.setEnabledFolders.mockResolvedValue({ state, deletedRules: 0 });

      expect(await svc.setAutorouteFolders(5, FQDN, ["Factures"])).toEqual(state);
      expect(autoroutes.setEnabledFolders).toHaveBeenCalledWith("example.com/jdoe/", ["Factures"], []);
      expect(activity.record).toHaveBeenCalledWith({
        action: "autoroute.folders-updated",
        entity: { type: "recipient", id: 5, label: "jdoe@example.com" },
        details: { folders: ["Factures"] },
      });
    });

    it("passes the folders switched off along and journals how many rules went with them", async () => {
      recipients.findOne.mockResolvedValue(row());
      autoroutes.setEnabledFolders.mockResolvedValue({ state, deletedRules: 2 });

      await svc.setAutorouteFolders(5, FQDN, ["Factures"], ["Perso"]);

      expect(autoroutes.setEnabledFolders).toHaveBeenCalledWith("example.com/jdoe/", ["Factures"], ["Perso"]);
      expect(activity.record).toHaveBeenCalledWith(
        expect.objectContaining({ details: { folders: ["Factures"], deletedRules: 2 } })
      );
    });

    it("403s (postmasterImmutable / dmarcReportsImmutable) for the mailboxes managed automatically", async () => {
      recipients.findOne.mockResolvedValueOnce(row({ email: `postmaster@${FQDN}` }));
      const postmaster = await rejection(svc.setAutorouteFolders(5, FQDN, []));
      recipients.findOne.mockResolvedValueOnce(row({ email: `dmarc_reports@${FQDN}` }));
      const dmarc = await rejection(svc.setAutorouteFolders(5, FQDN, []));
      expect((postmaster as ApiError).getResponse()).toMatchObject({ code: "recipients.postmasterImmutable" });
      expect((dmarc as ApiError).getResponse()).toMatchObject({ code: "recipients.dmarcReportsImmutable" });
      expect((dmarc as ApiError).getStatus()).toBe(403);
      expect(autoroutes.setEnabledFolders).not.toHaveBeenCalled();
    });

    it("journals nothing when the folders are refused", async () => {
      recipients.findOne.mockResolvedValue(row());
      autoroutes.setEnabledFolders.mockRejectedValue(new Error("unknown folder"));

      await expect(svc.setAutorouteFolders(5, FQDN, ["Nope"])).rejects.toThrow("unknown folder");
      expect(activity.record).not.toHaveBeenCalled();
    });
  });

  describe("remove", () => {
    it("403s (dmarcReportsUndeletable) for dmarc_reports@<domain>", async () => {
      recipients.findOne.mockResolvedValue({ id: 1, email: `dmarc_reports@${FQDN}`, maildir: `${FQDN}/dmarc_reports/` });
      const e = await rejection(svc.remove(1, FQDN));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.dmarcReportsUndeletable" });
      expect(storage.removeRecipient).not.toHaveBeenCalled();
    });

    it("lets a look-alike address that is not the reserved one be deleted", async () => {
      recipients.findOne.mockResolvedValue({ id: 2, email: `dmarc_reports_old@${FQDN}`, maildir: `${FQDN}/dmarc_reports_old/` });
      await expect(svc.remove(2, FQDN)).resolves.toEqual({ ok: true });
    });

    it("403s (postmasterUndeletable) for postmaster@<domain>", async () => {
      recipients.findOne.mockResolvedValue({ id: 1, email: `postmaster@${FQDN}`, maildir: `${FQDN}/postmaster/` });
      const e = await rejection(svc.remove(1, FQDN));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.postmasterUndeletable" });
      expect(recipientQuotas.delete).not.toHaveBeenCalled();
      expect(storage.removeRecipient).not.toHaveBeenCalled();
    });

    it("deletes the quota row first, then the user row, then the mail on disk", async () => {
      const row = { id: 5, email: "jdoe@example.com", maildir: "example.com/jdoe/", quota: "104857600" };
      recipients.findOne.mockResolvedValue(row);

      const res = await svc.remove(5, FQDN);

      expect(recipientQuotas.delete).toHaveBeenCalledWith({ email: "jdoe@example.com" });
      expect(recipients.remove).toHaveBeenCalledWith(row);
      expect(storage.removeRecipient).toHaveBeenCalledWith("example.com/jdoe/", "jdoe@example.com");
      expect(res).toEqual({ ok: true });

      const quotaDelete = recipientQuotas.delete.mock.invocationCallOrder[0];
      const rowRemove = recipients.remove.mock.invocationCallOrder[0];
      const diskRemove = storage.removeRecipient.mock.invocationCallOrder[0];
      expect(quotaDelete).toBeLessThan(rowRemove);
      expect(rowRemove).toBeLessThan(diskRemove);
    });
  });

  describe("assignOwner / clearOwner", () => {
    it("assigns an unassigned recipient after checking the account exists", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: null, email: `j@${FQDN}` });
      accounts.findOne.mockResolvedValue({ id: "acc-1" });
      const saved = await svc.assignOwner(9, FQDN, "acc-1");
      expect(accounts.findOne).toHaveBeenCalledWith({ where: { id: "acc-1" } });
      expect(saved.ownerId).toBe("acc-1");
    });

    it("hands a recipient that already has an owner to the new account", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: "other", email: `j@${FQDN}` });
      accounts.findOne.mockResolvedValue({ id: "acc-1" });
      const saved = await svc.assignOwner(9, FQDN, "acc-1");
      expect(saved.ownerId).toBe("acc-1");
    });

    it("403s (postmasterUnassignable) and never touches accounts for the postmaster mailbox", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: null, email: `postmaster@${FQDN}` });
      const e = await rejection(svc.assignOwner(9, FQDN, "acc-1"));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.postmasterUnassignable" });
      expect(accounts.findOne).not.toHaveBeenCalled();
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("403s (dmarcReportsUnassignable) and never touches accounts for the dmarc_reports mailbox", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: null, email: `dmarc_reports@${FQDN}` });
      const e = await rejection(svc.assignOwner(9, FQDN, "acc-1"));
      expect((e as ApiError).getStatus()).toBe(403);
      expect((e as ApiError).getResponse()).toMatchObject({ code: "recipients.dmarcReportsUnassignable" });
      expect(accounts.findOne).not.toHaveBeenCalled();
    });

    it("404s when the target account does not exist", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: null, email: `j@${FQDN}` });
      accounts.findOne.mockResolvedValue(null);
      await expect(svc.assignOwner(9, FQDN, "ghost")).rejects.toBeInstanceOf(NotFoundException);
      expect(recipients.save).not.toHaveBeenCalled();
    });

    it("clearOwner releases the owner and journals who held it", async () => {
      recipients.findOne.mockResolvedValue({ id: 9, domain: FQDN, ownerId: "acc-1", email: `j@${FQDN}` });
      accounts.findOne.mockResolvedValue({ email: "owner@example.test" });
      const saved = await svc.clearOwner(9, FQDN);
      expect(saved.ownerId).toBeNull();
      expect(activity.record).toHaveBeenCalledWith({
        action: "recipients.owner-cleared",
        subjectId: "acc-1",
        entity: { type: "recipient", id: 9, label: `j@${FQDN}` },
        details: { email: "owner@example.test", changes: { owner: { from: "owner@example.test", to: null } } },
      });
    });
  });
});
