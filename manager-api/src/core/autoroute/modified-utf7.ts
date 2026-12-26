// IMAP's modified UTF-7 (RFC 3501, 5.1.3), the form Dovecot keeps folder names
// in on disk: "&" opens a base64 run of UTF-16BE where "," stands for "/", "-"
// closes it, and "&-" is a literal "&". Null for a name that is not valid.
export function decodeModifiedUtf7(input: string) {
  let out = "";
  let i = 0;
  while (i < input.length) {
    const ch = input.charAt(i);
    if (ch !== "&") {
      out += ch;
      i += 1;
      continue;
    }
    const end = input.indexOf("-", i + 1);
    if (end === -1) return null;
    const run = input.slice(i + 1, end);
    if (run === "") {
      out += "&";
    } else {
      if (!/^[A-Za-z0-9+,]+$/.test(run)) return null;
      const bytes = Buffer.from(run.replace(/,/g, "/"), "base64");
      if (bytes.length === 0 || bytes.length % 2 !== 0) return null;
      out += bytes.swap16().toString("utf16le");
    }
    i = end + 1;
  }
  return out;
}

// A Maildir++ entry (".Été.Août" encoded) as the folder a mail client shows
// ("Été/Août"): the leading dot dropped, each level decoded, "/" between them.
export function decodeMaildirFolder(entry: string) {
  if (!entry.startsWith(".") || entry.length < 2) return null;
  const levels = entry.slice(1).split(".").map(decodeModifiedUtf7);
  if (levels.some((level) => level === null || level === "")) return null;
  return levels.join("/");
}
