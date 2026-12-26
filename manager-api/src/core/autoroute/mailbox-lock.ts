import { spawn } from "child_process";
import { chown, mkdir, open, stat } from "fs/promises";
import { dirname, join } from "path";

// The file images/dovecot/conf/sieve/bin/auto-route*-hooks/10-managesieve.sh
// lock with flock(1) before they rewrite the active Sieve script.
export const LOCK_FILE = join("sieve", ".autoroute.lock");
export const LOCK_WAIT_MS = 10_000;

// One writer of a mailbox's auto-routing files at a time, this process and the
// Dovecot hooks alike. Node has no flock: a flock child locks this process's
// descriptor and exits, and the lock, which belongs to the open file
// description and not to the child, holds until the descriptor closes, a crash
// of this process included.
export async function withMailboxLock<T>(home: string, work: () => Promise<T>) {
  const file = join(home, LOCK_FILE);
  const owner = await stat(home);
  const created = await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  if (created !== undefined) await chown(dirname(file), owner.uid, owner.gid);
  const handle = await open(file, "a", 0o600);
  try {
    await handle.chown(owner.uid, owner.gid);
    await flock(handle.fd);
    return await work();
  } finally {
    await handle.close();
  }
}

function flock(fd: number) {
  return new Promise<void>((done, fail) => {
    const child = spawn("flock", ["-x", "3"], { stdio: ["ignore", "ignore", "ignore", fd] });
    const timer = setTimeout(() => child.kill("SIGKILL"), LOCK_WAIT_MS);
    child.on("error", (err) => {
      clearTimeout(timer);
      fail(err);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      if (code === 0) done();
      else fail(new Error(`The auto-routing lock of the mailbox was not taken within ${LOCK_WAIT_MS} ms`));
    });
  });
}
