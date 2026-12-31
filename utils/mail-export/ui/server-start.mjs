// Starts the Nuxt server over HTTPS with the certificate of the mail server.
// Nitro takes the certificate as text in NITRO_SSL_CERT and NITRO_SSL_KEY, once,
// at start: this reads the files, and starts the server again when the
// certificate is renewed. MAIL_EXPORT_TLS=no serves plain HTTP, behind a proxy
// that does HTTPS.
import { spawn } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const tls = ["1", "yes", "true", "on"].includes((process.env.MAIL_EXPORT_TLS ?? "yes").trim().toLowerCase());
const cert = process.env.MAIL_EXPORT_CERT ?? "";
const key = process.env.MAIL_EXPORT_KEY ?? "";
const CHECK_EVERY = 60 * 60 * 1000;

let child = null;
let stopping = false;
let renewing = false;
let seen = 0;

function start() {
  const env = { ...process.env };
  if (tls) {
    try {
      env.NITRO_SSL_CERT = readFileSync(cert, "utf8");
      env.NITRO_SSL_KEY = readFileSync(key, "utf8");
      seen = statSync(cert).mtimeMs;
    } catch (error) {
      console.error(`MAIL_EXPORT_TLS is on but the certificate cannot be read: ${error.message}`);
      process.exit(1);
    }
  }
  child = spawn(process.execPath, [".output/server/index.mjs"], { env, stdio: "inherit" });
  child.on("exit", (code) => {
    if (renewing) {
      renewing = false;
      start();
      return;
    }
    process.exit(stopping ? 0 : (code ?? 1));
  });
}

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    stopping = true;
    if (child) child.kill("SIGTERM");
    else process.exit(0);
  });
}

if (tls) {
  setInterval(() => {
    try {
      if (statSync(cert).mtimeMs !== seen && child) {
        console.info("certificate renewed, the page starts again with it");
        renewing = true;
        child.kill("SIGTERM");
      }
    } catch {
      // A renewal in progress: the next check reads it.
    }
  }, CHECK_EVERY);
}

start();
