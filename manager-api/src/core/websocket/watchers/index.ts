import { DataSource } from "typeorm";
import { AutorouteWatchService } from "../../autoroute/autoroute-watch.service";
import { DomainsService } from "../../../api/domains/domains.service";
import { MailLogsService } from "../../../api/mail-logs/mail-logs.service";
import { Fail2banService } from "../../fail2ban/fail2ban.service";
import { TicketsService } from "../../../api/tickets/tickets.service";
import { JwtAuthService } from "../../auth/jwt/jwt.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { AccountPresenceService } from "../account-presence.service";
import { PostfixService } from "../../postfix/postfix.service";
import { SupervisionRecorderService } from "../../supervision/supervision-recorder.service";
import { dashboardWatcher } from "./dashboard.watcher";
import { diskWatcher } from "./disk.watcher";
import { domainAliasesWatcher } from "./domain-aliases.watcher";
import { domainPostfixWatcher } from "./domain-postfix.watcher";
import { domainQuotaWatcher } from "./domain-quota.watcher";
import { domainRecipientsWatcher } from "./domain-recipients.watcher";
import { domainRspamdWatcher } from "./domain-rspamd.watcher";
import { mailLogWatcher } from "./mail-log.watcher";
import { fail2banWatcher } from "./fail2ban.watcher";
import { notificationsWatcher } from "./notifications.watcher";
import { presenceWatcher } from "./presence.watcher";
import { recipientAutorouteWatcher } from "./recipient-autoroute.watcher";
import { ticketThreadWatcher } from "./ticket-thread.watcher";
import { postfixQueueMessagesWatcher, postfixQueueWatcher } from "./postfix-queue.watcher";
import { rspamdStatsWatcher } from "./rspamd-stats.watcher";
import { sessionsWatcher } from "./sessions.watcher";
import { supervisionWatcher } from "./supervision.watcher";
import { Watcher } from "../watcher.type";

export { MIN_INTERVAL_MS, Watcher } from "../watcher.type";

export interface WatcherDeps {
  dataSource: DataSource;
  domains: DomainsService;
  postfix: PostfixService;
  sessions: JwtAuthService;
  notifications: NotificationsService;
  tickets: TicketsService;
  presence: AccountPresenceService;
  supervision: SupervisionRecorderService;
  mailLogs: MailLogsService;
  fail2ban: Fail2banService;
  autoroutes: AutorouteWatchService;
}

export function buildWatchers(deps: WatcherDeps): Watcher[] {
  const { dataSource } = deps;
  return [
    rspamdStatsWatcher(),
    diskWatcher(deps.domains),
    postfixQueueWatcher(deps.postfix),
    postfixQueueMessagesWatcher(deps.postfix),
    sessionsWatcher(deps.sessions),
    dashboardWatcher(dataSource, deps.domains),
    domainRecipientsWatcher(dataSource),
    domainAliasesWatcher(dataSource),
    domainQuotaWatcher(dataSource),
    domainRspamdWatcher(dataSource),
    domainPostfixWatcher(dataSource, deps.postfix),
    notificationsWatcher(deps.notifications),
    ticketThreadWatcher(deps.tickets),
    recipientAutorouteWatcher(deps.autoroutes),
    presenceWatcher(deps.presence),
    supervisionWatcher(deps.supervision),
    mailLogWatcher(deps.mailLogs),
    fail2banWatcher(deps.fail2ban),
  ];
}
