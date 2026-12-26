import { execSync } from "child_process";
import { join } from "path";
import { describe, it, expect } from "vitest";
import { APP_GUARD } from "@nestjs/core";
import { scanAll, contractLine } from "../helpers/route-scanner";
import { ALL_CONTROLLERS } from "../helpers/controllers";
import { AppModule } from "../../src/app.module";
import { CombinedAuthGuard } from "../../src/core/auth/auth.guard";
import { GlobalPermissionGuard } from "../../src/core/custom-permission-guard/global-permission.guard";
import { DomainPermissionGuard } from "../../src/core/custom-permission-guard/domain-permission.guard";
import { GLOBAL_ACTIONS, DOMAIN_ACTIONS } from "../../src/core/custom-permission-guard/permission-catalog";

const routes = scanAll(ALL_CONTROLLERS);

// The ONLY routes reachable with no authentication at all. Anything else must
// require auth. A new public route forces a conscious edit of this list, which
// is the whole point: a silently public route is exactly the vulnerability this
// suite exists to catch. `GET /config/theme` is here deliberately: the login
// screen is painted with the server theme, and the interface's own server reads
// it before it has anyone to be authenticated as. It exposes colours. The two
// `GET /branding` routes are here for the same reason: the sign-in screen shows
// the logo of the server, and they expose that logo and nothing else.
const EXPECTED_PUBLIC = [
  "GET /api/v1/accounts/invite/:token",
  "GET /api/v1/accounts/invite/:token/email-exists",
  "GET /api/v1/config/theme",
  "GET /api/v1/branding",
  "GET /api/v1/branding/:kind",
  "GET /api/v1/health",
  "GET /api/v1",
  "POST /api/v1/accounts/invite/:token/accept",
  "GET /api/v1/auth/passport/providers",
  "GET /api/v1/auth/passport/:provider",
  "GET /api/v1/auth/passport/:provider/callback",
  "POST /api/v1/auth/passport/exchange",
  "POST /api/v1/auth/jwt/login",
  "POST /api/v1/auth/jwt/login/two-factor",
  "POST /api/v1/auth/jwt/login/mfa",
  "POST /api/v1/auth/jwt/login/mfa/method",
  "POST /api/v1/auth/jwt/login/mfa/resend",
  "POST /api/v1/auth/jwt/logout",
  "POST /api/v1/auth/jwt/refresh",
  "POST /api/v1/internal/alert",
  "POST /api/v1/internal/backup/report",
  "GET /api/v1/backups/download/:token",
].sort();

// Authenticated but intentionally carrying NO ACL requirement: the self-scoped
// "my own ..." routes, the two bulk-membership routes whose root-only rule is
// enforced inside GroupsService (empty @RequireGlobalPermissions on purpose),
// and the root-only /config/* routes guarded by RootGuard (a hard isRoot check,
// not an ACL permission).
// Every other authenticated route MUST declare a permission requirement.
const EXPECTED_NO_ACL_AUTHED = [
  "GET /api/v1/backups",
  "GET /api/v1/backups/files",
  "GET /api/v1/backups/runs",
  "GET /api/v1/backups/runs/:id/log",
  "POST /api/v1/backups/files/:name/download-link",
  "POST /api/v1/backups/files/:name/retrieve",
  "PUT /api/v1/backups/config",
  "POST /api/v1/backups/config",
  "DELETE /api/v1/backups/config",
  "DELETE /api/v1/auth/jwt/me/sessions/:id",
  "DELETE /api/v1/auth/jwt/me/two-factor",
  "GET /api/v1/auth/jwt/me/activity",
  "GET /api/v1/auth/jwt/me/activity/actions",
  "GET /api/v1/auth/jwt/me/security-question",
  "PUT /api/v1/auth/jwt/me/security-question",
  "GET /api/v1/auth/jwt/me/networks",
  "DELETE /api/v1/auth/jwt/me/networks/:countryCode/:asn",
  "GET /api/v1/auth/jwt/me/two-factor",
  "POST /api/v1/auth/jwt/me/two-factor/enable",
  "POST /api/v1/auth/jwt/me/two-factor/recovery-codes",
  "POST /api/v1/auth/jwt/me/two-factor/setup",
  "DELETE /api/v1/groups/:id/members/all",
  "DELETE /api/v1/my-space/aliases/:id",
  "DELETE /api/v1/my-space/recipients/:id",
  "DELETE /api/v1/notifications",
  "DELETE /api/v1/notifications/:id",
  "GET /api/v1/auth/jwt/me",
  "GET /api/v1/auth/jwt/me/groups/:id/permissions",
  "GET /api/v1/auth/jwt/me/overview",
  "GET /api/v1/auth/jwt/me/permissions",
  "GET /api/v1/auth/jwt/me/sessions",
  "GET /api/v1/auth/jwt/me/sessions/history",
  "GET /api/v1/config/alert",
  "GET /api/v1/config/general",
  "GET /api/v1/config/general/tlds",
  "GET /api/v1/config/login-risk",
  "GET /api/v1/config/mail",
  "GET /api/v1/config/mail-cadence",
  "GET /api/v1/config/postfix",
  "GET /api/v1/config/supervision",
  "GET /api/v1/config/passport",
  "GET /api/v1/config/tickets",
  "GET /api/v1/my-space/aliases/:id",
  "GET /api/v1/my-space/delegations",
  "GET /api/v1/my-space/recipients/:id",
  "GET /api/v1/my-space/recipients/:id/autoroute",
  "GET /api/v1/my-space/theme",
  "GET /api/v1/notifications",
  "GET /api/v1/notifications/feed",
  "GET /api/v1/notifications/preferences",
  "PATCH /api/v1/auth/jwt/me",
  "PATCH /api/v1/auth/jwt/me/password",
  "PATCH /api/v1/my-space/aliases/:id",
  "PATCH /api/v1/my-space/recipients/:id",
  "POST /api/v1/config/mail/disable",
  "POST /api/v1/config/mail/select",
  "POST /api/v1/config/mail/test",
  "POST /api/v1/config/mail/verify",
  "POST /api/v1/config/postfix/relay-spf",
  "POST /api/v1/config/postfix/relay-test",
  "POST /api/v1/accounts/invite/:token/claim",
  "POST /api/v1/groups/:id/members/all",
  "POST /api/v1/my-space/domains/:domainId/aliases",
  "POST /api/v1/my-space/domains/:domainId/recipients",
  "PUT /api/v1/my-space/recipients/:id/autoroute",
  "POST /api/v1/notifications/:id/read",
  "POST /api/v1/notifications/:id/unread",
  "POST /api/v1/notifications/read-all",
  "PUT /api/v1/config/alert",
  "PUT /api/v1/config/general",
  "PUT /api/v1/config/login-risk",
  "PUT /api/v1/config/mail",
  "PUT /api/v1/config/mail-cadence",
  "PUT /api/v1/config/postfix",
  "PUT /api/v1/config/supervision",
  "PUT /api/v1/config/theme",
  "PUT /api/v1/config/passport",
  "PUT /api/v1/config/passport/providers/:provider",
  "DELETE /api/v1/config/passport/providers/:provider",
  "DELETE /api/v1/protection/:type/:id",
  "PUT /api/v1/config/tickets",
  "PUT /api/v1/my-space/theme",
  "PUT /api/v1/notifications/preferences",
].sort();

