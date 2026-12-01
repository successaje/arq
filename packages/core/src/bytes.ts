/** Byte helpers shared by the DKIM, vault and sealing modules. */

/** Lossless bytes → string, one char per byte (latin1). DKIM works on raw octets. */
export function bytesToBinary(bytes: Uint8Array): string {
  let out = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return out;
}

/** Inverse of bytesToBinary. Chars above 0xFF are not expected (input came from bytes). */
export function binaryToBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}

export function toBytes(input: Uint8Array | ArrayBuffer | string): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new TextEncoder().encode(input);
}

export function base64ToBytes(b64: string): Uint8Array {
  return binaryToBytes(globalThis.atob(b64.replace(/\s+/g, "")));
}

export function bytesToBase64(bytes: Uint8Array): string {
  return globalThis.btoa(bytesToBinary(bytes));
}
