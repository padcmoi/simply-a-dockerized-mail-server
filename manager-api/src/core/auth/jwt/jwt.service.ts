import { ConflictException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash, randomBytes } from "crypto";
import { In, IsNull, MoreThan, Not, Repository } from "typeorm";
import { PaginationQuery, resolveSearchColumn, resolveSortColumn } from "../../common/pagination.validation";
import { scryptHash, scryptVerify } from "../../common/scrypt";
import { ApiError } from "../../common/api-error";
import { IpLocation } from "../../geoip/geoip.service";
import { Account } from "../../entities/account.entity";
import { ACCOUNT_GENDERS, AccountGender, AccountProfile, composeDisplayName } from "../../entities/account-profile.entity";
import { GroupMember } from "../../entities/group-member.entity";
import { Group } from "../../entities/group.entity";
import { RefreshToken } from "../../entities/refresh-token.entity";
import { GeocodingService } from "../../geocoding/geocoding.service";
import { MailSettingsService } from "../../mailer/mail-settings.service";
import { TwoFactorChallengeStore } from "../two-factor/two-factor-challenge.store";
import { TwoFactorService } from "../two-factor/two-factor.service";
import { LoginRiskService } from "../mfa/login-risk.service";
import { MfaMethod } from "../mfa/mfa-challenge.store";
import { MfaLoginService } from "../mfa/mfa-login.service";
import { MfaService } from "../mfa/mfa.service";
import { ChangeMyPasswordDto, UpdateProfileDto } from "./jwt.validation";
import { changesOf } from "../../activity/activity-changes";
import { ActivityLogService, type ActivityAction } from "../../activity/activity-log.service";

// Columns the session-history list may sort by, mapped to their real SQL
// expressions (never interpolate the raw request value -- see resolveSortColumn).
// Matches api-token-access.service.ts, the other list that is always a page.
const DEFAULT_PAGE_SIZE = 25;

export const SESSIONS_SORTABLE_COLUMNS = ["createdAt", "expiresAt", "revokedAt"] as const;
const SESSIONS_SORT_EXPR: Record<(typeof SESSIONS_SORTABLE_COLUMNS)[number], string> = {
  createdAt: "t.created_at",
  expiresAt: "t.expires_at",
  revokedAt: "t.revoked_at",
};

// The two columns a `searchBy` may name, matching what the free-text search
// spans when it names none. The list shows the user agent as a device label,
// which is read out of the string this matches whole.
export const SESSIONS_SEARCHABLE_COLUMNS = ["userAgent", "ip"] as const;
const SESSIONS_SEARCH_EXPR: Record<(typeof SESSIONS_SEARCHABLE_COLUMNS)[number], string> = {
  userAgent: "t.user_agent LIKE :s",
  ip: "t.ip LIKE :s",
};

export type ProfileResponse = {
  id: string;
  email: string;
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  gender: AccountGender | null;
  /** The titles the API accepts, so the interface never hardcodes the list. */
  genders: readonly AccountGender[];
  /** False for an account created by an external sign-in: it has none yet. */
  hasPassword: boolean;
  locale: string | null;
  avatarUrl: string | null;
  phone: string | null;
  addressLine: string | null;
  addressComplement: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  latitude: string | null;
  longitude: string | null;
  isRoot: boolean;
  mailEnabled: boolean;
  /** Whether every sign-in of this account asks for a code from its authenticator app. */
  twoFactorEnabled: boolean;
  /**
   * Whether the account has a security question on record. False is what the
   * interface reads to send it and set one before anything else: it is the
   * only way back in for a server that cannot send mail.
   */
  securityQuestionSet: boolean;
  groups: { id: string; name: string }[];
};

const ACCESS_TTL = Number(process.env.MANAGER_JWT_ACCESS_TTL ?? 900);
const REFRESH_TTL = Number(process.env.MANAGER_JWT_REFRESH_TTL ?? 2_592_000);

