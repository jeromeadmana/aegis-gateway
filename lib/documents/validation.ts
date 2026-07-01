/**
 * Strict upload validation: allow-list of file types verified by BOTH the
 * declared MIME type AND the file's magic bytes, plus a hard size cap.
 *
 * Checking magic bytes (not just the client-supplied MIME) prevents a caller
 * from disguising an executable as `image/png`.
 */

// Vercel hobby caps request bodies at ~4.5MB; stay under it.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export interface AllowedType {
  mime: string;
  extensions: string[];
  /** Leading magic-byte signature. */
  magic: number[];
}

const ALLOWED: AllowedType[] = [
  { mime: "application/pdf", extensions: [".pdf"], magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mime: "image/png", extensions: [".png"], magic: [0x89, 0x50, 0x4e, 0x47] }, // .PNG
  { mime: "image/jpeg", extensions: [".jpg", ".jpeg"], magic: [0xff, 0xd8, 0xff] }, // JPEG SOI
];

export type ValidationResult =
  | { ok: true; mime: string }
  | { ok: false; reason: string };

function matchesMagic(bytes: Uint8Array, magic: number[]): boolean {
  if (bytes.length < magic.length) return false;
  return magic.every((b, i) => bytes[i] === b);
}

export function validateUpload(
  fileName: string,
  declaredMime: string,
  bytes: Uint8Array,
): ValidationResult {
  if (bytes.length === 0) return { ok: false, reason: "File is empty." };
  if (bytes.length > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: `File exceeds the ${Math.round(MAX_FILE_BYTES / (1024 * 1024))}MB limit.`,
    };
  }

  const lower = fileName.toLowerCase();
  const candidate = ALLOWED.find((t) => t.mime === declaredMime);
  if (!candidate) {
    return { ok: false, reason: "Unsupported file type. Allowed: PDF, PNG, JPEG." };
  }
  if (!candidate.extensions.some((ext) => lower.endsWith(ext))) {
    return { ok: false, reason: "File extension does not match its declared type." };
  }
  if (!matchesMagic(bytes, candidate.magic)) {
    return { ok: false, reason: "File content does not match its declared type." };
  }
  return { ok: true, mime: candidate.mime };
}
