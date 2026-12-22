import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ApiError } from "../../../core/common/api-error";
import { DkimKeyEntity } from "../../../core/entities/dkim-key.entity";
import { VirtualAlias } from "../../../core/entities/virtual-alias.entity";
import { VirtualUser } from "../../../core/entities/virtual-user.entity";
import { verifyRelay } from "../../../core/postfix/postfix-relay.verify";
import { PostfixSettingsService, type OutboundView } from "../../../core/postfix/postfix-settings.service";
import { SpfRecordService, spfHolds } from "../spf-record/spf-record.service";
import { askProbe } from "./deliverability.probe";
import { readStoredReport, storeReport } from "./deliverability.store";
import type {
  CheckResult,
  CheckStatus,
  DeliverabilityAnswer,
  DeliverabilityReport,
  ReportOutbound,
} from "./deliverability.types";

// In relay mode the server's own address only sends bounces: its checks no longer count against the domain.
const SENDING_ADDRESS_CHECKS = new Set([
  "ptr-present",
  "ptr-fcrdns",
  "ptr-not-cname",
  "helo-matches-ptr",
  "spf-covers-ip",
  "blocklists",
  "dnswl",
  "ip-neighbourhood",
]);

function asBouncesOnly(check: CheckResult): CheckResult {
  if (!SENDING_ADDRESS_CHECKS.has(check.id) || check.status === "pass") return check;
  return { ...check, status: "pass", params: { ...check.params, relayMode: 1 } };
}

function outboundOf(view: OutboundView): ReportOutbound {
  return {
    mode: view.mode,
    relays: view.mode === "relay" ? view.relays.map((relay) => `${relay.host}:${relay.port}`) : [],
  };
}

// A report kept since before 2.1 was produced in local mode.
function sameOutbound(stored: ReportOutbound | undefined, current: ReportOutbound) {
  return JSON.stringify(stored ?? { mode: "local", relays: [] }) === JSON.stringify(current);
}

@Injectable()
export class DeliverabilityService {
  private readonly log = new Logger(DeliverabilityService.name);

  constructor(
    @InjectRepository(DkimKeyEntity) private readonly dkimKeys: Repository<DkimKeyEntity>,
    @InjectRepository(VirtualUser) private readonly recipients: Repository<VirtualUser>,
    @InjectRepository(VirtualAlias) private readonly aliases: Repository<VirtualAlias>,
    private readonly postfix: PostfixSettingsService,
    private readonly spf: SpfRecordService
  ) {}

  // What the page shows is the stored report, and only the re-run button pays
  // for a new one: a run opens an SMTP session, fetches an HTTPS policy and
  // queries public blocklists in this installation's name, which is not a price
  // to pay for someone who opened the page to read what was found last time.
  async report(domain: string, refresh = false): Promise<DeliverabilityAnswer> {
    if (!refresh) {
      const stored = await readStoredReport(domain);
      if (stored) {
        const current = outboundOf(await this.postfix.outbound());
        return { ...stored, outboundChanged: !sameOutbound(stored.outbound, current) };
      }
    }
    const produced = await this.run(domain);
    await storeReport(produced);
    return { ...produced, outboundChanged: false };
  }

  // The network checks all live in the probe, which speaks from outside every
  // docker network. Two things it cannot know are added here, because they are
  // in this database and nowhere else: the selector the server signs with, which
  // is handed to the probe rather than guessed, and whether the role addresses
  // exist.
  private async run(domain: string): Promise<DeliverabilityReport> {
    const key = await this.dkimKeys.findOne({ where: { domain }, order: { updatedAt: "DESC" } });
    const { report, error } = await askProbe(domain, key?.selector ?? "");

    if (!report) {
      this.log.error(`Deliverability probe unreachable for ${domain}: ${error}`);
      throw new ApiError(
        HttpStatus.SERVICE_UNAVAILABLE,
        "deliverability.probeUnavailable",
        "The deliverability probe did not answer",
        { detail: error ?? "" }
      );
    }

    const outbound = await this.postfix.outbound();
    const relayMode = outbound.mode === "relay";
    const checks: CheckResult[] = [
      ...(relayMode ? report.checks.map(asBouncesOnly) : report.checks),
      ...(relayMode ? await this.relayChecks(domain, outbound) : []),
      ...(await this.roleAddresses(domain)),
    ];
    const counts: Record<CheckStatus, number> = { pass: 0, warn: 0, fail: 0 };
    for (const check of checks) counts[check.status] += 1;

    return {
      domain: report.domain,
      checkedAt: new Date().toISOString(),
      mxHost: report.mxHost,
      mailIp: report.mailIp,
      probedFrom: report.source,
      outbound: outboundOf(outbound),
      counts,
      checks,
    };
  }

