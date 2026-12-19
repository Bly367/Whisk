
const ALLOWED_SOURCE_PROTOCOLS = new Set(['https:', 'whisk-compat:']);
const ALLOWED_IMAGE_PROTOCOLS = new Set(['https:']);

function parseAbsoluteUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
}

export function sanitizeCompatSourceUrl(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const url = parseAbsoluteUrl(raw);
  if (!url) return null;
  if (!ALLOWED_SOURCE_PROTOCOLS.has(url.protocol.toLowerCase())) {
    return null;
  }
  return url.toString();
}

export function sanitizeCompatImageUri(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const url = parseAbsoluteUrl(raw);
  if (!url) return null;
  if (!ALLOWED_IMAGE_PROTOCOLS.has(url.protocol.toLowerCase())) {
    return null;
  }
  return url.toString();
}
