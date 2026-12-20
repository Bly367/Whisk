import type { ImageCandidate, ImageScoreResult } from '@/import/images/types';

const JUNK_PATH =
  /(?:^|\/)(?:favicon|logo|icons?|sprite|avatar|profile|badge|pixel|spacer|tracking|1x1|blank|placeholder)(?:\/|[-_.]|\.[a-z0-9]+|$)/i;

const JUNK_EXT = /\.(?:ico|svg)(?:$|\?)/i;

const SOURCE_BONUS: Record<ImageCandidate['source'], number> = {
  jsonld: 40,
  og: 30,
  twitter: 25,
  oembed: 28,
  video_thumb: 22,
  img: 10,
};

function aspectRatio(width?: number, height?: number): number | null {
  if (!width || !height || width <= 0 || height <= 0) return null;
  return width / height;
}

export function scoreImageCandidate(candidate: ImageCandidate): ImageScoreResult {
  const url = candidate.url;
  if (!url || !/^https:/i.test(url)) {
    return { score: -100, rejected: 'scheme' };
  }
  if (/^data:/i.test(url)) {
    return { score: -100, rejected: 'data_uri' };
  }

  let pathAndQuery = url;
  try {
    const parsed = new URL(url);
    pathAndQuery = `${parsed.pathname}${parsed.search}`;
  } catch {
    return { score: -100, rejected: 'scheme' };
  }

  if (JUNK_EXT.test(pathAndQuery) || JUNK_PATH.test(pathAndQuery)) {
    return { score: -50, rejected: 'junk' };
  }

  const width = candidate.width;
  const height = candidate.height;
  if ((width != null && width > 0 && width < 48) || (height != null && height > 0 && height < 48)) {
    return { score: -40, rejected: 'tiny' };
  }

  const ratio = aspectRatio(width, height);
  if (ratio != null && (ratio > 3.5 || ratio < 1 / 3.5)) {
    return { score: -30, rejected: 'aspect' };
  }

  let score = SOURCE_BONUS[candidate.source] ?? 0;

  if (width && height) {
    const area = width * height;
    score += Math.min(50, Math.log10(area) * 12);
    if (ratio != null && ratio >= 0.7 && ratio <= 1.6) score += 8;
  } else {
    score += 5;
  }

  if (/hero|recipe|food|dish|plate|meal|cook/i.test(pathAndQuery)) score += 6;
  if (/thumb|small|tiny|mini/i.test(pathAndQuery)) score -= 8;

  return { score };
}
