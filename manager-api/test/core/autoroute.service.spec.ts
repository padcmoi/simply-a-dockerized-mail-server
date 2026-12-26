import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { AutorouteService, parseAutorouteRules } from "../../src/core/autoroute/autoroute.service";
import { decodeMaildirFolder, decodeModifiedUtf7 } from "../../src/core/autoroute/modified-utf7";
import { ApiError } from "../../src/core/common/api-error";

const MAILDIR = "example.com/jdoe/";

const generated = (folder: string, sender: string) =>
  [
    `# rule:[AUTOROUTER ${folder} ${sender}]`,
    `if allof (address :is "From" "${sender}")`,
    "{",
    `\tfileinto "${folder}";`,
    "\tstop;",
    "}",
  ].join("\r\n");

describe("modified UTF-7 folder names", () => {
  it("decodes the runs Dovecot writes on disk", () => {
    expect(decodeModifiedUtf7("&AMk-t&AOk-")).toBe("Été");
    expect(decodeModifiedUtf7("Ao&APs-t")).toBe("Août");
    expect(decodeModifiedUtf7("R&-D")).toBe("R&D");
    expect(decodeModifiedUtf7("Factures")).toBe("Factures");
  });

  it("refuses a run that is not valid", () => {
    expect(decodeModifiedUtf7("&AMk")).toBeNull();
    expect(decodeModifiedUtf7("&A-")).toBeNull();
    expect(decodeModifiedUtf7("&A*k-")).toBeNull();
  });

  it("turns a Maildir++ entry into the folder a mail client shows", () => {
    expect(decodeMaildirFolder(".&AMk-t&AOk-.Ao&APs-t")).toBe("Été/Août");
    expect(decodeMaildirFolder(".Mail Transferts.GGP")).toBe("Mail Transferts/GGP");
    expect(decodeMaildirFolder("cur")).toBeNull();
    expect(decodeMaildirFolder(".a..b")).toBeNull();
  });
});

describe("parseAutorouteRules", () => {
  it("reads sender and folder of a generated rule, CRLF or not", () => {
    const text = `require ["fileinto"];\r\n\r\n${generated("Factures", "billing@example.com")}\r\n`;
    expect(parseAutorouteRules(text)).toEqual([
      { sender: "billing@example.com", folder: "Factures", condition: null, disabled: false },
    ]);
    expect(parseAutorouteRules(text.replace(/\r/g, ""))).toHaveLength(1);
  });

  it("keeps a folder holding spaces and levels whole", () => {
    expect(parseAutorouteRules(generated("Mail Transferts/GGP", "a@b.fr"))[0]).toMatchObject({
      sender: "a@b.fr",
      folder: "Mail Transferts/GGP",
    });
  });

  it("shows the condition of a rule rewritten in the webmail, and its disabled state", () => {
    const text = [
      "# rule:[AUTOROUTER News news@example.org]",
      'if false # allof (address :contains "from" "@example.org")',
      "{",
      '\tfileinto "News";',
      "}",
    ].join("\n");
    expect(parseAutorouteRules(text)).toEqual([
      {
        sender: "news@example.org",
        folder: "News",
        condition: 'allof (address :contains "from" "@example.org")',
        disabled: true,
      },
    ]);
  });

  it("takes the folder from the rule's fileinto, not from its name", () => {
    const text = generated("Old", "x@y.z").replace('fileinto "Old"', 'fileinto "New \\"one\\""');
    expect(parseAutorouteRules(text)[0]?.folder).toBe('New "one"');
  });

  it("ignores the filters that are not AUTOROUTER rules", () => {
    const text = ["# rule:[Receipts]", 'if header :contains "subject" "receipt"', "{", '\tfileinto "R";', "}"].join("\n");
    expect(parseAutorouteRules(text)).toEqual([]);
  });
});

