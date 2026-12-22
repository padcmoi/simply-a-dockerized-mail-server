export function spfStateOf(record: SpfRecord) {
  if (!record.published) return "missing";
  if (record.multiple) return "multiple";
  const relay = record.outboundMode === "relay";
  if (record.covered) return relay ? "relayOk" : "ok";
  return relay ? "relayMissing" : "notCovered";
}

export function spfStateOk(state: ReturnType<typeof spfStateOf>) {
  return state === "ok" || state === "relayOk";
}

export function spfParamsOf(record: SpfRecord) {
  return {
    ips: record.ips.join(", "),
    missing: record.relays
      .filter((relay) => !relay.present)
      .map((relay) => relay.spf)
      .join(", "),
  };
}

export function useDomainSpfRecord(domainId: () => number | null) {
  const { call } = useApi();
  return useAsyncData(
    () => `domain-spf-record-${domainId() ?? "none"}`,
    () => {
      const id = domainId();
      return id ? call<SpfRecord>(`/domains/${id}/spf-record`) : Promise.resolve(null);
    },
    { server: false, watch: [domainId] }
  );
}
