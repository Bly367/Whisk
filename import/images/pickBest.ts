import { extractImageCandidates } from '@/import/images/extract';
import { sanitizeRecipeImageUrl } from '@/import/images/sanitizeUrl';
import { scoreImageCandidate } from '@/import/images/score';
import type { ImageCandidate } from '@/import/images/types';

export function rankImageCandidates(candidates: ImageCandidate[]): ImageCandidate[] {
  return candidates
    .map((candidate) => ({ candidate, result: scoreImageCandidate(candidate) }))
    .filter((entry) => !entry.result.rejected)
    .sort((a, b) => b.result.score - a.result.score)
    .map((entry) => entry.candidate);
}

export function pickBestFromCandidates(candidates: ImageCandidate[]): string | null {
  return rankImageCandidates(candidates)[0]?.url ?? null;
}

export function pickBestRecipeImage(html: string, baseUrl: string): string | null {
  return pickBestFromCandidates(extractImageCandidates(html, baseUrl));
}

export function pickBestFromUrls(
  urls: (string | null | undefined)[],
  baseUrl: string,
  source: ImageCandidate['source'] = 'og',
): string | null {
  const candidates: ImageCandidate[] = [];
  for (const raw of urls) {
    const url = sanitizeRecipeImageUrl(raw, baseUrl);
    if (url) candidates.push({ url, source });
  }
  return pickBestFromCandidates(candidates);
}
