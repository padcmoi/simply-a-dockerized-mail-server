import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, readFile, rename, rm, stat, symlink, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import {
  AutorouteService,
  parseAutorouteRules,
  rewriteRules,
  withoutFolderRules,
} from "../../src/core/autoroute/autoroute.service";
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

describe("withoutFolderRules", () => {
  const script = [
    'require ["fileinto"];',
    "",
    generated("Factures", "billing@example.com"),
    "# rule:[hand made]",
    'if header :contains "Subject" "x"',
    "{",
    '\tfileinto "Factures";',
    "}",
    generated("Été/Août", "news@example.org"),
    generated("Factures", "shop@example.net"),
    "",
  ].join("\r\n");

  it("drops every AUTOROUTER rule filing into the folders, and only those, keeping CRLF", () => {
    const { text, removed } = withoutFolderRules(script, new Set(["Factures"]));
    expect(removed).toBe(2);
    expect(parseAutorouteRules(text)).toEqual([
      { sender: "news@example.org", folder: "Été/Août", condition: null, disabled: false },
    ]);
    expect(text).toContain('# rule:[hand made]\r\nif header :contains "Subject" "x"\r\n{\r\n\tfileinto "Factures";\r\n}');
    expect(text.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("follows the folder a rule files into when the webmail changed it", () => {
    const moved = generated("Factures", "billing@example.com").replace('fileinto "Factures"', 'fileinto "Archives/2026"');
    expect(withoutFolderRules(moved, new Set(["Archives/2026"])).removed).toBe(1);
    expect(withoutFolderRules(moved, new Set(["Factures"])).removed).toBe(0);
  });

  it("leaves the script as it was when no rule files into the folders", () => {
    expect(withoutFolderRules(script, new Set(["Perso"]))).toEqual({ text: script, removed: 0 });
  });
});

describe("rewriteRules", () => {
  it("files the rules of a moved folder into its new name, marker and fileinto alike, and drops the others", () => {
    const script = [
      'require ["fileinto"];',
      generated("Old", "a@b.fr"),
      "# rule:[AUTOROUTER Old c@d.fr]",
      'if anyof (address :domain "From" "d.fr")',
      "{",
      '\tfileinto :copy "Old";',
      '\tfileinto "Old/Kept";',
      "}",
      generated("Gone", "e@f.fr"),
      "",
    ].join("\r\n");

    const next = rewriteRules(script, new Set(["Gone"]), new Map([["Old", 'Say "hi"\\x']]));

    expect(next.moved).toEqual([
      { from: "Old", to: 'Say "hi"\\x', sender: "a@b.fr" },
      { from: "Old", to: 'Say "hi"\\x', sender: "c@d.fr" },
    ]);
    expect(next.removed).toEqual([{ folder: "Gone", sender: "e@f.fr" }]);
    expect(next.text).toBe(
      [
        'require ["fileinto"];',
        '# rule:[AUTOROUTER Say "hi"\\x a@b.fr]',
        'if allof (address :is "From" "a@b.fr")',
        "{",
        '\tfileinto "Say \\"hi\\"\\\\x";',
        "\tstop;",
        "}",
        '# rule:[AUTOROUTER Say "hi"\\x c@d.fr]',
        'if anyof (address :domain "From" "d.fr")',
        "{",
        '\tfileinto :copy "Say \\"hi\\"\\\\x";',
        '\tfileinto "Old/Kept";',
        "}",
        "",
      ].join("\r\n")
    );
    expect(parseAutorouteRules(next.text).map((rule) => rule.folder)).toEqual(['Say "hi"\\x', 'Say "hi"\\x']);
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
      const { state, deletedRules } = await svc.setEnabledFolders(MAILDIR, ["Été/Août", "Factures", "Factures"]);
      const file = join(home, "sieve", "autoroute.folders");

      expect(await readFile(file, "utf8")).toBe("Été/Août\nFactures\n");
      const [written, owner] = await Promise.all([stat(file), stat(home)]);
      expect([written.uid, written.gid]).toEqual([owner.uid, owner.gid]);
      expect(state.folders).toEqual([
        { name: "Été/Août", enabled: true },
        { name: "Factures", enabled: true },
      ]);
      expect(deletedRules).toBe(0);
    });

    it("removes the file when no folder stays enabled", async () => {
      await svc.setEnabledFolders(MAILDIR, ["Factures"]);
      const { state } = await svc.setEnabledFolders(MAILDIR, []);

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

  describe("deleting the rules of folders switched off", () => {
    beforeEach(async () => {
      await folder(".Factures");
      await folder(".Perso");
      await mkdir(join(home, "sieve"));
      await writeFile(
        join(home, "sieve", "roundcube.sieve"),
        ['require ["fileinto"];', generated("Factures", "a@b.fr"), generated("Perso", "c@d.fr"), ""].join("\r\n")
      );
      await writeFile(join(home, "sieve", "roundcube.svbin"), "compiled");
      await symlink("sieve/roundcube.sieve", join(home, ".dovecot.sieve"));
    });

    it("deletes their AUTOROUTER rules from the active script and drops its compiled binary", async () => {
      await svc.setEnabledFolders(MAILDIR, ["Factures", "Perso"]);
      const { state, deletedRules } = await svc.setEnabledFolders(MAILDIR, ["Perso"], ["Factures"]);

      expect(deletedRules).toBe(1);
      expect(state.rules).toEqual([{ sender: "c@d.fr", folder: "Perso", condition: null, disabled: false, folderEnabled: true }]);
      const script = join(home, "sieve", "roundcube.sieve");
      const [written, owner] = await Promise.all([stat(script), stat(home)]);
      expect([written.uid, written.gid]).toEqual([owner.uid, owner.gid]);
      expect(await readFile(script, "utf8")).toContain("\r\n");
      await expect(stat(join(home, "sieve", "roundcube.svbin"))).rejects.toThrow();
    });

    it("leaves the script and its binary alone when nothing is to delete", async () => {
      const before = await readFile(join(home, "sieve", "roundcube.sieve"), "utf8");
      const { deletedRules } = await svc.setEnabledFolders(MAILDIR, [], ["Nope"]);

      expect(deletedRules).toBe(0);
      expect(await readFile(join(home, "sieve", "roundcube.sieve"), "utf8")).toBe(before);
      expect(await readFile(join(home, "sieve", "roundcube.svbin"), "utf8")).toBe("compiled");
    });
  });

  describe("prune", () => {
    const script = () => join(home, "sieve", "roundcube.sieve");
    const guid = (n: number) => n.toString(16).padStart(32, "0");
    const uidlist = (entry: string, n: number) =>
      writeFile(join(home, entry, "dovecot-uidlist"), `3 V1735859730 N24 G${guid(n)}\n1 :a\n`);
    const empty = { renamed: [], deleted: [], unlisted: [] };

    beforeEach(async () => {
      await folder(".Factures");
      await folder(".test1");
      await uidlist(".Factures", 1);
      await uidlist(".test1", 2);
      await mkdir(join(home, "sieve"));
      await writeFile(
        script(),
        [
          'require ["fileinto"];',
          generated("Factures", "a@b.fr"),
          generated("test1", "c@d.fr"),
          generated("test2", "e@f.fr"),
          generated("test2", "g@h.fr"),
          generated("INBOX", "i@j.fr"),
          "",
        ].join("\r\n")
      );
      await writeFile(join(home, "sieve", "roundcube.svbin"), "compiled");
      await symlink("sieve/roundcube.sieve", join(home, ".dovecot.sieve"));
      await svc.setEnabledFolders(MAILDIR, ["Factures", "test1"]);
    });

    it("deletes the rules of a folder no longer on disk and unlists it, keeping INBOX and the folders still there", async () => {
      await rm(join(home, ".test1"), { recursive: true });

      expect(await svc.prune(MAILDIR)).toEqual({
        renamed: [],
        deleted: [
          { folder: "test1", senders: ["c@d.fr"] },
          { folder: "test2", senders: ["e@f.fr", "g@h.fr"] },
        ],
        unlisted: ["test1"],
      });
      expect(await readFile(join(home, "sieve", "autoroute.folders"), "utf8")).toBe("Factures\n");
      expect((await svc.state(MAILDIR)).rules.map((rule) => rule.folder)).toEqual(["Factures", "INBOX"]);
      await expect(stat(join(home, "sieve", "roundcube.svbin"))).rejects.toThrow();
    });

    it("remembers the GUID of every folder the rules and the enabled list name", async () => {
      await svc.prune(MAILDIR);
      const file = join(home, "sieve", "autoroute.guids");
      expect(await readFile(file, "utf8")).toBe(`${guid(1)}\tFactures\n${guid(2)}\ttest1\n`);
      const [written, owner] = await Promise.all([stat(file), stat(home)]);
      expect([written.uid, written.gid, written.mode & 0o777]).toEqual([owner.uid, owner.gid, 0o600]);
    });

    it("moves the rules and the switch of a folder renamed from a mail client to its new name", async () => {
      await svc.prune(MAILDIR);
      await rename(join(home, ".test1"), join(home, ".Projets.test1"));

      expect(await svc.prune(MAILDIR)).toEqual({
        renamed: [{ from: "test1", to: "Projets/test1", senders: ["c@d.fr"] }],
        deleted: [],
        unlisted: [],
      });
      const text = await readFile(script(), "utf8");
      expect(text).toContain(
        '# rule:[AUTOROUTER Projets/test1 c@d.fr]\r\nif allof (address :is "From" "c@d.fr")\r\n{\r\n\tfileinto "Projets/test1";'
      );
      expect(text).not.toContain("test2");
      expect(await readFile(join(home, "sieve", "autoroute.folders"), "utf8")).toBe("Factures\nProjets/test1\n");
      expect(await readFile(join(home, "sieve", "autoroute.guids"), "utf8")).toContain(`${guid(2)}\tProjets/test1\n`);
    });

    it("deletes the rules of a folder thrown into the Trash instead of following it there", async () => {
      await svc.prune(MAILDIR);
      await folder(".Trash");
      await rename(join(home, ".test1"), join(home, ".Trash.test1"));

      expect(await svc.prune(MAILDIR)).toMatchObject({ renamed: [], deleted: [{ folder: "test1", senders: ["c@d.fr"] }] });
      expect((await svc.state(MAILDIR)).rules.map((rule) => rule.folder)).toEqual(["Factures", "INBOX"]);
    });

    it("removes the enabled list once its last folder is gone", async () => {
      await svc.setEnabledFolders(MAILDIR, ["test1"]);
      await rm(join(home, ".test1"), { recursive: true });

      expect(await svc.prune(MAILDIR)).toMatchObject({ unlisted: ["test1"] });
      await expect(stat(join(home, "sieve", "autoroute.folders"))).rejects.toThrow();
    });

    it("changes nothing a second time, and takes no lock when nothing is to change", async () => {
      await svc.prune(MAILDIR);
      const before = await readFile(script(), "utf8");
      await rm(join(home, "sieve", ".autoroute.lock"));

      expect(await svc.prune(MAILDIR)).toEqual(empty);
      expect(await readFile(script(), "utf8")).toBe(before);
      await expect(stat(join(home, "sieve", ".autoroute.lock"))).rejects.toThrow();
    });

    it("leaves a mailbox without a home alone", async () => {
      await rm(home, { recursive: true });
      expect(await svc.prune(MAILDIR)).toEqual(empty);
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
