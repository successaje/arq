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

function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n");
}
