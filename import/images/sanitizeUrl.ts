import { isPublicHttpsUrl } from '@/import/net/publicUrl';

const RESIZE_PARAMS = new Set([
  'w',
  'h',
  'width',
  'height',
  'fit',
  'crop',
  'quality',
  'q',
  'auto',
  'dpr',
  'resize',
  'fm',
  'format',
  'sharp',
  'blur',
  'sat',
  'max-w',
  'max-h',
  'maxwidth',
  'maxheight',
]);

const SIGNED_HINTS = [
  'signature',
  'sig',
  'token',
  'expires',
  'expire',
  'policy',
  'key-pair-id',
  'x-amz-',
  'x-goog-',
  'auth',
];

function looksSigned(name: string): boolean {
  const lower = name.toLowerCase();
  return SIGNED_HINTS.some((hint) => lower.includes(hint));
}

export function sanitizeRecipeImageUrl(
  raw: string | null | undefined,
  baseUrl: string,
): string | null {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^data:/i.test(trimmed)) return null;

  let absolute: URL;
  try {
    absolute = new URL(trimmed, baseUrl);
  } catch {
    return null;
  }

  if (absolute.protocol !== 'https:') return null;

  const hostPath = `${absolute.protocol}//${absolute.host}${absolute.pathname}`;
  if (!isPublicHttpsUrl(hostPath)) return null;

  const params = absolute.searchParams;
  const keys = [...params.keys()];
  const hasSigned = keys.some((key) => looksSigned(key));

  for (const key of keys) {
    if (!RESIZE_PARAMS.has(key.toLowerCase())) continue;
    if (hasSigned && looksSigned(key)) continue;
    params.delete(key);
  }

  const query = params.toString();
  absolute.search = query ? `?${query}` : '';
  return absolute.toString();
}
