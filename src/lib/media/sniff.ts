/**
 * Magic-byte detection.
 *
 * A browser-supplied Content-Type is attacker-controlled, so it proves nothing.
 * Supabase Storage used to re-check this inside the bucket; that backstop is
 * gone, so the commit step reads the first bytes of the stored object and
 * decides for itself what the file actually is.
 */

export type SniffedType =
  | 'image/jpeg' | 'image/png' | 'image/webp'
  | 'video/mp4' | 'video/webm' | 'video/quicktime'
  | null;

function startsWith(buf: Buffer, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

export function sniffMime(buf: Buffer): SniffedType {
  // JPEG: FF D8 FF
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return 'image/jpeg';

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';

  // WebP: "RIFF" .... "WEBP"
  if (startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }

  // WebM / Matroska: 1A 45 DF A3
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm';

  // ISO-BMFF: "ftyp" at offset 4, then the brand decides mp4 vs mov.
  if (startsWith(buf, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = buf.subarray(8, 12).toString('latin1');
    if (brand === 'qt  ') return 'video/quicktime';
    return 'video/mp4';
  }

  return null;
}

export function isImage(mime: SniffedType): boolean {
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
}
