import { formatBytes } from "~/utils/bytes";

// The sentence and the icon of one journal line. The sentence comes from
// `activity.event.<action>` with the object's label interpolated, so "replied
// to ticket {label}" reads as a sentence; an action the interface has not
// caught up with shows its raw name rather than a placeholder key.
const ICONS: [prefix: string, icon: string][] = [
  ["auth.login.refused", "i-lucide-shield-alert"],
  ["auth.login.far", "i-lucide-map-pin"],
  ["auth.mfa", "i-lucide-shield-alert"],
  ["auth.security-question", "i-lucide-shield-question-mark"],
  ["auth.two-factor", "i-lucide-smartphone"],
  ["auth.login", "i-lucide-log-in"],
  ["auth.logout", "i-lucide-log-out"],
  ["auth.session", "i-lucide-monitor-off"],
  ["auth.password", "i-lucide-key-round"],
  ["auth.email", "i-lucide-mail"],
  ["profile", "i-lucide-user-cog"],
  ["accounts", "i-lucide-users"],
  ["domains", "i-lucide-globe"],
  ["dkim", "i-lucide-file-key"],
  ["groups", "i-lucide-users-round"],
  ["config", "i-lucide-sliders-horizontal"],
  ["rspamd", "i-lucide-gauge"],
  ["reject-senders", "i-lucide-ban"],
  ["recipients", "i-lucide-mailbox"],
  ["aliases", "i-lucide-share-2"],
  ["tickets", "i-lucide-life-buoy"],
  ["api-tokens", "i-lucide-key"],
  ["delegations", "i-lucide-user-plus"],
  ["fail2ban", "i-lucide-shield-ban"],
  ["dmarc", "i-lucide-mail-search"],
  ["postfix", "i-lucide-send"],
  ["protection", "i-lucide-shield-check"],
  ["autoroute", "i-lucide-route"],
];

// A dot is a path separator for vue-i18n, so the action's dots are written as
// underscores in the locale files and looked up the same way here.
function keyOf(action: string) {
  return action.replace(/\./g, "_");
}

const MB = 1024 * 1024;

function textOf(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function useActivityLabel() {
  const { t, te, locale } = useI18n();

  // The browser and the system a line was written from, as a reader names them.
  function deviceLabel(ua: string | null) {
    const parsed = parseUserAgent(ua);
    if (parsed.browser && parsed.os) return t("activity.deviceOn", { browser: parsed.browser, os: parsed.os });
    return parsed.browser ?? parsed.os ?? t("activity.unknownDevice");
  }

  function countryName(code: string) {
    if (!code) return "";
    try {
      return new Intl.DisplayNames([locale.value.split("_")[0] ?? "en"], { type: "region" }).of(code) ?? code;
    } catch {
      return code;
    }
  }

  // A size the line carries, in bytes, between brackets; nothing on a line
  // written before the journal kept it.
  function sizeOf(bytes: unknown) {
    return typeof bytes === "number" ? ` (${formatBytes(bytes)})` : "";
  }

  // What a delegation lets its holder create, null being no limit.
  function capsOf(details: Record<string, unknown>) {
    if (typeof details.quotaMb !== "number") return "";
    const count = (value: unknown) => (typeof value === "number" ? String(value) : t("activity.unlimited"));
    const caps = t("activity.caps", {
      recipients: count(details.maxRecipients),
      aliases: count(details.maxAliases),
      quota: formatBytes(details.quotaMb * MB),
    });
    return ` (${caps})`;
  }

  // A choice the line carries, in the reader's language, or nothing when the
  // line predates it.
  function choiceOf(group: string, value: unknown) {
    const key = `activity.${group}.${String(value)}`;
    return value !== undefined && value !== null && te(key) ? t(key) : "";
  }

  // What made a sign-in suspicious, in the reader's language: the distance,
  // the operator, or both. A line written before the operator existed carries
  // no reasons and reads as the distance it always was.
  function whereOf(details: Record<string, unknown>) {
    const reasons = Array.isArray(details.reasons) ? details.reasons : ["distance"];
    const operator =
      typeof details.asnOrg === "string" && details.asnOrg
        ? details.asnOrg
        : typeof details.asn === "number"
          ? `AS${details.asn}`
          : "";
    const parts: string[] = [];
    if (reasons.includes("distance")) {
      parts.push(t("activity.farByDistance", { distanceKm: typeof details.distanceKm === "number" ? details.distanceKm : "" }));
    }
    if (reasons.includes("network")) {
      parts.push(
        t("activity.farByNetwork", {
          operator,
          countryCode: typeof details.countryCode === "string" ? details.countryCode : "",
        })
      );
    }
    if (reasons.includes("expired")) parts.push(t("activity.farByExpired"));
    return parts.join(t("activity.farJoin"));
  }

  function label(row: ActivityRow) {
    const key = `activity.event.${keyOf(row.action)}`;
    if (!te(key)) return row.action;
    const details = row.details ?? {};
    return t(key, {
      label: row.entityLabel ?? "",
      status:
        typeof details.status === "string" && te(`tickets.status.${details.status}`) ? t(`tickets.status.${details.status}`) : "",
      fields: Array.isArray(details.fields) ? details.fields.join(", ") : "",
      email: typeof details.email === "string" ? details.email : "",
      jail: typeof details.jail === "string" ? details.jail : "",
      distanceKm: typeof details.distanceKm === "number" ? details.distanceKm : "",
      where: whereOf(details),
      // What answered the distance, in the reader's language: the raw key would
      // say "two-factor" in the middle of a French sentence.
      method:
        typeof details.method === "string" && te(`activity.method.${details.method}`)
          ? t(`activity.method.${details.method}`)
          : "",
      quota: sizeOf(details.quota),
      caps: capsOf(details),
      count: typeof details.count === "number" ? details.count : "",
      selector: textOf(details.selector),
      provider: textOf(details.provider),
      time: textOf(details.time),
      keepDays: typeof details.keepDays === "number" ? details.keepDays : "",
      from: textOf(details.from),
      network: typeof details.asn === "number" ? `AS${details.asn} (${textOf(details.countryCode)})` : "",
      target: typeof details.destination === "string" ? t("activity.target", { destination: details.destination }) : "",
      formerOwner: typeof details.email === "string" ? t("activity.formerOwner", { email: details.email }) : "",
      invitee:
        typeof details.email === "string"
          ? t("activity.invitee", { who: details.email })
          : typeof details.note === "string"
            ? t("activity.invitee", { who: t("activity.note", { note: details.note }) })
            : "",
      section: choiceOf("section", details.section),
      scope: choiceOf("scope", details.scope),
      state: choiceOf("state", details.enabled),
      outbound: choiceOf("outbound", details.outboundMode),
      sending: choiceOf("sending", details.sendingEnabled),
    });
  }

  // The short name of a kind of event, for the filter's list.
  function actionLabel(action: string) {
    const key = `activity.action.${keyOf(action)}`;
    return te(key) ? t(key) : action;
  }

  function icon(action: string) {
    return ICONS.find(([prefix]) => action.startsWith(prefix))?.[1] ?? "i-lucide-circle-dot";
  }

  return { label, actionLabel, icon, deviceLabel, countryName };
}
