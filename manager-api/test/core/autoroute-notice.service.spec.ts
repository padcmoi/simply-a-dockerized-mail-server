import { describe, it, expect, vi, beforeEach } from "vitest";

const { sendMail, createTransport } = vi.hoisted(() => {
  const sendMail = vi.fn();
  const createTransport = vi.fn((_opts?: unknown) => ({ sendMail }));
  return { sendMail, createTransport };
});
vi.mock("nodemailer", () => ({ createTransport, default: { createTransport } }));

import { AutorouteNoticeService, pruneNotice } from "../../src/core/autoroute/autoroute-notice.service";

const renamed = { from: "test1", to: "Projets/test1", senders: ["x@y.fr"] };
const deleted = { folder: "test2", senders: ["e@f.fr", "g@h.fr"] };

describe("pruneNotice", () => {
  it("names the one folder followed in the subject", () => {
    const notice = pruneNotice({ renamed: [renamed], deleted: [], unlisted: [] });
    expect(notice?.subject).toBe("Auto-routing to test1 now files into Projets/test1");
    expect(notice?.text).toContain('- "test1" became "Projets/test1": the filters of x@y.fr now file into "Projets/test1".');
  });

  it("names the one folder gone in the subject and says where the mail lands now", () => {
    const notice = pruneNotice({ renamed: [], deleted: [deleted], unlisted: [] });
    expect(notice?.subject).toBe("Folder test2 is gone: its auto-routing filters are deleted");
    expect(notice?.text).toContain(
      '- "test2" no longer exists: the filters of e@f.fr, g@h.fr are deleted, and new messages from these senders land in your Inbox again.'
    );
  });

  it("sums several changes up in the subject and lists each one", () => {
    const notice = pruneNotice({ renamed: [renamed], deleted: [deleted], unlisted: ["test3"] });
    expect(notice?.subject).toBe("Auto-routing followed the folder changes of this mailbox");
    expect(notice?.text.split("\n").filter((line) => line.startsWith("- "))).toHaveLength(2);
  });

  it("has nothing to say when no rule moved or went", () => {
    expect(pruneNotice({ renamed: [{ from: "a", to: "b", senders: [] }], deleted: [], unlisted: ["c"] })).toBeNull();
  });
});

describe("AutorouteNoticeService", () => {
  beforeEach(() => {
    sendMail.mockReset().mockResolvedValue({});
    createTransport.mockClear();
    delete process.env.AUTOROUTE_SMTP_HOST;
    delete process.env.AUTOROUTE_SMTP_PORT;
  });

  it("hands the notice to the local Postfix, from postmaster@ of the mailbox's domain", async () => {
    await expect(
      new AutorouteNoticeService().send("jdoe@example.com", { renamed: [], deleted: [deleted], unlisted: [] })
    ).resolves.toBe(true);
    expect(createTransport).toHaveBeenCalledWith({ host: "mail-postfix", port: 25, secure: false, ignoreTLS: true });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "postmaster@example.com",
        to: "jdoe@example.com",
        subject: "Folder test2 is gone: its auto-routing filters are deleted",
        headers: { "X-Mailer": expect.stringMatching(/^Simply Mail Server /) },
      })
    );
  });

  it("sends nothing when there is nothing to say", async () => {
    await expect(
      new AutorouteNoticeService().send("jdoe@example.com", { renamed: [], deleted: [], unlisted: ["x"] })
    ).resolves.toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
