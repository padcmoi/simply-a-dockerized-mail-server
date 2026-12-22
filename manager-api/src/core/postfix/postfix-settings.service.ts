import { HttpStatus, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomBytes } from "crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "fs/promises";
import { join } from "path";
import { In, Repository } from "typeorm";
import { decryptSecret, encryptSecret } from "../auth/api-token/api-token.cipher";
import { ApiError } from "../common/api-error";
import { DMARC_SENDING_KEY } from "../dmarc/dmarc-settings.service";
import { AppSetting, type AppSettingType } from "../entities/app-setting.entity";
import { PostfixRelay } from "../entities/postfix-relay.entity";
import { VirtualDomain } from "../entities/virtual-domain.entity";
import { verifyRelay, type RelayCredentials, type RelayVerdict } from "./postfix-relay.verify";
import {
  OUTBOUND_MODES,
  postfixSettingsSchema,
  type OutboundDto,
  type OutboundMode,
  type PostfixSettingsDto,
  type PostfixUpdateDto,
  type RelayProvider,
  type RelayTestDto,
} from "./postfix-settings.validation";

export type PostfixApplyState = "applied" | "pending" | "error" | "unknown";

export interface PostfixApplyStatus {
  state: PostfixApplyState;
  appliedVersion: number | null;
  appliedAt: string | null;
  checkedAt: string | null;
  error: string | null;
  // What postfix runs with, read from its own configuration: null before 2.1.
  outboundMode: OutboundMode | null;
}

export interface RelayView {
  id: string;
  provider: RelayProvider;
  host: string;
  port: number;
  username: string;
  spf: string;
  hasSecret: boolean;
}

export interface OutboundView {
  mode: OutboundMode;
  relays: RelayView[];
  // The DMARC report settings' switch that sends the aggregate reports: in relay mode they go out through the relays.
  dmarcReports: boolean;
}

export interface PostfixSettingsView {
  settings: PostfixSettingsDto;
  outbound: OutboundView;
  version: number;
  hostname: string;
  domains: string[];
  status: PostfixApplyStatus;
}

export type PostfixSettingsField = keyof PostfixSettingsDto | "outbound" | "dmarcReports";

export interface PostfixSettingsUpdate {
  view: PostfixSettingsView;
  changed: PostfixSettingsField[];
}

const KEYS: Record<keyof PostfixSettingsDto, { key: string; type: AppSettingType }> = {
  bounceSenderLocal: { key: "postfix_bounce_sender_local", type: "string" },
  bounceSenderDomain: { key: "postfix_bounce_sender_domain", type: "string" },
  delayWarningHours: { key: "postfix_delay_warning_hours", type: "number" },
  maximalQueueLifetimeDays: { key: "postfix_maximal_queue_lifetime_days", type: "number" },
};

const VERSION_KEY = "postfix_settings_version";
const OUTBOUND_MODE_KEY = "postfix_outbound_mode";

export const POSTFIX_SETTINGS_DEFAULTS: PostfixSettingsDto = {
  bounceSenderLocal: "mailer-daemon",
  bounceSenderDomain: "",
  delayWarningHours: 0,
  maximalQueueLifetimeDays: 3,
};

export const POSTFIX_MANAGED_PATH = "/var/lib/postfix-managed";

// Postfix only: the keys never go into settings.json, which is world-readable.
export const RELAY_CREDENTIALS_FILE = "relay-credentials.json";

interface StoredRelay {
  id: string;
  provider: RelayProvider;
  host: string;
  port: number;
  username: string;
  spf: string;
  secret: string;
}

interface StoredOutbound {
  mode: OutboundMode;
  relays: StoredRelay[];
  dmarcReports: boolean;
}

function pepper() {
  const value = process.env.MANAGER_API_TOKEN_PEPPER;
  if (!value) throw new Error("MANAGER_API_TOKEN_PEPPER env var is required");
  return value;
}

function publicPart(relay: StoredRelay) {
  return { provider: relay.provider, host: relay.host, port: relay.port, username: relay.username, spf: relay.spf };
}