@Injectable()
export class JwtAuthService {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(Account) private readonly accounts: Repository<Account>,
    @InjectRepository(AccountProfile) private readonly profiles: Repository<AccountProfile>,
    @InjectRepository(Group) private readonly groups: Repository<Group>,
    @InjectRepository(GroupMember) private readonly groupMembers: Repository<GroupMember>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly geocoding: GeocodingService,
    private readonly mailSettings: MailSettingsService,
    private readonly twoFactor: TwoFactorService,
    private readonly challenges: TwoFactorChallengeStore,
    private readonly activity: ActivityLogService,
    private readonly mfa: MfaService,
    private readonly risk: LoginRiskService,
    private readonly mfaLogin: MfaLoginService
  ) {}

  // The tail every way in shares, whichever strategy proved the identity: the
  // password form, or a provider. Everything downstream of a session -- its
  // device row, the `sid` binding, the API keys the account can mint -- is
  // therefore identical, and nothing knows which door was used.
  //
  // One factor is not a session when the account asks for two: what goes back
  // then is a challenge, opaque and short-lived, and the session opens only
  // once `completeTwoFactor` has seen a code for it. This sits here, on the
  // shared tail, so a provider sign-in is asked for its code exactly as the
  // password form is.
  // A sign-in from far away asks for one more proof, but only when the account
  // has no authenticator app: that app is already the strongest answer there
  // is, and asking for a mailed code on top of it would add nothing.
  async openSessionFor(account: Account, ua?: string, ip?: string) {
    const where = await this.risk.locate(ip);
    const { suspicious } = await this.risk.assess(account, where);
    // The authenticator app answers the distance and the operator on its own:
    // an account that carries one is never asked for a code by mail or its
    // question on top, so a suspicious sign-in costs it nothing beyond the code
    // it was going to type anyway. The journal still says where it came from.
    if (await this.twoFactor.isEnabled(account.id)) {
      if (suspicious) await this.mfaLogin.noteTwoFactor(account, suspicious);
      const { challenge, expiresAt } = this.challenges.mint(account.id);
      return { twoFactorRequired: true as const, challenge, expiresAt: expiresAt.toISOString() };
    }
    if (suspicious) {
      const asked = await this.mfaLogin.open(account, suspicious);
      if (asked) return asked;
    }
    return this.finishSession(account, ua, ip, where);
  }

  // The far-away sign-in's second step: the challenge names the account whose
  // password was accepted, the code or the answer proves the rest. The address
  // it came from is then one the account knows, so the next sign-in from there
  // walks straight in.
  async completeMfa(challenge: string, answer: string, ua?: string, ip?: string) {
    const accountId = await this.mfaLogin.verify(challenge, answer);
    const account = await this.accounts.findOne({ where: { id: accountId, enabled: 1 } });
    if (!account) throw new UnauthorizedException("This account is disabled");
    return this.finishSession(account, ua, ip);
  }

  resendMfaCode(challenge: string) {
    return this.mfaLogin.resend(challenge);
  }

  switchMfaMethod(challenge: string, method: MfaMethod) {
    return this.mfaLogin.switchTo(challenge, method);
  }

  // The second step: the challenge names the account whose first factor was
  // accepted, the code proves the second, and only then does the session open.
  // A challenge that is unknown, expired or out of attempts is one answer, so a
  // guess learns nothing about which; a wrong code is another, and the
  // challenge survives it, up to its limit.
  async completeTwoFactor(challenge: string, code: string, ua?: string, ip?: string) {
    const accountId = this.challenges.attempt(challenge);
    if (!accountId) {
      throw new ApiError(HttpStatus.UNAUTHORIZED, "twoFactor.challengeExpired", "Start the sign-in again");
    }
    if (!(await this.twoFactor.verifyForLogin(accountId, code))) {
      await this.activity.record({ action: "auth.two-factor.refused", actorId: accountId });
      throw new ApiError(HttpStatus.BAD_REQUEST, "twoFactor.invalidCode", "This code is not valid");
    }
    this.challenges.settle(challenge);
    const account = await this.accounts.findOne({ where: { id: accountId, enabled: 1 } });
    if (!account) throw new UnauthorizedException("This account is disabled");
    return this.finishSession(account, ua, ip);
  }

  private async finishSession(account: Account, ua?: string, ip?: string, where?: IpLocation | null) {
    account.lastLogin = new Date();
    await this.accounts.save(account);
    await this.activity.record({ action: "auth.login", actorId: account.id });
    const seen = where === undefined ? await this.risk.locate(ip) : where;
    await this.risk.remember(account.id, seen, ip);
    // One live session per device: a re-login from the same device (same UA +
    // IP) revokes that device's earlier still-valid tokens first. Without this
    // every sign-in stacked another active token, so the list showed many
    // "active" rows for a single machine and revoking one left the device
    // logged in through the others. Now the active list mirrors real devices
    // and revoking a session genuinely logs that device out.
    await this.revokeDeviceSessions(account.id, ua, ip);
    return this.issueTokens(account, ua, ip);
  }

  // Revoke every still-live token for one device fingerprint. Skipped when no
  // fingerprint is available (both null), since it could not target a device
  // without also hitting unrelated sign-ins.
  private async revokeDeviceSessions(accountId: string, ua?: string, ip?: string) {
    if (!ua && !ip) return;
    await this.refreshTokens.update(
      { accountId, userAgent: ua ?? IsNull(), ip: ip ?? IsNull(), revokedAt: IsNull() },
      { revokedAt: new Date() }
    );
  }

  async refresh(rawToken: string, ua?: string, ip?: string) {
    const stored = await this.refreshTokens.findOne({
      where: { tokenHash: this.hash(rawToken) },
      relations: ["account"],
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException("Refresh token invalid");
    }
    // Rotate the secret IN PLACE on the same row: a session is one row for its
    // whole life. The previous design revoked this row and inserted a new one on
    // every refresh (i.e. on every tab focus), so a single device piled up an
    // unbounded trail of rows. Rotating in place keeps exactly one row per
    // session -- refreshing never mints a new "active" session -- slides the
    // expiry (a session in use never dies), and updates the device fingerprint,
    // while `createdAt` keeps the original sign-in time. The old secret is
    // overwritten, so a leaked previous token stops working immediately.
    const refreshRaw = randomBytes(48).toString("base64url");
    stored.tokenHash = this.hash(refreshRaw);
    stored.expiresAt = new Date(Date.now() + REFRESH_TTL * 1000);
    if (ua !== undefined) stored.userAgent = ua ?? null;
    if (ip !== undefined) stored.ip = ip ?? null;
    await this.refreshTokens.save(stored);
    return {
      accessToken: await this.signAccessToken(stored.account, stored.id),
      refreshToken: refreshRaw,
      expiresAt: stored.expiresAt.toISOString(),
    };
  }

  async revoke(rawToken: string) {
    const stored = await this.refreshTokens.findOne({
      where: { tokenHash: this.hash(rawToken) },
    });
    if (stored && !stored.revokedAt) {
      stored.revokedAt = new Date();
      await this.refreshTokens.save(stored);
      await this.activity.record({ action: "auth.logout", actorId: stored.accountId });
    }
  }

  async me(accountId: string): Promise<ProfileResponse> {
    const account = await this.accounts.findOne({ where: { id: accountId } });
    if (!account) throw new NotFoundException("Account not found");
    return this.toProfile(account);
  }

  // The caller's currently-live sessions: refresh tokens that are neither revoked
  // nor past expiry, newest first. These are the sign-ins still usable to mint an
  // access token, so this is a small set (one per device). Revoked/expired
  // sign-ins live in the paginated history below. The token hash never leaves.
  async listActiveSessions(accountId: string) {
    const rows = await this.refreshTokens.find({
      where: { accountId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: "DESC" },
    });
    return rows.map((r) => this.toSessionDto(r, true));
  }

  // The caller's inactive sessions (revoked OR expired), paginated + searchable
  // like every other list in the app: this set grows over time (each refresh
  // rotates a token, revoking the old one), so it must never be returned whole.
  // Search matches user agent or IP.
  async listSessionHistory(accountId: string, query: PaginationQuery) {
    const now = new Date();
    const qb = this.refreshTokens
      .createQueryBuilder("t")
      .where("t.account_id = :accountId", { accountId })
      .andWhere("(t.revoked_at IS NOT NULL OR t.expires_at <= :now)", { now });
    if (query.search) {
      const searchBy = resolveSearchColumn(query.searchBy, SESSIONS_SEARCHABLE_COLUMNS);
      const expressions = searchBy ? [SESSIONS_SEARCH_EXPR[searchBy]] : Object.values(SESSIONS_SEARCH_EXPR);
      qb.andWhere(`(${expressions.join(" OR ")})`, { s: `%${query.search}%` });
    }
    const sortBy = resolveSortColumn(query.sortBy, SESSIONS_SORTABLE_COLUMNS, "createdAt");
    qb.orderBy(SESSIONS_SORT_EXPR[sortBy], query.sortDir === "asc" ? "ASC" : "DESC")
      .skip(query.offset)
      // `limit` is optional across the API, where its absence means "the whole
      // list". This endpoint has no such mode: it answers { items, total }, and
      // its own comment above says the set must never be returned whole. Without
      // a fallback the call was `.skip(0).take(undefined)`, which TypeORM
      // refuses outright, so asking for the history with no query string
      // answered 500 instead of its first page.
      .take(query.limit ?? DEFAULT_PAGE_SIZE);
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map((r) => this.toSessionDto(r, false)), total };
  }

  private toSessionDto(r: RefreshToken, active: boolean) {
    // "online now": an active session touched within the last minute is currently
    // in use by someone, as opposed to merely valid but idle. The guard refreshes
    // last_seen_at on each request (throttled), so 60s gives ~1 minute precision.
    const online = active && !!r.lastSeenAt && Date.now() - new Date(r.lastSeenAt).getTime() <= 60_000;
    return {
      id: r.id,
      userAgent: r.userAgent,
      ip: r.ip,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      revokedAt: r.revokedAt,
      lastSeenAt: r.lastSeenAt,
      active,
      online,
    };
  }

  // Revoke one of the caller's own sessions. Scoped by accountId so a caller can
  // never revoke another account's session by guessing an id. Idempotent: an
  // already-revoked session is left as-is. A missing id (or one owned by someone
  // else) is a 404, not a silent success.
  async revokeSession(accountId: string, id: number) {
    const stored = await this.refreshTokens.findOne({ where: { id, accountId } });
    if (!stored) throw new NotFoundException("Session not found");
    if (!stored.revokedAt) {
      stored.revokedAt = new Date();
      await this.refreshTokens.save(stored);
    }
    await this.activity.record({ action: "auth.session.revoked", actorId: accountId, details: { sessionId: id } });
    return { ok: true };
  }

  // Admin overview: one row per account that has any session, with its active
  // and expired/revoked counts and whether an active session is online now
  // (an active session seen within the last minute). Feeds the grouped-by-account
  // sessions page; drilling into an account uses listActiveSessions /
  // listSessionHistory below, which are already scoped by accountId.
  async listSessionsOverview() {
    const now = new Date();
    const raw = await this.refreshTokens
      .createQueryBuilder("t")
      .select("t.account_id", "accountId")
      .addSelect("SUM(CASE WHEN t.revoked_at IS NULL AND t.expires_at > :now THEN 1 ELSE 0 END)", "activeCount")
      .addSelect("SUM(CASE WHEN t.revoked_at IS NOT NULL OR t.expires_at <= :now THEN 1 ELSE 0 END)", "expiredCount")
      // Last-seen is kept per bucket, never mixed: the active bucket feeds the
      // active section's "seen X ago", the expired bucket feeds the expired
      // table's column. An account's expired last-seen must not borrow its
      // active session's.
      .addSelect("MAX(CASE WHEN t.revoked_at IS NULL AND t.expires_at > :now THEN t.last_seen_at END)", "lastActiveSeenAt")
      .addSelect("MAX(CASE WHEN t.revoked_at IS NOT NULL OR t.expires_at <= :now THEN t.last_seen_at END)", "lastExpiredSeenAt")
      .setParameter("now", now)
      .groupBy("t.account_id")
      .getRawMany<{
        accountId: string;
        activeCount: string;
        expiredCount: string;
        lastActiveSeenAt: string | null;
        lastExpiredSeenAt: string | null;
      }>();

    const accountIds = raw.map((r) => r.accountId);
    if (!accountIds.length) return [];
    const [accountRows, profileRows] = await Promise.all([
      this.accounts.findBy({ id: In(accountIds) }),
      this.profiles.find({ where: { accountId: In(accountIds) } }),
    ]);
    const emailById = new Map(accountRows.map((a) => [a.id, a.email]));
    const nameById = new Map(profileRows.map((p) => [p.accountId, composeDisplayName(p.firstName, p.lastName)]));

    return raw
      .map((r) => ({
        accountId: r.accountId,
        email: emailById.get(r.accountId) ?? null,
        displayName: nameById.get(r.accountId) ?? null,
        activeCount: Number(r.activeCount),
        expiredCount: Number(r.expiredCount),
        online: !!r.lastActiveSeenAt && now.getTime() - new Date(r.lastActiveSeenAt).getTime() <= 60_000,
        // Active bucket: last-seen among the account's still-live sessions, for
        // the active section's "seen X ago" once it drops off "online".
        lastSeenAt: r.lastActiveSeenAt ? new Date(r.lastActiveSeenAt).toISOString() : null,
        // Expired bucket: last-seen among the account's expired/revoked sessions,
        // for the expired table's column (never the active session's).
        expiredLastSeenAt: r.lastExpiredSeenAt ? new Date(r.lastExpiredSeenAt).toISOString() : null,
      }))
      .sort((a, b) => b.activeCount - a.activeCount || b.expiredCount - a.expiredCount);
  }

  // Admin "purge history": permanently delete every expired or revoked session
  // row of one account (the ones the history list shows). Live sessions are left
  // untouched -- this only clears the trail, it does not sign anyone out. Returns
  // how many rows were removed.
  async purgeAccountSessionHistory(accountId: string) {
    const now = new Date();
    const res = await this.refreshTokens
      .createQueryBuilder()
      .delete()
      .where("account_id = :accountId", { accountId })
      .andWhere("(revoked_at IS NOT NULL OR expires_at <= :now)", { now })
      .execute();
    await this.recordSessionSweep("auth.sessions.purged", accountId, res.affected ?? 0);
    return { ok: true, purged: res.affected ?? 0 };
  }

  // Admin "kick all": revoke every still-live session of one account in a single
  // call. The auth guard rejects each revoked session's access token on its next
  // request (the sid claim), so the account is signed out everywhere at once.
  async revokeAllActiveSessions(accountId: string) {
    const res = await this.refreshTokens.update(
      { accountId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      { revokedAt: new Date() }
    );
    await this.recordSessionSweep("auth.sessions.revoked-all", accountId, res.affected ?? 0);
    return { ok: true, revoked: res.affected ?? 0 };
  }

  private async recordSessionSweep(action: Extract<ActivityAction, `auth.sessions.${string}`>, accountId: string, count: number) {
    const account = await this.accounts.findOne({ where: { id: accountId } });
    await this.activity.record({
      action,
      subjectId: accountId,
      entity: { type: "account", id: accountId, label: account?.email ?? null },
      details: { count },
    });
  }

  // The current password is verified before anything is written: possessing a
  // session is not possessing the account. 400 with a code rather than 401,
  // because manager-ui answers a 401 by refreshing the session, and a mistyped
  // password must land on the field, not sign anyone out.
  async changePassword(accountId: string, input: ChangeMyPasswordDto) {
    const account = await this.accounts.findOne({ where: { id: accountId } });
    if (!account) throw new NotFoundException("Account not found");
    // An account with no password at all (created by an external sign-in) has
    // nothing to prove: this is where it sets its first one. One that has a
    // password must still hand it over, session or not.
    if (account.password) {
      if (!input.currentPassword || !(await scryptVerify(input.currentPassword, account.password))) {
        throw new ApiError(HttpStatus.BAD_REQUEST, "auth.wrongPassword", "Current password is incorrect");
      }
    }
    account.password = await scryptHash(input.newPassword);
    await this.accounts.save(account);
    await this.activity.record({ action: "auth.password.changed", actorId: accountId });
    return { changed: true };
  }

  async updateProfile(accountId: string, input: UpdateProfileDto): Promise<ProfileResponse> {
    const account = await this.accounts.findOne({ where: { id: accountId } });
    if (!account) throw new NotFoundException("Account not found");

    // email lives on `accounts` (the login identity); everything else is a
    // profile attribute.
    if (input.email !== undefined && input.email !== account.email) {
      const clash = await this.accounts.findOne({ where: { email: input.email, id: Not(accountId) } });
      if (clash) throw new ConflictException(`Email ${input.email} is already used by another account`);
      const previous = account.email;
      account.email = input.email;
      await this.accounts.save(account);
      await this.activity.record({
        action: "auth.email.changed",
        actorId: accountId,
        details: { from: previous, to: input.email },
      });
    }

    const profile = (await this.profiles.findOne({ where: { accountId } })) ?? this.profiles.create({ accountId });
    const before = { ...profile };
    if (input.firstName !== undefined) profile.firstName = input.firstName;
    if (input.lastName !== undefined) profile.lastName = input.lastName;
    if (input.gender !== undefined) profile.gender = input.gender;
    if (input.locale !== undefined) profile.locale = input.locale;
    if (input.avatarUrl !== undefined) profile.avatarUrl = input.avatarUrl;
    if (input.phone !== undefined) profile.phone = input.phone;
    if (input.addressLine !== undefined) profile.addressLine = input.addressLine;
    if (input.addressComplement !== undefined) profile.addressComplement = input.addressComplement;
    if (input.postalCode !== undefined) profile.postalCode = input.postalCode;
    if (input.country !== undefined) profile.country = input.country;
    if (input.city !== undefined) profile.city = input.city;

    // Whenever the city (or country) is touched, refresh the coordinates: a set
    // city gets geocoded (best-effort; null coords if it fails), a cleared city
    // clears them. Kept in the same save so a profile never carries stale coords.
    if (input.city !== undefined || input.country !== undefined) {
      if (profile.city) {
        const coords = await this.geocoding.geocodeCity(profile.city, profile.country);
        profile.latitude = coords?.latitude ?? null;
        profile.longitude = coords?.longitude ?? null;
      } else {
        profile.latitude = null;
        profile.longitude = null;
      }
    }
    await this.profiles.save(profile);
    const fields = (Object.keys(input) as (keyof UpdateProfileDto)[]).filter(
      (key) => key !== "email" && input[key] !== undefined
    );
    if (fields.length) {
      await this.activity.record({
        action: "profile.updated",
        actorId: accountId,
        details: { fields, changes: changesOf(before, profile, { only: fields }) },
      });
    }

    return this.toProfile(account);
  }

  private async toProfile(account: Account): Promise<ProfileResponse> {
    const [profile, memberRows, mailEnabled] = await Promise.all([
      this.profiles.findOne({ where: { accountId: account.id } }),
      this.groupMembers.find({ where: { accountId: account.id } }),
      this.mailSettings.isEnabled(),
    ]);
    const groupIds = memberRows.map((m) => m.groupId);
    const groupRows = groupIds.length ? await this.groups.findBy({ id: In(groupIds) }) : [];
    return {
      id: account.id,
      email: account.email,
      displayName: composeDisplayName(profile?.firstName, profile?.lastName),
      firstName: profile?.firstName ?? null,
      lastName: profile?.lastName ?? null,
      gender: profile?.gender ?? null,
      genders: ACCOUNT_GENDERS,
      hasPassword: !!account.password,
      locale: profile?.locale ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      phone: profile?.phone ?? null,
      addressLine: profile?.addressLine ?? null,
      addressComplement: profile?.addressComplement ?? null,
      city: profile?.city ?? null,
      postalCode: profile?.postalCode ?? null,
      country: profile?.country ?? null,
      latitude: profile?.latitude ?? null,
      longitude: profile?.longitude ?? null,
      isRoot: account.isRoot === 1,
      mailEnabled,
      twoFactorEnabled: await this.twoFactor.isEnabled(account.id),
      securityQuestionSet: await this.mfa.hasQuestion(account.id),
      groups: groupRows.map((g) => ({ id: g.id, name: g.name })),
    };
  }

  // `sid` is the session (refresh token) row id. It rides in the access token so
  // the auth guard can reject the token the instant that session is revoked,
  // instead of letting it live out its 15-minute expiry. The session row id is
  // stable for a session's whole life (refresh rotates the secret in place).
  private signAccessToken(account: Account, sid: number) {
    return this.jwt.signAsync(
      { sub: account.id, email: account.email, isRoot: account.isRoot === 1, sid },
      { secret: process.env.MANAGER_JWT_ACCESS_SECRET, expiresIn: ACCESS_TTL }
    );
  }

  // Login only: opens a brand-new session row. Refresh never calls this (it
  // rotates the existing row), so a session is one row from sign-in to sign-out.
  private async issueTokens(account: Account, userAgent?: string, ip?: string) {
    const refreshRaw = randomBytes(48).toString("base64url");
    const expiresAt = new Date(Date.now() + REFRESH_TTL * 1000);
    // Insert first so the row id (the session id) can go into the access token.
    const inserted = await this.refreshTokens.insert({
      accountId: account.id,
      tokenHash: this.hash(refreshRaw),
      userAgent: userAgent ?? null,
      ip: ip ?? null,
      expiresAt,
      createdAt: new Date(),
    });
    const sid = inserted.identifiers[0]?.id as number;
    return {
      accessToken: await this.signAccessToken(account, sid),
      refreshToken: refreshRaw,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private hash(raw: string) {
    return createHash("sha256").update(raw).digest("hex");
  }
}
