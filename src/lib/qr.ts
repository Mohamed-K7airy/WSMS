/**
 * Normalizes raw table QR codes or scanned /scan/[qrCode] URLs into canonical uppercase table identifiers.
 */
export function normalizeQrCode(raw: string): string {
  const trimmed = raw.trim();
  const scanMatch = trimmed.match(/\/scan\/([^/?#]+)/i);
  if (scanMatch?.[1]) {
    return decodeURIComponent(scanMatch[1]).trim().toUpperCase();
  }
  return trimmed.toUpperCase();
}