describe("auth/ACL cartography (security contract)", () => {
  it("registers the global authentication guard app-wide", () => {
    const providers = (Reflect.getMetadata("providers", AppModule) as { provide?: unknown; useClass?: unknown }[]) ?? [];
    const appGuard = providers.find((p) => p && p.provide === APP_GUARD);
    expect(appGuard).toBeDefined();
    expect(appGuard?.useClass).toBe(CombinedAuthGuard);
  });

  it("locks the full auth/ACL cartography of every route", () => {
    // Snapshot of every route's auth strategy, guards and required permissions.
    // Any drift (a dropped guard, a changed action, a new route) fails here and
    // must be reviewed, not rubber-stamped.
    expect(routes.map(contractLine)).toMatchSnapshot();
  });

  it("exposes exactly the allowlisted public routes", () => {
    const publicPaths = routes
      .filter((r) => r.public)
      .map((r) => r.path)
      .sort();
    expect(publicPaths).toEqual(EXPECTED_PUBLIC);
  });

  it("has every authenticated route enforce an ACL unless explicitly exempt", () => {
    const unguarded = routes
      .filter((r) => !r.public && r.global.length === 0 && r.domain.length === 0 && r.serviceEnforced.length === 0)
      .map((r) => r.path)
      .sort();
    expect(unguarded).toEqual(EXPECTED_NO_ACL_AUTHED);
  });

  it("guards every domain-tier route with both permission guards and a :domainId param", () => {
    for (const r of routes.filter((r) => r.domain.length > 0)) {
      expect(r.guards).toContain(GlobalPermissionGuard.name);
      expect(r.guards).toContain(DomainPermissionGuard.name);
      expect(r.hasDomainIdParam).toBe(true);
    }
  });

  it("declares only permissions that exist in the catalog", () => {
    const checkGlobal = (resource: string, actions: readonly string[]) => {
      const known = (GLOBAL_ACTIONS as Record<string, readonly string[]>)[resource];
      expect(known).toBeDefined();
      for (const a of actions) expect(known).toContain(a);
    };
    const checkDomain = (resource: string, actions: readonly string[]) => {
      const known = (DOMAIN_ACTIONS as Record<string, readonly string[]>)[resource];
      expect(known).toBeDefined();
      for (const a of actions) expect(known).toContain(a);
    };
    for (const r of routes) {
      for (const e of r.global) checkGlobal(e.resource, e.actions);
      for (const e of r.serviceEnforced) checkGlobal(e.resource, e.actions);
      for (const e of r.domain) checkDomain(e.resource, e.actions);
    }
  });

  it("has every source controller registered in the cartography", () => {
    // A controller not in ALL_CONTROLLERS would be invisible to this whole
    // suite, so cross-check the count against the source tree.
    const out = execSync("grep -rl '@Controller(' src --include='*.ts'", {
      cwd: join(__dirname, "..", ".."),
      encoding: "utf8",
    });
    const sourceCount = out.trim().split("\n").filter(Boolean).length;
    expect(ALL_CONTROLLERS.length).toBe(sourceCount);
  });
});
