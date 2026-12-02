/** Human-readable fields of an email, for display only (never hashed). */
import PostalMime from "postal-mime";

export interface EmailSummary {
  subject: string;
  from: { name?: string; address?: string };
  to: string[];
  date?: string;
  messageId?: string;
  /** First ~600 characters of the plain-text body */
  preview: string;
  attachments: number;
}

export async function summarizeEmail(raw: Uint8Array): Promise<EmailSummary> {
  const parsed = await PostalMime.parse(raw);
  const text = (parsed.text ?? stripHtml(parsed.html ?? "")).replace(/\r\n/g, "\n").trim();
  return {
    subject: parsed.subject?.trim() || "(no subject)",
    from: { name: parsed.from?.name || undefined, address: parsed.from?.address || undefined },
    to: (parsed.to ?? []).map((a) => a.address ?? a.name ?? "").filter(Boolean),
    date: parsed.date ?? undefined,
    messageId: parsed.messageId ?? undefined,
    preview: text.length > 600 ? `${text.slice(0, 600)}…` : text,
    attachments: parsed.attachments?.length ?? 0,
  };
}

/** Plain text of an HTML-only email, laid out roughly as a mail client shows it. */
function stripHtml(html: string): string {
  const text = html
    .replace(/<(head|script|style|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    // Source line breaks and indentation are not text in HTML; only markup breaks lines.
    .replace(/\s+/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|blockquote|table)\s*>/gi, "\n\n")
    .replace(/<\/(div|li|tr)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text)
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  pound: "£",
  yen: "¥",
  cent: "¢",
};

/**
 * Decode character references in a single pass, so "&amp;lt;" stays the text
 * "&lt;" instead of turning into "<". Unknown references are left as written.
 */
function decodeEntities(text: string): string {
  return text.replace(/&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]{2,8});/gi, (ref, name: string) => {
    if (name.startsWith("#")) {
      const hex = name[1] === "x" || name[1] === "X";
      const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ref;
    }
    return NAMED_ENTITIES[name.toLowerCase()] ?? ref;
  });
}
