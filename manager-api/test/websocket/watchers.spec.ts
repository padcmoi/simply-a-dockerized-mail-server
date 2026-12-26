import { describe, it, expect, vi } from "vitest";
import type { DataSource } from "typeorm";
import type { DomainsService } from "../../src/api/domains/domains.service";
import type { JwtAuthService } from "../../src/core/auth/jwt/jwt.service";
import type { PostfixService, QueueName } from "../../src/core/postfix/postfix.service";
import type { NotificationsService } from "../../src/core/notifications/notifications.service";
import type { TicketsService } from "../../src/api/tickets/tickets.service";
import type { AccountPresenceService } from "../../src/core/websocket/account-presence.service";
import type { SupervisionRecorderService } from "../../src/core/supervision/supervision-recorder.service";
import type { MailLogsService } from "../../src/api/mail-logs/mail-logs.service";
import type { Fail2banService } from "../../src/core/fail2ban/fail2ban.service";
import type { AutorouteWatchService } from "../../src/core/autoroute/autoroute-watch.service";
import { buildWatchers } from "../../src/core/websocket/watchers";
import { MIN_INTERVAL_MS } from "../../src/core/websocket/watcher.type";
import { DOMAIN_ACTIONS, GLOBAL_ACTIONS } from "../../src/core/custom-permission-guard/permission-catalog";
import { providerMock } from "../helpers/mocks";

const watchers = buildWatchers({
  dataSource: {} as DataSource,
  domains: providerMock<DomainsService>({}),
  postfix: providerMock<PostfixService>({
    queueMessages: vi.fn(async (queue: QueueName) => ({ queue, total: 0, limit: 500, messages: [], available: true })),
  }),
  sessions: providerMock<JwtAuthService>({}),
  notifications: providerMock<NotificationsService>({}),
  tickets: providerMock<TicketsService>({}),
  presence: providerMock<AccountPresenceService>({}),
  supervision: providerMock<SupervisionRecorderService>({}),
  mailLogs: providerMock<MailLogsService>({
    follow: vi.fn(async (service: "postfix" | "dovecot") => ({ service, from: 0, to: 0, lines: [] })),
  }),
  fail2ban: providerMock<Fail2banService>({ status: vi.fn(() => ({ available: true, jails: [], history: [] })) }),
  autoroutes: providerMock<AutorouteWatchService>({}),
});

describe("websocket watchers", () => {
  it("exposes at least one topic", () => {
    expect(watchers.length).toBeGreaterThan(0);
  });

  it("never declares the same topic twice", () => {
    const topics = watchers.map((w) => w.topic);
    expect(topics).toEqual([...new Set(topics)]);
  });

  // Fail-closed contract: the gateway refuses any topic with no declared
  // permission, so a watcher shipping an empty list would simply be dead.
  // A "self" topic is the one exception: it carries the subscriber's own data
  // and is authorized on identity (param === userId), not on a permission.
  it.each(watchers.filter((w) => w.scope !== "self" && !w.authorize).map((w) => [w.topic, w] as const))(
    "%s declares at least one permission",
    (_topic, watcher) => {
      expect(watcher.permissions.length).toBeGreaterThan(0);
      for (const entry of watcher.permissions) expect(entry.actions.length).toBeGreaterThan(0);
    }
  );

  // An unparameterized "self" topic would have no identity to match against,
  // so the gateway would hand the same stream to every subscriber.
  it.each(watchers.filter((w) => w.scope === "self").map((w) => [w.topic, w] as const))(
    "%s is a parameterized self topic",
    (_topic, watcher) => {
      expect(watcher.parameterized).toBe(true);
    }
  );

  // A parameterized topic that owns its authorization answers per row, so it is
  // meaningless without the row id the subscriber asked for. A non-parameterized
  // authorized topic (e.g. presence) authorizes globally and needs no param.
  it.each(watchers.filter((w) => w.authorize && w.parameterized).map((w) => [w.topic, w] as const))(
    "%s keeps its parameter for its own authorization",
    (_topic, watcher) => {
      expect(watcher.parameterized).toBe(true);
    }
  );

  // A typo in a resource or action would silently deny every account forever
  // (assertOne throws on an unknown pair), so pin them to the catalog matching
  // the watcher's scope: domain-scoped topics against DOMAIN_ACTIONS, the rest
  // against GLOBAL_ACTIONS.
  it.each(watchers.map((w) => [w.topic, w] as const))("%s only uses permissions the catalog defines", (_topic, watcher) => {
    const catalog: Record<string, readonly string[]> = watcher.scope === "domain" ? DOMAIN_ACTIONS : GLOBAL_ACTIONS;
    for (const entry of watcher.permissions) {
      const actions = catalog[entry.resource];
      expect(actions, `unknown resource "${entry.resource}" for scope ${watcher.scope ?? "global"}`).toBeDefined();
      for (const action of entry.actions) {
        expect(actions, `unknown action "${entry.resource}:${action}"`).toContain(action);
      }
    }
  });

  it.each(watchers.map((w) => [w.topic, w] as const))("%s never asks for a poll faster than the floor", (_topic, watcher) => {
    if (watcher.intervalMs !== undefined) expect(watcher.intervalMs).toBeGreaterThanOrEqual(MIN_INTERVAL_MS);
  });

  it("gates mail-log exactly like the REST route it mirrors, one topic per log", async () => {
    const watcher = watchers.find((w) => w.topic === "mail-log");
    expect(watcher?.parameterized).toBe(true);
    expect(watcher?.permissions).toEqual([{ resource: "supervision", actions: ["access", "view-mail-logs"] }]);
    expect(await watcher?.fn("dovecot")).toEqual({ service: "dovecot", from: 0, to: 0, lines: [] });
    expect(await watcher?.fn("../../etc/passwd")).toBeNull();
  });

  it("gates postfix-queue-messages exactly like the REST route it mirrors, one topic per queue", async () => {
    const watcher = watchers.find((w) => w.topic === "postfix-queue-messages");
    expect(watcher?.parameterized).toBe(true);
    expect(watcher?.permissions).toEqual([{ resource: "postfix", actions: ["access", "view-postfix-queue"] }]);
    expect(await watcher?.fn("deferred")).toEqual({ queue: "deferred", total: 0, limit: 500, messages: [], available: true });
    expect(await watcher?.fn("../../etc")).toBeNull();
    expect(await watcher?.fn("maildrop")).toBeNull();
  });

  it("gates fail2ban exactly like the REST route it mirrors", () => {
    const watcher = watchers.find((w) => w.topic === "fail2ban");
    expect(watcher?.permissions).toEqual([{ resource: "fail2ban", actions: ["access", "view-fail2ban-jails"] }]);
    expect(watcher?.fn()).toEqual({ available: true, jails: [], history: [] });
  });

  it("gates supervision-machine exactly like the live REST route it mirrors", () => {
    const watcher = watchers.find((w) => w.topic === "supervision-machine");
    expect(watcher?.permissions).toEqual([{ resource: "supervision", actions: ["access", "view-machine-metrics"] }]);
  });

  it("gates rspamd-stats exactly like the REST route it mirrors", () => {
    const watcher = watchers.find((w) => w.topic === "rspamd-stats");
    expect(watcher?.permissions).toEqual([{ resource: "rspamd", actions: ["access", "view-rspamd-stats"] }]);
  });
});
