import type { ShareIntent } from 'expo-share-intent';

import type { AutoImportPayload } from '@/import/autoImport';
import { extractUrl } from '@/import/parse/url';

export type ParsedShareIntent = {
  url?: string;
  text?: string;
  caption?: string;
  sharedText?: string;
  videoPath?: string;
  imagePath?: string;
  mimeType?: string;
};

const HOSTILE_SCHEMES = ['javascript:', 'file:', 'data:', 'vbscript:', 'about:', 'blob:'];

function hasHostileScheme(url: string): boolean {
  const lowerUrl = url.toLowerCase().trim();
  return HOSTILE_SCHEMES.some((scheme) => lowerUrl.startsWith(scheme));
}

function collapseWhitespace(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseShareIntent(shareIntent: ShareIntent | null): ParsedShareIntent | null {
  if (!shareIntent) {
    return null;
  }

  const rawText = shareIntent.text?.trim() || '';
  const webUrl = shareIntent.webUrl?.trim() || '';

  let videoPath: string | undefined;
  let imagePath: string | undefined;
  let mimeType: string | undefined;

  if (shareIntent.files && shareIntent.files.length > 0) {
    const videoFile = shareIntent.files.find((file) => file.mimeType?.startsWith('video/'));
    if (videoFile) {
      videoPath = videoFile.path;
      mimeType = videoFile.mimeType ?? undefined;
    } else {
      const imageFile = shareIntent.files.find((file) => file.mimeType?.startsWith('image/'));
      if (imageFile) {
        imagePath = imageFile.path;
        mimeType = imageFile.mimeType ?? undefined;
      }
    }
  }

  if (webUrl && hasHostileScheme(webUrl)) {
    return null;
  }

  if (webUrl) {
    const caption =
      rawText && rawText !== webUrl ? collapseWhitespace(rawText.replace(webUrl, '')) : undefined;
    return {
      url: webUrl,
      text: rawText,
      ...(caption ? { caption } : {}),
      ...(videoPath ? { videoPath } : {}),
      ...(imagePath ? { imagePath } : {}),
      ...(mimeType ? { mimeType } : {}),
    };
  }

  const extractedUrl = extractUrl(rawText);
  if (extractedUrl) {
    if (hasHostileScheme(extractedUrl)) {
      return null;
    }
    const caption = collapseWhitespace(rawText.replace(extractedUrl, '')) || undefined;
    return {
      url: extractedUrl,
      text: rawText,
      ...(caption ? { caption } : {}),
      ...(videoPath ? { videoPath } : {}),
      ...(imagePath ? { imagePath } : {}),
      ...(mimeType ? { mimeType } : {}),
    };
  }

  if (videoPath || imagePath) {
    return {
      ...(videoPath ? { videoPath } : {}),
      ...(imagePath ? { imagePath } : {}),
      ...(mimeType ? { mimeType } : {}),
    };
  }

  if (rawText) {
    return {
      text: rawText,
      caption: rawText,
    };
  }

  return null;
}

export function toAutoImportPayload(parsed: ParsedShareIntent): AutoImportPayload {
  return {
    url: parsed.url,
    sharedText: parsed.sharedText ?? parsed.caption,
    videoPath: parsed.videoPath,
    sourceName: parsed.url,
  };
}
