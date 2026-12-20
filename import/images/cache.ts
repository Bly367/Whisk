import { isPublicHttpsUrl } from '@/import/net/publicUrl';

const CACHE_DIR = 'recipe-images';

type LegacyFileSystem = typeof import('expo-file-system/legacy');

function getFileSystem(): LegacyFileSystem {
  // Lazily resolve so unit tests that never cache images do not load native FS.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-file-system/legacy') as LegacyFileSystem;
}

function extensionFor(url: string): string {
  try {
    const path = new URL(url).pathname;
    const match = path.match(/\.(jpe?g|png|webp|gif|avif)$/i);
    if (match) return `.${match[1].toLowerCase().replace('jpeg', 'jpg')}`;
  } catch {
    // fall through
  }
  return '.jpg';
}

function hashUri(uri: string): string {
  let hash = 2166136261;
  for (let i = 0; i < uri.length; i += 1) {
    hash ^= uri.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function publicHttpsHostPath(uri: string): string | null {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== 'https:') return null;
    const hostPath = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    return isPublicHttpsUrl(hostPath) ? hostPath : null;
  } catch {
    return null;
  }
}

export async function cacheRecipeImage(uri: string | null | undefined): Promise<string | null> {
  if (uri == null) return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('file:') || trimmed.startsWith('/')) {
    return trimmed;
  }

  if (!publicHttpsHostPath(trimmed)) {
    return trimmed;
  }

  try {
    const FileSystem = getFileSystem();
    const root = FileSystem.documentDirectory;
    if (!root) return trimmed;

    const localPath = `${root}${CACHE_DIR}/${hashUri(trimmed)}${extensionFor(trimmed)}`;
    await FileSystem.makeDirectoryAsync(`${root}${CACHE_DIR}/`, { intermediates: true });

    const info = await FileSystem.getInfoAsync(localPath);
    if (info.exists && !(info as { isDirectory?: boolean }).isDirectory) {
      return localPath;
    }

    const result = await FileSystem.downloadAsync(trimmed, localPath, {
      cache: true,
    });
    if (result.status >= 200 && result.status < 300 && result.uri) {
      return result.uri;
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}
