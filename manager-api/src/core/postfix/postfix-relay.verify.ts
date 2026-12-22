import * as nodemailer from "nodemailer";

export interface RelayCredentials {
  host: string;
  port: number;
  username: string;
  password: string;
}

export interface RelayVerdict {
  ok: boolean;
  error: string | null;
}

const TIMEOUT_MS = 15_000;

// Postfix's own handshake, STARTTLS required, then AUTH. Nothing is sent.
export async function verifyRelay(relay: RelayCredentials): Promise<RelayVerdict> {
  const transport = nodemailer.createTransport({
    host: relay.host,
    port: relay.port,
    secure: false,
    requireTLS: true,
    auth: { user: relay.username, pass: relay.password },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  try {
    await transport.verify();
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    transport.close();
  }
}
