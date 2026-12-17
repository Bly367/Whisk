import {
  draftFromExtracted,
  extractPageMetadata,
  extractRecipeJsonLd,
} from '@/import/parse/jsonLd';
import { parseRecipeText } from '@/import/parse/parseRecipeText';
import { canonicalizeUrl, detectSource, isSocialSource } from '@/import/parse/url';
import type { ImportAdapter, ImportAdapterInput, ImportAdapterResult } from '@/import/types';
import { DEFAULT_FALLBACKS } from '@/import/types';
import { fetchText } from '@/import/net/fetchText';

export const WEBSITE_ADAPTER_ID = 'website-jsonld';

async function fetchHtml(url: string): Promise<string> {
  const response = await fetchText(url);
  if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
  const contentType = response.contentType ?? '';
  if (
    contentType &&
    !contentType.includes('text/html') &&
    !contentType.includes('application/xhtml+xml')
  ) {
    throw Object.assign(new Error('not-html'), { code: 'unsupported' as const });
  }
  return response.text;
}

/**
 * Website importer: fetch HTML and extract schema.org Recipe JSON-LD.
 * Social hosts are rejected here; share auto-import (import/autoImport.ts) owns them.
 */
export function createWebsiteAdapter(
  fetchHtmlImpl: (url: string) => Promise<string> = fetchHtml,
): ImportAdapter {
  return {
    id: WEBSITE_ADAPTER_ID,
    kind: 'website',
    label: 'Website URL',

    canHandle(input: ImportAdapterInput): boolean {
      if (input.url?.trim()) {
        try {
          const url = canonicalizeUrl(input.url);
          return !isSocialSource(detectSource(url));
        } catch {
          return false;
        }
      }
      // Paste-only (no URL) is the Add → Paste a link fallback used by ios-sim-verify.
      return Boolean(input.text?.trim());
    },

    async import(input: ImportAdapterInput): Promise<ImportAdapterResult> {
      const pasted = input.text?.trim() || '';
      if (!input.url?.trim() && pasted) {
        const draft = await parseRecipeText(pasted, {
          sourceKind: 'website',
          adapterId: WEBSITE_ADAPTER_ID,
          titleHint: null,
          sourceUrl: null,
          sourceName: WEBSITE_ADAPTER_ID,
          heuristicKind: 'paste',
        });
        if (draft) return { ok: true, draft };
        return {
          ok: false,
          error: {
            code: 'parse_failed',
            message: 'Could not find ingredients or steps in the pasted text.',
            fallbacks: DEFAULT_FALLBACKS,
          },
        };
      }

      const raw = input.url ?? input.text ?? '';
      let url: string;
      try {
        url = canonicalizeUrl(raw);
      } catch {
        return {
          ok: false,
          error: {
            code: 'invalid_url',
            message: 'Paste a valid public recipe link.',
            fallbacks: DEFAULT_FALLBACKS,
          },
        };
      }

      const source = detectSource(url);
      if (isSocialSource(source)) {
        return {
          ok: false,
          error: {
            code: 'unsupported',
            message:
              'Share Instagram/TikTok posts to Whisk to import them automatically. Whisk will not invent a recipe from the URL alone.',
            fallbacks: ['paste_text', 'scan', 'manual', 'try_again'],
          },
        };
      }

      let html: string;
      try {
        html = await fetchHtmlImpl(url);
      } catch (error) {
        if (
          error &&
          typeof error === 'object' &&
          'code' in error &&
          (error as { code?: string }).code === 'unsupported'
        ) {
          return {
            ok: false,
            error: {
              code: 'unsupported',
              message: 'That link does not point to a webpage.',
              fallbacks: DEFAULT_FALLBACKS,
            },
          };
        }
        return {
          ok: false,
          error: {
            code: 'network',
            message:
              'Whisk could not reach that page. Try again, paste the recipe text, or create it manually.',
            fallbacks: DEFAULT_FALLBACKS,
          },
        };
      }

      const structured = extractRecipeJsonLd(html, url);
      if (structured) {
        return {
          ok: true,
          draft: draftFromExtracted(structured, {
            adapterId: WEBSITE_ADAPTER_ID,
            sourceKind: 'website',
            sourceUrl: url,
          }),
        };
      }

      const metadata = extractPageMetadata(html);
      if (input.text?.trim()) {
        const draft = await parseRecipeText(input.text.trim(), {
          sourceKind: 'website',
          adapterId: WEBSITE_ADAPTER_ID,
          titleHint: metadata.title ?? null,
          sourceUrl: url,
          sourceName: WEBSITE_ADAPTER_ID,
          heuristicKind: 'paste',
        });
        if (draft) return { ok: true, draft };
        return {
          ok: false,
          error: {
            code: 'parse_failed',
            message: 'Could not find ingredients or steps in the pasted text.',
            fallbacks: DEFAULT_FALLBACKS,
          },
        };
      }

      return {
        ok: false,
        error: {
          code: 'needs_input',
          message: metadata.title
            ? `Found “${metadata.title}” but no structured recipe. Paste the ingredients and steps, scan a photo, or create manually.`
            : 'No structured recipe was found on that page. Paste the recipe text, scan a photo, or create manually.',
          fallbacks: ['paste_text', 'scan', 'manual', 'try_again'],
        },
      };
    },
  };
}

export const websiteAdapter = createWebsiteAdapter();
