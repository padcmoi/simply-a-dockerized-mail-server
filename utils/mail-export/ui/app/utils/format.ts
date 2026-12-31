// "fr_FR" -> "fr-FR", the tag Intl takes.
function tag(locale: string) {
  return locale.replace("_", "-");
}

export function formatCount(value: number | null | undefined, locale: string) {
  return new Intl.NumberFormat(tag(locale)).format(value ?? 0);
}

export function formatBytes(value: number | null | undefined, locale: string) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value ?? 0;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${new Intl.NumberFormat(tag(locale), { maximumFractionDigits: unit ? 1 : 0 }).format(size)} ${units[unit]}`;
}

export function formatDate(value: string | null | undefined, locale: string) {
  return value ? new Intl.DateTimeFormat(tag(locale), { dateStyle: "long", timeStyle: "short" }).format(new Date(value)) : "";
}
