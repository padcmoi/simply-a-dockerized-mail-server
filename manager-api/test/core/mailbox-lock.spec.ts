import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawn } from "child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { LOCK_FILE, withMailboxLock } from "../../src/core/autoroute/mailbox-lock";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("withMailboxLock", () => {
  let home: string;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "autoroute-lock-"));
  });

  afterEach(async () => {
    await rm(home, { recursive: true, force: true });
  });

  it("creates the lock file as the owner of the mailbox and answers what the work answers", async () => {
    await expect(withMailboxLock(home, () => Promise.resolve(42))).resolves.toBe(42);
    const [lock, owner] = await Promise.all([stat(join(home, LOCK_FILE)), stat(home)]);
    expect([lock.uid, lock.gid]).toEqual([owner.uid, owner.gid]);
  });

  it("lets one holder of this process in at a time", async () => {
    const events: string[] = [];
    const hold = (name: string) =>
      withMailboxLock(home, async () => {
        events.push(`${name} in`);
        await pause(80);
        events.push(`${name} out`);
      });
    await Promise.all([hold("a"), hold("b")]);
    // Which waiter flock lets in first is up to the kernel; never both at once.
    expect([
      ["a in", "a out", "b in", "b out"],
      ["b in", "b out", "a in", "a out"],
    ]).toContainEqual(events);
  });

  it("waits for a flock(1) another process holds on the same file, as the Dovecot hooks take it", async () => {
    const file = join(home, LOCK_FILE);
    await mkdir(join(home, "sieve"));
    await writeFile(file, "");
    const holder = spawn("sh", ["-c", `exec 9>>"$0"; flock -x 9; echo locked; sleep 0.5`, file]);
    await new Promise<void>((resolve) => holder.stdout.once("data", () => resolve()));
    const started = Date.now();
    await withMailboxLock(home, () => Promise.resolve());
    expect(Date.now() - started).toBeGreaterThanOrEqual(350);
  });

  it("releases the lock when the work fails", async () => {
    await expect(withMailboxLock(home, () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(withMailboxLock(home, () => Promise.resolve("again"))).resolves.toBe("again");
  });
});
