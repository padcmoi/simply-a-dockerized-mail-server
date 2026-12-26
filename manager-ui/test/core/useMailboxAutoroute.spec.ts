import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMailboxAutoroute } from "~/composables/useMailboxAutoroute";

const state = (enabled: string[]): MailboxAutoroute => ({
  folders: ["Factures", "Été/Août"].map((name) => ({ name, enabled: enabled.includes(name) })),
  rules: [
    {
      sender: "billing@example.com",
      folder: "Factures",
      condition: null,
      disabled: false,
      folderEnabled: enabled.includes("Factures"),
    },
  ],
});

const PATH = "/domains/2/recipients/5/autoroute";
const TOPIC = "recipient-autoroute:5";

let call: ReturnType<typeof vi.fn>;
let add: ReturnType<typeof vi.fn>;
let pushed: Ref<MailboxAutoroute | null>;
let subscribed: unknown;

beforeEach(() => {
  call = vi.fn(async (_path: string, opts?: { method?: string; body?: { folders: string[] } }) =>
    state(opts?.method === "PUT" ? (opts.body?.folders ?? []) : [])
  );
  add = vi.fn();
  vi.stubGlobal("useApi", () => ({ call }));
  vi.stubGlobal("useApiError", () => ({ apiErrorMessage: (err: unknown) => String(err) }));
  vi.stubGlobal("useToast", () => ({ add }));
  vi.stubGlobal("useAutosave", (fn: () => Promise<void>) => fn);
  pushed = ref<MailboxAutoroute | null>(null);
  subscribed = undefined;
  vi.stubGlobal("useRealtimeTopic", (topic: () => string | null) => {
    subscribed = topic();
    return pushed;
  });
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("useMailboxAutoroute", () => {
  it("reads the folders and the rules of the mailbox, every folder off", async () => {
    const { folders, rules, loading } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    expect(call).toHaveBeenCalledWith(PATH);
    expect(loading.value).toBe(false);
    expect(folders.value.map((f) => f.enabled)).toEqual([false, false]);
    expect(rules.value[0]?.folderEnabled).toBe(false);
  });

  it("saves the whole list of the folders switched on, then shows the server's answer", async () => {
    const { folders, rules, toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    toggle("Factures", true);
    await settle();
    expect(call).toHaveBeenLastCalledWith(PATH, {
      method: "PUT",
      body: { folders: ["Factures"], deleteRulesOf: [] },
    });
    expect(folders.value[0]).toEqual({ name: "Factures", enabled: true });
    expect(rules.value[0]?.folderEnabled).toBe(true);
    expect(add).toHaveBeenCalledWith({ title: "myspace.autoroute.saved", color: "success" });
  });

  it("counts the AUTOROUTER rules of each folder", async () => {
    call.mockResolvedValueOnce({
      folders: state([]).folders,
      rules: [
        ...state([]).rules,
        { sender: "shop@example.net", folder: "Factures", condition: null, disabled: true, folderEnabled: false },
        { sender: "news@example.org", folder: "Été/Août", condition: null, disabled: false, folderEnabled: false },
      ],
    });
    const { ruleCounts } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    expect(ruleCounts.value).toEqual({ Factures: 2, "Été/Août": 1 });
  });

  it("asks the save that switches a folder off to delete its rules, once", async () => {
    call.mockResolvedValueOnce(state(["Factures"]));
    const { toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    toggle("Factures", false);
    await settle();
    expect(call).toHaveBeenLastCalledWith(PATH, { method: "PUT", body: { folders: [], deleteRulesOf: ["Factures"] } });
    toggle("Été/Août", true);
    await settle();
    expect(call).toHaveBeenLastCalledWith(PATH, { method: "PUT", body: { folders: ["Été/Août"], deleteRulesOf: [] } });
  });

  it("keeps the rules of a folder switched back on before the save goes", async () => {
    let flush: () => Promise<void> = async () => undefined;
    vi.stubGlobal("useAutosave", (fn: () => Promise<void>) => {
      flush = fn;
      return () => undefined;
    });
    call.mockResolvedValueOnce(state(["Factures"]));
    const { toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    toggle("Factures", false);
    toggle("Factures", true);
    await flush();
    expect(call).toHaveBeenLastCalledWith(PATH, { method: "PUT", body: { folders: ["Factures"], deleteRulesOf: [] } });
  });

  it("switches every folder off and deletes every rule, whatever folder it files into", async () => {
    call.mockResolvedValueOnce({
      folders: state(["Été/Août"]).folders,
      rules: [
        ...state([]).rules,
        { sender: "kept@example.org", folder: "Old/Gone", condition: null, disabled: true, folderEnabled: false },
      ],
    });
    const { folders, disableAll } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    disableAll();
    expect(folders.value.every((folder) => !folder.enabled)).toBe(true);
    await settle();
    expect(call).toHaveBeenLastCalledWith(PATH, {
      method: "PUT",
      body: { folders: [], deleteRulesOf: ["Factures", "Old/Gone", "Été/Août"] },
    });
  });

  it("ignores the answer to a save sent before the last flip", async () => {
    let answer: (value: MailboxAutoroute) => void = () => undefined;
    const { folders, toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    call.mockImplementationOnce(() => new Promise<MailboxAutoroute>((resolve) => (answer = resolve)));
    toggle("Factures", true);
    toggle("Été/Août", true);
    answer(state(["Factures"]));
    await settle();
    expect(folders.value.map((f) => f.enabled)).toEqual([true, true]);
  });

  it("reports a refused save until dismissed and reloads what the server holds", async () => {
    const { folders, toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    call.mockRejectedValueOnce(new Error("refused"));
    toggle("Factures", true);
    await settle();
    expect(add).toHaveBeenCalledWith({
      title: "myspace.autoroute.saveFailed",
      description: "Error: refused",
      color: "error",
      duration: 0,
    });
    expect(folders.value[0]?.enabled).toBe(false);
  });

  it("says when the mailbox could not be read", async () => {
    call.mockRejectedValueOnce(new Error("down"));
    const { loadFailed, folders } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    expect(loadFailed.value).toBe(true);
    expect(folders.value).toEqual([]);
  });

  it("waits for the path of the mailbox before reading it", async () => {
    const path = ref<string | null>(null);
    const { loading, folders } = useMailboxAutoroute(
      () => path.value,
      () => null
    );
    await settle();
    expect(call).not.toHaveBeenCalled();
    expect(loading.value).toBe(true);
    path.value = PATH;
    await settle();
    expect(call).toHaveBeenCalledWith(PATH);
    expect(folders.value).toHaveLength(2);
  });

  it("shows a folder added from a mail client as soon as the server pushes it", async () => {
    const { folders } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    expect(subscribed).toBe(TOPIC);
    pushed.value = {
      folders: [...state([]).folders, { name: "test123", enabled: false }],
      rules: state([]).rules,
    };
    await settle();
    expect(folders.value.map((f) => f.name)).toEqual(["Factures", "Été/Août", "test123"]);
  });

  it("keeps a switch not saved yet where the owner left it when a frame arrives", async () => {
    const { folders, rules, toggle } = useMailboxAutoroute(
      () => PATH,
      () => TOPIC
    );
    await settle();
    call.mockImplementationOnce(() => new Promise<MailboxAutoroute>(() => undefined));
    toggle("Factures", true);
    pushed.value = { folders: [...state([]).folders, { name: "test123", enabled: false }], rules: state([]).rules };
    await settle();
    expect(folders.value).toEqual([
      { name: "Factures", enabled: true },
      { name: "Été/Août", enabled: false },
      { name: "test123", enabled: false },
    ]);
    expect(rules.value[0]?.folderEnabled).toBe(true);
  });
});
