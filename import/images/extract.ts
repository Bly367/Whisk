import { sanitizeRecipeImageUrl } from '@/import/images/sanitizeUrl';
import type { ImageCandidate, ImageCandidateSource } from '@/import/images/types';

type JsonLd = Record<string, unknown>;

const decodeEntities = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

function metaContent(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    'i',
  );
  const reverse = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
    'i',
  );
  const raw = html.match(pattern)?.[1] ?? html.match(reverse)?.[1];
  return raw ? decodeEntities(raw).trim() || undefined : undefined;
}

function looksLikeFaviconPath(url: string): boolean {
  try {
    return /favicon/i.test(new URL(url).pathname);
  } catch {
    return /favicon/i.test(url);
  }
}

function pushUnique(
  list: ImageCandidate[],
  seen: Set<string>,
  candidate: ImageCandidate | null,
): void {
  if (!candidate?.url || seen.has(candidate.url) || looksLikeFaviconPath(candidate.url)) return;
  seen.add(candidate.url);
  list.push(candidate);
}

function parseDimension(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string') {
    const match = value.match(/[\d.]+/);
    if (match) {
      const n = Number(match[0]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return undefined;
}

function candidatesFromJsonLdImage(
  value: unknown,
  baseUrl: string,
): ImageCandidate[] {
  const items = Array.isArray(value) ? value : [value];
  const out: ImageCandidate[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      const url = sanitizeRecipeImageUrl(item, baseUrl);
      if (url) out.push({ url, source: 'jsonld' });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const node = item as JsonLd;
    const url = sanitizeRecipeImageUrl(
      typeof node.url === 'string'
        ? node.url
        : typeof node.contentUrl === 'string'
          ? node.contentUrl
          : null,
      baseUrl,
    );
    if (!url) continue;
    out.push({
      url,
      source: 'jsonld',
      width: parseDimension(node.width),
      height: parseDimension(node.height),
    });
  }
  return out;
}

function findRecipeImages(value: unknown, baseUrl: string, out: ImageCandidate[]): void {
  if (Array.isArray(value)) {
    for (const child of value) findRecipeImages(child, baseUrl, out);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const node = value as JsonLd;
  const type = node['@type'];
  const isRecipe =
    type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'));
  if (isRecipe && node.image != null) {
    out.push(...candidatesFromJsonLdImage(node.image, baseUrl));
  }
  for (const child of Object.values(node)) {
    findRecipeImages(child, baseUrl, out);
  }
}

function extractJsonLdImages(html: string, baseUrl: string): ImageCandidate[] {
  const scripts = [
    ...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  const collected: ImageCandidate[] = [];
  for (const script of scripts) {
    try {
      const parsed: unknown = JSON.parse(decodeEntities(script[1].trim()));
      findRecipeImages(parsed, baseUrl, collected);
    } catch {
      // skip malformed blocks
    }
  }
  return collected;
}

function extractImgTags(html: string, baseUrl: string): ImageCandidate[] {
  const out: ImageCandidate[] = [];
  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    if (/rel=["'][^"']*icon/i.test(tag)) continue;
    const src =
      tag.match(/\bsrc=["']([^"']+)["']/i)?.[1] ??
      tag.match(/\bdata-src=["']([^"']+)["']/i)?.[1];
    if (!src) continue;
    const url = sanitizeRecipeImageUrl(decodeEntities(src), baseUrl);
    if (!url) continue;
    const width = parseDimension(tag.match(/\bwidth=["']?(\d+)/i)?.[1]);
    const height = parseDimension(tag.match(/\bheight=["']?(\d+)/i)?.[1]);
    const alt = tag.match(/\balt=["']([^"']*)["']/i)?.[1];
    out.push({
      url,
      source: 'img',
      width,
      height,
      alt: alt ? decodeEntities(alt) : undefined,
    });
  }
  return out;
}

function metaCandidate(
  html: string,
  key: string,
  source: ImageCandidateSource,
  baseUrl: string,
): ImageCandidate | null {
  const content = metaContent(html, key);
  if (!content) return null;
  const url = sanitizeRecipeImageUrl(content, baseUrl);
  return url ? { url, source } : null;
}

export function extractImageCandidates(html: string, baseUrl: string): ImageCandidate[] {
  const seen = new Set<string>();
  const list: ImageCandidate[] = [];

  for (const candidate of extractJsonLdImages(html, baseUrl)) {
    pushUnique(list, seen, candidate);
  }

  pushUnique(list, seen, metaCandidate(html, 'og:image', 'og', baseUrl));
  pushUnique(list, seen, metaCandidate(html, 'og:image:url', 'og', baseUrl));
  pushUnique(list, seen, metaCandidate(html, 'twitter:image', 'twitter', baseUrl));
  pushUnique(list, seen, metaCandidate(html, 'twitter:image:src', 'twitter', baseUrl));

  for (const candidate of extractImgTags(html, baseUrl)) {
    pushUnique(list, seen, candidate);
  }

  return list;
}
