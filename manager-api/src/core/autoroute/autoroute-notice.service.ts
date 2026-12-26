import { Injectable } from "@nestjs/common";
import { readFileSync } from "fs";
import * as nodemailer from "nodemailer";
import { join } from "path";
import type { PruneReport } from "./autoroute.service";

const VERSION_FILE = join(__dirname, "..", "..", "..", "VERSION");

function appVersion() {
  try {
    return readFileSync(VERSION_FILE, "utf8").trim() || "unknown";
  } catch {
    return "unknown";
  }
}

// What the sweep did to the mailbox's AUTOROUTER rules, worded like the
// notices images/dovecot/conf/sieve/bin/auto-route*-hooks/20-notify.sh send;
// null when no rule moved or went.
export function pruneNotice(report: PruneReport) {
  const renamed = report.renamed.filter((change) => change.senders.length > 0);
  const { deleted } = report;
  if (renamed.length === 0 && deleted.length === 0) return null;
  const [onlyRename] = renamed;
  const [onlyDeletion] = deleted;
  let subject = "Auto-routing followed the folder changes of this mailbox";
  if (onlyRename && renamed.length === 1 && deleted.length === 0) {
    subject = `Auto-routing to ${onlyRename.from} now files into ${onlyRename.to}`;
  } else if (onlyDeletion && deleted.length === 1 && renamed.length === 0) {
    subject = `Folder ${onlyDeletion.folder} is gone: its auto-routing filters are deleted`;
  }
  const lines = [
    ...renamed.map(
      (change) =>
        `- "${change.from}" became "${change.to}": the filters of ${change.senders.join(", ")} now file into "${change.to}".`
    ),
    ...deleted.map(
      (change) =>
        `- "${change.folder}" no longer exists: the filters of ${change.senders.join(", ")} are deleted, and new messages from these senders land in your Inbox again.`
    ),
  ];
  const text = [
    "Hello,",
    "",
    "Folders of this mailbox were renamed or deleted from a mail client, and its auto-routing followed:",
    "",
    ...lines,
    "",
    "postmaster",
    "",
  ].join("\n");
  return { subject, text };
}

// Handed to the mail server's own Postfix, which delivers it into the mailbox
// like any local mail, from postmaster@ of its domain.
@Injectable()
export class AutorouteNoticeService {
  private transport() {
    return nodemailer.createTransport({
      host: process.env.AUTOROUTE_SMTP_HOST ?? "mail-postfix",
      port: Number(process.env.AUTOROUTE_SMTP_PORT ?? 25),
      secure: false,
      ignoreTLS: true,
    });
  }

  async send(email: string, report: PruneReport) {
    const notice = pruneNotice(report);
    if (notice === null) return false;
    const postmaster = `postmaster@${email.slice(email.lastIndexOf("@") + 1)}`;
    await this.transport().sendMail({
      from: postmaster,
      to: email,
      subject: notice.subject,
      text: notice.text,
      headers: { "X-Mailer": `Simply Mail Server ${appVersion()}` },
    });
    return true;
  }
}