  private async relayChecks(domain: string, outbound: OutboundView): Promise<CheckResult[]> {
    const [{ records }, credentials] = await Promise.all([this.spf.txt(domain), this.postfix.relayCredentials()]);
    const published = records[0] ?? null;
    const rows: CheckResult[] = outbound.relays.map((relay, index) => {
      const present = published !== null && spfHolds(published, relay.spf);
      return {
        id: `relay-spf-${index + 1}`,
        section: "dns",
        status: present ? "pass" : "fail",
        evidence: present ? relay.spf : (published ?? "no SPF record"),
        params: { host: relay.host, spf: relay.spf },
      };
    });

    // A refusing relay is not lost mail while another one signs in.
    const verdicts = await Promise.all(credentials.map((relay) => verifyRelay(relay)));
    const anyWorks = verdicts.some((verdict) => verdict.ok);
    verdicts.forEach((verdict, index) => {
      const relay = credentials[index];
      rows.push({
        id: `relay-auth-${index + 1}`,
        section: "server",
        status: verdict.ok ? "pass" : anyWorks ? "warn" : "fail",
        evidence: verdict.ok ? `${relay.host}:${relay.port}` : (verdict.error ?? ""),
        params: { host: relay.host, port: relay.port },
      });
    });
    return rows;
  }

  // RFC 2142: some filters probe these, and a bounce on abuse@ reads as a domain
  // nobody is minding.
  //
  // What counts is whether mail to the address is actually delivered, not
  // whether a row bears its name. Creating a domain provisions a postmaster
  // mailbox that is disabled, so counting rows called the check green on an
  // address every message bounces off, which is the opposite of the truth.
  private async roleAddresses(domain: string): Promise<CheckResult[]> {
    const rows: CheckResult[] = [];
    for (const local of ["postmaster", "abuse"]) {
      const email = `${local}@${domain}`;
      const [existing, deliverable, asAlias] = await Promise.all([
        this.recipients.count({ where: { email } }),
        this.deliverableCount(email),
        this.aliases.count({ where: { source: email } }),
      ]);

      // Held either way: a mailbox postfix delivers to, or an alias pointing at
      // a recipient that is read. The alias is a first-class answer, not a
      // workaround, and the wording says so.
      //
      // An address that exists and refuses mail needs a different move from one
      // that does not exist: enabling a mailbox, rather than creating anything.
      const held = deliverable + asAlias > 0;
      rows.push({
        id: `role-${local}`,
        section: "server",
        status: held ? "pass" : "fail",
        evidence: held ? email : existing > 0 ? `${email} exists but is disabled` : `${email} does not exist`,
        params: { email, disabled: held ? 0 : existing },
      });
    }
    return rows;
  }

  // The conditions postfix itself applies in mysql-virtual-mailboxes.cf. Asking
  // a different question than the server asks is how a diagnostic ends up
  // disagreeing with reality.
  private deliverableCount(email: string): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    return this.recipients
      .createQueryBuilder("recipient")
      .where("recipient.email = :email", { email })
      .andWhere("recipient.active = 1")
      .andWhere("recipient.userStartDate <= :today", { today })
      .andWhere("(recipient.userEndDate IS NULL OR recipient.userEndDate >= :today)", { today })
      .getCount();
  }
}
