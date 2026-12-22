import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useBackups } from "~/composables/useBackups";

const overview = {
  configured: true,
  config: null,
  listening: true,
  timezone: "UTC",
  pending: false,
  pendingAction: null,
  lastRequest: null,
  lastRun: null,
  projectReadable: true,
  retrieval: { pending: null, last: null },
};
const ARCHIVE = "backup-2026-10-02.tar.gz";
const ID = "0b8f6f0e-5a55-4c5e-9d7b-2f3a1c9e7d10";
const asked: BackupRetrieval = { pending: { id: ID, name: ARCHIVE }, last: null };

let call: ReturnType<typeof vi.fn>;
let add: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  call = vi.fn(async (path: string) => {
    if (path === "/backups") return overview;
    if (path === "/backups/files") return [{ name: ARCHIVE }];
    return { token: "tok.sig" };
  });
  add = vi.fn();
  assign = vi.fn();
  vi.stubGlobal("useApi", () => ({ call }));
  vi.stubGlobal("useApiError", () => ({ apiErrorMessage: (err: unknown) => String(err) }));
  vi.stubGlobal("useToast", () => ({ add }));
  vi.stubGlobal("window", { location: { assign } });
  vi.stubGlobal("onBeforeUnmount", vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useBackups", () => {
  it("loads the overview and the archives together", async () => {
    const { overview: state, files, loaded, failed, load } = useBackups();
    await load();
    expect(state.value).toEqual(overview);
    expect(files.value).toEqual([{ name: ARCHIVE }]);
    expect(loaded.value).toBe(true);
    expect(failed.value).toBe(false);
  });

  it("flags a failed load without throwing", async () => {
    call.mockRejectedValue(new Error("down"));
    const { loaded, failed, load } = useBackups();
    await load();
    expect(loaded.value).toBe(true);
    expect(failed.value).toBe(true);
  });

  it("asks for a link then hands the browser the download", async () => {
    const { downloading, download } = useBackups();
    await download(ARCHIVE);
    expect(call).toHaveBeenCalledWith(`/backups/files/${ARCHIVE}/download-link`, { method: "POST" });
    expect(assign).toHaveBeenCalledWith("/api/v1/backups/download/tok.sig");
    expect(downloading.value).toBeNull();
  });

  it("reports a refused download and opens nothing", async () => {
    call.mockRejectedValue(new Error("gone"));
    const { download } = useBackups();
    await download(ARCHIVE);
    expect(assign).not.toHaveBeenCalled();
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ title: "backups.files.downloadFailed", color: "error" }));
  });

  it("loads again by itself while the presence of an archive off-site is being checked, then stops", async () => {
    vi.useFakeTimers();
    let checking = true;
    call.mockImplementation(async (path: string) => {
      if (path === "/backups") return overview;
      return [{ name: ARCHIVE, offsitePresent: checking ? null : true, offsiteChecking: checking }];
    });
    const { files, load } = useBackups();
    await load();
    expect(files.value[0]).toMatchObject({ offsitePresent: null, offsiteChecking: true });
    checking = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(files.value[0]).toMatchObject({ offsitePresent: true, offsiteChecking: false });
    const calls = call.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30000);
    expect(call.mock.calls.length).toBe(calls);
  });

  describe("an archive that was sent off-site", () => {
    type Served = { retrieval: BackupRetrieval; downloadable: boolean };
    const server = (state: Served) =>
      call.mockImplementation(async (path: string) => {
        if (path === "/backups") return { ...overview, retrieval: state.retrieval };
        if (path === "/backups/files")
          return [{ name: ARCHIVE, downloadable: state.downloadable, retrievable: !state.downloadable }];
        if (path.endsWith("/retrieve")) return asked;
        return { token: "tok.sig" };
      });

    it("asks the server to open it off-site, waits, then downloads it from there without it coming back", async () => {
      vi.useFakeTimers();
      const state: Served = { retrieval: asked, downloadable: false };
      server(state);
      const { retrieving, retrieve } = useBackups();
      await retrieve(ARCHIVE);
      expect(call).toHaveBeenCalledWith(`/backups/files/${ARCHIVE}/retrieve`, { method: "POST" });
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ title: "backups.files.retrievingTitle", color: "info" }));
      expect(retrieving.value).toBe(ARCHIVE);

      await vi.advanceTimersByTimeAsync(3000);
      expect(retrieving.value).toBe(ARCHIVE);
      expect(assign).not.toHaveBeenCalled();

      state.retrieval = { pending: null, last: { id: ID, name: ARCHIVE, state: "ready", error: "", at: null } };
      await vi.advanceTimersByTimeAsync(3000);
      expect(retrieving.value).toBeNull();
      expect(call).toHaveBeenCalledWith(`/backups/files/${ARCHIVE}/download-link`, { method: "POST" });
      expect(assign).toHaveBeenCalledWith("/api/v1/backups/download/tok.sig");
    });

    it("downloads at once an archive the server already opened off-site", async () => {
      vi.useFakeTimers();
      const ready: BackupRetrieval = { pending: null, last: { id: ID, name: ARCHIVE, state: "ready", error: "", at: null } };
      const state: Served = { retrieval: ready, downloadable: false };
      server(state);
      call.mockImplementation(async (path: string) => {
        if (path === "/backups") return { ...overview, retrieval: ready };
        if (path === "/backups/files") return [{ name: ARCHIVE, downloadable: false, retrievable: true }];
        if (path.endsWith("/retrieve")) return ready;
        return { token: "tok.sig" };
      });
      const { retrieve } = useBackups();
      await retrieve(ARCHIVE);
      await vi.advanceTimersByTimeAsync(3000);
      expect(assign).toHaveBeenCalledWith("/api/v1/backups/download/tok.sig");
    });

    it("says why when the server could not open it off-site, and downloads nothing", async () => {
      vi.useFakeTimers();
      const state: Served = { retrieval: asked, downloadable: false };
      server(state);
      const { retrieving, retrieve } = useBackups();
      await retrieve(ARCHIVE);
      state.retrieval = { pending: null, last: { id: ID, name: ARCHIVE, state: "error", error: "no route to host", at: null } };
      await vi.advanceTimersByTimeAsync(3000);
      expect(retrieving.value).toBeNull();
      expect(assign).not.toHaveBeenCalled();
      expect(add).toHaveBeenCalledWith(
        expect.objectContaining({ title: "backups.files.retrieveFailed", description: "no route to host", color: "error" })
      );
    });

    it("reports a refused request and waits for nothing", async () => {
      call.mockRejectedValue(new Error("busy"));
      const { retrieving, retrieve } = useBackups();
      await retrieve(ARCHIVE);
      expect(retrieving.value).toBeNull();
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ title: "backups.files.retrieveFailed", color: "error" }));
    });

    it("downloads an archive asked before the page was opened again, once it is ready", async () => {
      vi.useFakeTimers();
      const state: Served = { retrieval: asked, downloadable: false };
      server(state);
      const { retrieving, load } = useBackups();
      await load();
      expect(retrieving.value).toBe(ARCHIVE);
      state.retrieval = { pending: null, last: { id: ID, name: ARCHIVE, state: "ready", error: "", at: null } };
      await vi.advanceTimersByTimeAsync(3000);
      expect(retrieving.value).toBeNull();
      expect(assign).toHaveBeenCalledWith("/api/v1/backups/download/tok.sig");
      expect(add).not.toHaveBeenCalled();
    });

    it("stays quiet when the download asked before was already taken", async () => {
      vi.useFakeTimers();
      const state: Served = { retrieval: asked, downloadable: false };
      server(state);
      const { retrieving, load } = useBackups();
      await load();
      state.retrieval = { pending: null, last: { id: ID, name: ARCHIVE, state: "done", error: "", at: null } };
      await vi.advanceTimersByTimeAsync(3000);
      expect(retrieving.value).toBeNull();
      expect(assign).not.toHaveBeenCalled();
      expect(add).not.toHaveBeenCalled();
    });
  });

  describe("uninstall", () => {
    it("asks the server to uninstall, then follows the request until it answered", async () => {
      vi.useFakeTimers();
      const asking = { ...overview, pending: true, pendingAction: "uninstall" };
      const done = {
        ...overview,
        configured: false,
        lastRequest: { action: "uninstall", state: "applied", error: "", at: "2026-10-03T09:12:00Z" },
      };
      let answer: typeof overview | typeof asking | typeof done = asking;
      call.mockImplementation(async (path: string, options?: { method?: string }) => {
        if (path === "/backups/config" && options?.method === "DELETE") return asking;
        if (path === "/backups") return answer;
        return [];
      });
      const { overview: state, uninstalling, uninstall } = useBackups();
      await uninstall();
      expect(call).toHaveBeenCalledWith("/backups/config", { method: "DELETE" });
      expect(uninstalling.value).toBe(false);
      expect(state.value?.pendingAction).toBe("uninstall");
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ title: "backups.uninstall.requested", color: "success" }));

      answer = done;
      await vi.advanceTimersByTimeAsync(5000);
      expect(state.value?.configured).toBe(false);
      expect(state.value?.lastRequest?.action).toBe("uninstall");
      const calls = call.mock.calls.length;
      await vi.advanceTimersByTimeAsync(20000);
      expect(call.mock.calls.length).toBe(calls);
    });

    it("keeps the error in front of the user when the server refuses", async () => {
      call.mockRejectedValueOnce(new Error("not installed"));
      const { uninstalling, uninstall } = useBackups();
      await uninstall();
      expect(uninstalling.value).toBe(false);
      expect(add).toHaveBeenCalledWith(
        expect.objectContaining({ title: "backups.uninstall.failed", color: "error", duration: 0 })
      );
    });
  });
});
