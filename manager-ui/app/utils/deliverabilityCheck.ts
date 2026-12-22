// The relay rows come one per relay, `relay-spf-2`, and share one wording.
export function checkTextId(id: string) {
  return id.replace(/^(relay-(?:spf|auth))-\d+$/, "$1");
}
