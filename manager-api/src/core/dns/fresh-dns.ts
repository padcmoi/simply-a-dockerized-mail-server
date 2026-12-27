import { promises as dns } from "dns";

const ZONE_SERVER_TIMEOUT_MS = 3000;

// The manager shows what a domain publishes right now. The stack's unbound keeps a "no such record"
// answer for the zone's negative TTL (30 min on Cloudflare), so a record added after a first check
// stayed red that long: these lookups ask the zone's own nameservers instead, and only fall back
// to the system resolver when those cannot be reached. The mail flow keeps using unbound.
async function zoneServers(name: string) {
  const labels = name.replace(/\.$/, "").toLowerCase().split(".");
  for (let start = 0; start < labels.length - 1; start++) {
    const hosts = await dns.resolveNs(labels.slice(start).join(".")).catch(() => [] as string[]);
    if (hosts.length) return (await Promise.all(hosts.map((host) => dns.resolve4(host).catch(() => [] as string[])))).flat();
  }
  return [];
}

async function fromZone<T>(name: string, ask: (resolver: dns.Resolver) => Promise<T>, fallback: () => Promise<T>) {
  const servers = await zoneServers(name);
  if (!servers.length) return fallback();
  const resolver = new dns.Resolver({ timeout: ZONE_SERVER_TIMEOUT_MS, tries: 1 });
  resolver.setServers(servers);
  try {
    return await ask(resolver);
  } catch (e) {
    // The zone's own answer that the record is not there is final; anything else is the path failing.
    const code = e instanceof Error && "code" in e ? e.code : null;
    if (code === "ENODATA" || code === "ENOTFOUND") throw e;
    return fallback();
  }
}

export const freshDns = {
  resolveTxt: (name: string) =>
    fromZone(
      name,
      (resolver) => resolver.resolveTxt(name),
      () => dns.resolveTxt(name)
    ),
  resolveMx: (name: string) =>
    fromZone(
      name,
      (resolver) => resolver.resolveMx(name),
      () => dns.resolveMx(name)
    ),
  resolve4: (name: string) =>
    fromZone(
      name,
      (resolver) => resolver.resolve4(name),
      () => dns.resolve4(name)
    ),
};
