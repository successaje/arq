import type { ArqSealedFileV1 } from "@arq/core";

export function downloadText(filename: string, content: string | Uint8Array, type = "application/json") {
  const part: BlobPart = typeof content === "string" ? content : (content.slice().buffer as ArrayBuffer);
  const url = URL.createObjectURL(new Blob([part], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sealedFileName(subject: string, commitment: string): string {
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${slug || "email"}-${commitment.slice(2, 8)}.arq`;
}

export function downloadSealed(subject: string, sealed: ArqSealedFileV1) {
  downloadText(sealedFileName(subject, sealed.commitment), JSON.stringify(sealed, null, 2));
}

/** The original email, byte for byte, from a bundle. */
export function downloadEml(subject: string, emlBase64: string, bytes: (b64: string) => Uint8Array) {
  const slug = subject.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "email";
  downloadText(`${slug}.eml`, bytes(emlBase64), "message/rfc822");
}