describe("AutorouteService", () => {
  let volume: string;
  let home: string;
  let svc: AutorouteService;
  const previous = process.env.MAIL_VOLUME_PATH;

  const folder = async (entry: string) => mkdir(join(home, entry, "cur"), { recursive: true });

  beforeEach(async () => {
    volume = await mkdtemp(join(tmpdir(), "autoroute-"));
    home = join(volume, "vhosts", MAILDIR);
    await mkdir(home, { recursive: true });
    process.env.MAIL_VOLUME_PATH = volume;
    svc = new AutorouteService();
  });

  afterEach(async () => {
    process.env.MAIL_VOLUME_PATH = previous;
    await rm(volume, { recursive: true, force: true });
  });

  describe("folders", () => {
    it("lists the user folders decoded and sorted, without the system folders or Dovecot's own state", async () => {
      for (const entry of [".Junk", ".Sent", ".archive", ".Keep", ".Zeta", ".&AMk-t&AOk-", ".&AMk-t&AOk-.Ao&APs-t"]) {
        await folder(entry);
      }
      await mkdir(join(home, ".dovecot.lda-dupes.locks"));
      await mkdir(join(home, "sieve"));
      await writeFile(join(home, ".dovecot.svbin"), "");
      await writeFile(join(home, "sieve", "roundcube.sieve"), "");
      await symlink("sieve/roundcube.sieve", join(home, ".dovecot.sieve"));

      expect(await svc.folders(MAILDIR)).toEqual(["Été", "Été/Août", "Zeta"]);
    });

    it("answers no folder for a mailbox that never received mail", async () => {
      await rm(home, { recursive: true });
      expect(await svc.folders(MAILDIR)).toEqual([]);
    });

    it("refuses a maildir that leaves the vhosts folder", async () => {
      await expect(svc.folders("../../etc/")).rejects.toThrow(/not under/);
    });
  });

  describe("setEnabledFolders", () => {
    beforeEach(async () => {
      await folder(".Factures");
      await folder(".&AMk-t&AOk-.Ao&APs-t");
    });

    it("writes the enabled folders, one per line, as the owner of the mailbox", async () => {
      const state = await svc.setEnabledFolders(MAILDIR, ["Été/Août", "Factures", "Factures"]);
      const file = join(home, "sieve", "autoroute.folders");

      expect(await readFile(file, "utf8")).toBe("Été/Août\nFactures\n");
      const [written, owner] = await Promise.all([stat(file), stat(home)]);
      expect([written.uid, written.gid]).toEqual([owner.uid, owner.gid]);
      expect(state.folders).toEqual([
        { name: "Été/Août", enabled: true },
        { name: "Factures", enabled: true },
      ]);
    });

    it("removes the file when no folder stays enabled", async () => {
      await svc.setEnabledFolders(MAILDIR, ["Factures"]);
      const state = await svc.setEnabledFolders(MAILDIR, []);

      await expect(stat(join(home, "sieve", "autoroute.folders"))).rejects.toThrow();
      expect(state.folders.every((f) => !f.enabled)).toBe(true);
    });

    it("refuses a folder the mailbox does not have, and a system folder, without writing", async () => {
      await folder(".Junk");
      for (const name of ["Nope", "Junk"]) {
        const err = await svc.setEnabledFolders(MAILDIR, ["Factures", name]).catch((e: unknown) => e);
        expect(err).toBeInstanceOf(ApiError);
        expect(err).toMatchObject({ response: { code: "autoroute.unknownFolder", params: { folder: name } } });
      }
      await expect(stat(join(home, "sieve", "autoroute.folders"))).rejects.toThrow();
    });
  });

  describe("state", () => {
    it("starts with every folder off and reads the rules of the active script", async () => {
      await folder(".Factures");
      await mkdir(join(home, "sieve"));
      await writeFile(join(home, "sieve", "roundcube.sieve"), generated("Factures", "billing@example.com"));
      await symlink("sieve/roundcube.sieve", join(home, ".dovecot.sieve"));

      expect(await svc.state(MAILDIR)).toEqual({
        folders: [{ name: "Factures", enabled: false }],
        rules: [{ sender: "billing@example.com", folder: "Factures", condition: null, disabled: false, folderEnabled: false }],
      });

      await svc.setEnabledFolders(MAILDIR, ["Factures"]);
      expect((await svc.state(MAILDIR)).rules[0]?.folderEnabled).toBe(true);
    });

    it("answers no rule without an active script, or when its link leaves the mailbox", async () => {
      expect((await svc.state(MAILDIR)).rules).toEqual([]);
      await writeFile(join(volume, "outside.sieve"), generated("X", "a@b.c"));
      await symlink(join(volume, "outside.sieve"), join(home, ".dovecot.sieve"));
      expect((await svc.state(MAILDIR)).rules).toEqual([]);
    });

    it("reads an active script kept as a plain file", async () => {
      await writeFile(join(home, ".dovecot.sieve"), generated("X", "a@b.c"));
      expect((await svc.state(MAILDIR)).rules).toHaveLength(1);
    });
  });
});