@Injectable()
export class PostfixSettingsService implements OnModuleInit {
  private readonly log = new Logger(PostfixSettingsService.name);
  private readonly settingsDir = join(POSTFIX_MANAGED_PATH, "settings");
  private readonly statusFile = join(POSTFIX_MANAGED_PATH, "status", "status.json");

  constructor(
    @InjectRepository(AppSetting) private readonly settingsRepo: Repository<AppSetting>,
    @InjectRepository(VirtualDomain) private readonly domainsRepo: Repository<VirtualDomain>,
    @InjectRepository(PostfixRelay) private readonly relaysRepo: Repository<PostfixRelay>
  ) {}

  async onModuleInit() {
    try {
      const { settings, outbound, version } = await this.read();
      await this.project(settings, outbound, version);
    } catch (err) {
      this.log.warn(`Could not write the Postfix settings file: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async get(): Promise<PostfixSettingsView> {
    const { settings, outbound, version } = await this.read();
    const [domains, status] = await Promise.all([this.hostedDomains(), this.status(version)]);
    return {
      settings,
      outbound: this.outboundView(outbound),
      version,
      hostname: process.env.MAIL_HOSTNAME ?? "",
      domains,
      status,
    };
  }

  async outbound(): Promise<OutboundView> {
    return this.outboundView((await this.read()).outbound);
  }

  async relayCredentials(): Promise<RelayCredentials[]> {
    const { outbound } = await this.read();
    if (outbound.mode !== "relay") return [];
    return outbound.relays.map((relay) => this.credentialsOf(relay));
  }

  async update(input: PostfixUpdateDto): Promise<PostfixSettingsUpdate> {
    const { outbound: outboundInput, ...settingsInput } = input;
    const next: PostfixSettingsDto = { ...settingsInput, bounceSenderDomain: settingsInput.bounceSenderDomain.toLowerCase() };
    if (next.bounceSenderDomain && !(await this.hostedDomains()).includes(next.bounceSenderDomain)) {
      throw new ApiError(
        HttpStatus.BAD_REQUEST,
        "postfix.domainNotHosted",
        `${next.bounceSenderDomain} is not an active domain hosted on this server`,
        { domain: next.bounceSenderDomain }
      );
    }
    const current = await this.read();
    const nextOutbound = outboundInput ? this.resolveOutbound(outboundInput, current.outbound) : current.outbound;
    const changed: PostfixSettingsField[] = (Object.keys(KEYS) as (keyof PostfixSettingsDto)[]).filter(
      (field) => next[field] !== current.settings[field]
    );
    if (outboundInput && this.outboundChanged(current.outbound, nextOutbound, outboundInput)) changed.push("outbound");
    // Not a Postfix setting: it makes no new version.
    const dmarcChanged = nextOutbound.dmarcReports !== current.outbound.dmarcReports;
    if (dmarcChanged) {
      await this.settingsRepo.upsert(
        [{ key: DMARC_SENDING_KEY, typeField: "boolean", value: String(nextOutbound.dmarcReports) }],
        ["key"]
      );
    }
    const recorded: PostfixSettingsField[] = dmarcChanged ? [...changed, "dmarcReports"] : changed;
    if (!changed.length) return { view: await this.get(), changed: recorded };

    const version = current.version + 1;
    const rows: Pick<AppSetting, "key" | "typeField" | "value">[] = [
      ...(Object.entries(KEYS) as [keyof PostfixSettingsDto, (typeof KEYS)[keyof PostfixSettingsDto]][]).map(([field, spec]) => ({
        key: spec.key,
        typeField: spec.type,
        value: String(next[field]),
      })),
      { key: OUTBOUND_MODE_KEY, typeField: "string", value: nextOutbound.mode },
      { key: VERSION_KEY, typeField: "number", value: String(version) },
    ];
    await this.relaysRepo.manager.transaction(async (manager) => {
      await manager.upsert(AppSetting, rows, ["key"]);
      if (changed.includes("outbound")) {
        await manager.createQueryBuilder().delete().from(PostfixRelay).execute();
        if (nextOutbound.relays.length) {
          await manager.insert(
            PostfixRelay,
            nextOutbound.relays.map(({ secret, ...relay }, position) => ({ ...relay, position, secretCipher: secret }))
          );
        }
      }
    });
    await this.project(next, nextOutbound, version);
    return { view: await this.get(), changed: recorded };
  }

  async testRelay(input: RelayTestDto): Promise<RelayVerdict> {
    const host = input.host.toLowerCase();
    let password = input.secret;
    if (password === undefined) {
      const { outbound } = await this.read();
      const stored = outbound.relays.find((relay) => relay.id === input.id && relay.host === host && relay.port === input.port);
      if (!stored) {
        throw new ApiError(HttpStatus.BAD_REQUEST, "postfix.relaySecretMissing", `No key is stored for ${host}`, { host });
      }
      password = this.credentialsOf(stored).password;
    }
    return verifyRelay({ host, port: input.port, username: input.username, password });
  }

  private resolveOutbound(input: OutboundDto, current: StoredOutbound): StoredOutbound {
    const relays = input.relays.map((relay): StoredRelay => {
      const host = relay.host.toLowerCase();
      const previous = relay.id ? current.relays.find((stored) => stored.id === relay.id) : undefined;
      // Kept across a change of host, the key would be handed to another server.
      const kept = previous && previous.host === host && previous.port === relay.port ? previous.secret : null;
      const secret = relay.secret !== undefined ? encryptSecret(relay.secret, pepper()) : kept;
      if (!secret) {
        throw new ApiError(HttpStatus.BAD_REQUEST, "postfix.relaySecretMissing", `No key is stored for ${host}`, { host });
      }
      return {
        id: previous?.id ?? randomBytes(8).toString("hex"),
        provider: relay.provider,
        host,
        port: relay.port,
        username: relay.username,
        spf: relay.spf.toLowerCase(),
        secret,
      };
    });
    return { mode: input.mode, relays, dmarcReports: input.dmarcReports ?? current.dmarcReports };
  }

  private outboundChanged(current: StoredOutbound, next: StoredOutbound, input: OutboundDto) {
    if (current.mode !== next.mode) return true;
    if (input.relays.some((relay) => relay.secret !== undefined)) return true;
    return JSON.stringify(current.relays.map(publicPart)) !== JSON.stringify(next.relays.map(publicPart));
  }

  private outboundView(outbound: StoredOutbound): OutboundView {
    return {
      mode: outbound.mode,
      relays: outbound.relays.map((relay) => ({ id: relay.id, ...publicPart(relay), hasSecret: relay.secret.length > 0 })),
      dmarcReports: outbound.dmarcReports,
    };
  }

  private credentialsOf(relay: StoredRelay): RelayCredentials {
    const password = decryptSecret(relay.secret, pepper());
    if (password === null) {
      throw new Error(
        `The key of the relay ${relay.host} can no longer be read: MANAGER_API_TOKEN_PEPPER changed since it was saved`
      );
    }
    return { host: relay.host, port: relay.port, username: relay.username, password };
  }

  private async read(): Promise<{ settings: PostfixSettingsDto; outbound: StoredOutbound; version: number }> {
    const [rows, relays] = await Promise.all([
      this.settingsRepo.find({
        where: {
          key: In([...Object.values(KEYS).map((spec) => spec.key), VERSION_KEY, OUTBOUND_MODE_KEY, DMARC_SENDING_KEY]),
        },
      }),
      this.relaysRepo.find({ order: { position: "ASC" } }),
    ]);
    const stored = new Map(rows.map((row) => [row.key, row.value]));
    const raw = (field: keyof PostfixSettingsDto) => stored.get(KEYS[field].key);
    const num = (value: string | undefined, fallback: number) => {
      const n = Number(value);
      return value !== undefined && value !== "" && Number.isInteger(n) ? n : fallback;
    };
    const candidate = {
      bounceSenderLocal: raw("bounceSenderLocal") ?? POSTFIX_SETTINGS_DEFAULTS.bounceSenderLocal,
      bounceSenderDomain: raw("bounceSenderDomain") ?? POSTFIX_SETTINGS_DEFAULTS.bounceSenderDomain,
      delayWarningHours: num(raw("delayWarningHours"), POSTFIX_SETTINGS_DEFAULTS.delayWarningHours),
      maximalQueueLifetimeDays: num(raw("maximalQueueLifetimeDays"), POSTFIX_SETTINGS_DEFAULTS.maximalQueueLifetimeDays),
    };
    const parsed = postfixSettingsSchema.safeParse(candidate);
    return {
      settings: parsed.success ? parsed.data : { ...POSTFIX_SETTINGS_DEFAULTS },
      outbound: this.readOutbound(stored.get(OUTBOUND_MODE_KEY), relays, stored.get(DMARC_SENDING_KEY) === "true"),
      version: Math.max(0, num(stored.get(VERSION_KEY), 0)),
    };
  }

  // Nothing stored (2.0), or relay mode without a relay, reads as local.
  private readOutbound(mode: string | undefined, rows: PostfixRelay[], dmarcReports: boolean): StoredOutbound {
    const relays = rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      host: row.host,
      port: row.port,
      username: row.username,
      spf: row.spf,
      secret: row.secretCipher,
    }));
    const known = OUTBOUND_MODES.find((candidate) => candidate === mode) ?? "local";
    return { mode: known === "relay" && relays.length ? "relay" : "local", relays, dmarcReports };
  }

  async hostedDomains(): Promise<string[]> {
    const rows = await this.domainsRepo.find({ select: { domain: true }, where: { active: 1 }, order: { domain: "ASC" } });
    return rows.map((row) => row.domain.toLowerCase());
  }

  // Written before settings.json, whose change makes postfix read them.
  private async project(settings: PostfixSettingsDto, outbound: StoredOutbound, version: number) {
    await mkdir(this.settingsDir, { recursive: true });
    const relays = outbound.mode === "relay" ? outbound.relays : [];
    if (relays.length) {
      await this.writeAtomic(
        RELAY_CREDENTIALS_FILE,
        { version, relays: relays.map((relay) => this.credentialsOf(relay)) },
        0o600
      );
    } else {
      await rm(join(this.settingsDir, RELAY_CREDENTIALS_FILE), { force: true });
    }
    await this.writeAtomic(
      "settings.json",
      {
        version,
        ...settings,
        outboundMode: relays.length ? "relay" : "local",
        relays: relays.map((relay) => ({ host: relay.host, port: relay.port, username: relay.username })),
      },
      0o644
    );
  }

  private async writeAtomic(name: string, content: object, mode: number) {
    const target = join(this.settingsDir, name);
    const tmp = join(this.settingsDir, `.${name}.tmp`);
    await writeFile(tmp, `${JSON.stringify(content, null, 2)}\n`, { mode });
    await chmod(tmp, mode);
    await rename(tmp, target);
  }

  private async status(version: number): Promise<PostfixApplyStatus> {
    const unknown: PostfixApplyStatus = {
      state: "unknown",
      appliedVersion: null,
      appliedAt: null,
      checkedAt: null,
      error: null,
      outboundMode: null,
    };
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(await readFile(this.statusFile, "utf8")) as Record<string, unknown>;
    } catch {
      return unknown;
    }
    const text = (value: unknown) => (typeof value === "string" && value ? value : null);
    const appliedVersion = typeof data.appliedVersion === "number" ? data.appliedVersion : null;
    const checkedVersion = typeof data.version === "number" ? data.version : null;
    const error = checkedVersion === version ? text(data.error) : null;
    const state: PostfixApplyState = error ? "error" : appliedVersion === version ? "applied" : "pending";
    const mode = data.outboundMode;
    const outboundMode = mode === "local" || mode === "relay" ? mode : null;
    return { state, appliedVersion, appliedAt: text(data.appliedAt), checkedAt: text(data.checkedAt), error, outboundMode };
  }
}
