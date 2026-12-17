/**
 * Hot-path microbenches for `npm run timing`.
 * Named `.bench.ts` so the default Jest suite does not pick this file up.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { createRepositories } from '@/data/repositories';
import { createTestDbClient } from '@/data/testing/createTestDb';
import { DEFAULT_LIBRARY_FILTERS, applyLibraryFilters } from '@/features/recipes/libraryFilters';
import { groupGroceryItems } from '@/features/shop/groupItems';
import { draftFromPastedText } from '@/import/parse/pasteText';
import { canonicalizeUrl, detectSource, extractUrl } from '@/import/parse/url';
import { cleanSocialCaption } from '@/import/social/cleanCaption';
import { cleanupAudioFile, extractAudioFromVideo } from '@/import/transcribe/audioExtract';
import { checkWhisperModelStatus, transcribeAudio } from '@/import/transcribe/whisper';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: '/documents/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  deleteAsync: jest.fn(async () => undefined),
  createDownloadResumable: jest.fn(() => ({
    downloadAsync: jest.fn(async () => ({ uri: '/documents/ggml-tiny.en.bin' })),
  })),
}));

type Sample = {
  name: string;
  unit: 'ms';
  iterations: number;
  min: number;
  median: number;
  p95: number;
  mean: number;
  notes?: string;
};

function summarize(name: string, samples: number[], notes?: string): Sample {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
  return {
    name,
    unit: 'ms',
    iterations: samples.length,
    min: Number(sorted[0].toFixed(3)),
    median: Number(median.toFixed(3)),
    p95: Number(p95.toFixed(3)),
    mean: Number((sum / samples.length).toFixed(3)),
    notes,
  };
}

async function timeAsync(iterations: number, fn: () => Promise<void>): Promise<number[]> {
  const samples: number[] = [];
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    await fn();
    samples.push(performance.now() - start);
  }
  return samples;
}

function timeSync(iterations: number, fn: () => void): number[] {
  const samples: number[] = [];
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  return samples;
}

const PASTE = `Simple Pasta

Ingredients:
1 lb pasta
2 tbsp olive oil
3 cloves garlic
Salt and pepper to taste

Instructions:
1. Boil pasta according to package
2. Sauté garlic in oil
3. Toss pasta with garlic oil
4. Season and serve
`;

const CAPTION = `Garlic butter pasta 🍝

Ingredients
- 8 oz spaghetti
- 3 tbsp butter
- 4 cloves garlic
- 1/4 cup parmesan

Instructions
1. Boil the pasta.
2. Melt butter and cook garlic.
3. Toss with parmesan.
Follow me for more recipes!`;

const URLS = [
  'https://www.allrecipes.com/recipe/123/pasta/?utm_source=ig',
  'https://www.instagram.com/reel/abc123/?igsh=xyz',
  'https://www.tiktok.com/@cook/video/1234567890',
  'Check this https://bbcgoodfood.com/recipes/soup tonight',
];

describe('timing hot paths', () => {
  const samples: Sample[] = [];

  it('share import pipeline (pure JS)', () => {
    samples.push(
      summarize(
        'share.extract_canonicalize_detect',
        timeSync(200, () => {
          for (const input of URLS) {
            const url = extractUrl(input) ?? input;
            detectSource(canonicalizeUrl(url));
          }
        }),
        'extractUrl + canonicalizeUrl + detectSource over 4 share-like inputs',
      ),
    );
    samples.push(
      summarize(
        'share.draftFromPastedText',
        timeSync(80, () => {
          draftFromPastedText({ text: PASTE, adapterId: 'paste' });
        }),
      ),
    );
    samples.push(
      summarize(
        'share.cleanSocialCaption',
        timeSync(80, () => {
          cleanSocialCaption(CAPTION, 'Instagram');
        }),
      ),
    );
  });

  it('audio extract (mocked native module)', async () => {
    samples.push(
      summarize(
        'audio.extractAudioFromVideo',
        await timeAsync(40, async () => {
          const result = await extractAudioFromVideo('/videos/recipe.mp4');
          if (!result.ok) {
            throw new Error(result.error.message);
          }
          await cleanupAudioFile(result.result.audioPath);
        }),
        'jest maps whisk-audio to __mocks__/whisk-audio.ts',
      ),
    );
  });

  it('whisper model load and cache (mocked whisper.rn)', async () => {
    const first: number[] = [];
    const cached: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const coldStart = performance.now();
      const firstResult = await transcribeAudio('/tmp/audio.wav');
      first.push(performance.now() - coldStart);
      expect(firstResult.ok).toBe(true);

      const hotStart = performance.now();
      const secondResult = await transcribeAudio('/tmp/audio.wav');
      cached.push(performance.now() - hotStart);
      expect(secondResult.ok).toBe(true);
    }
    samples.push(
      summarize(
        'whisper.transcribeAudio.first',
        first,
        'Includes mock initWhisper; FileSystem reports model already present',
      ),
    );
    samples.push(
      summarize(
        'whisper.transcribeAudio.cached',
        cached,
        'Second call in-process reuses cached Whisper context',
      ),
    );
    samples.push(
      summarize(
        'whisper.checkWhisperModelStatus',
        await timeAsync(40, async () => {
          await checkWhisperModelStatus('tiny');
        }),
      ),
    );
  });

  it('SQLite repository queries (better-sqlite3 test DB)', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    const ids: string[] = [];
    for (let i = 0; i < 80; i += 1) {
      const created = repos.recipes.create({
        title: `Timing recipe ${i}`,
        servings: 4,
        ingredients: [
          { name: i % 2 === 0 ? 'garlic' : 'onion', quantity: '2', unit: 'cloves' },
          { name: 'olive oil', quantity: '1', unit: 'tbsp' },
        ],
        instructions: [{ id: `s${i}`, text: 'Cook until done.', position: 0 }],
      });
      ids.push(created.id);
    }
    const list = repos.grocery.create({
      name: 'Week list',
      items: Array.from({ length: 40 }, (_, i) => ({
        name: `Item ${i}`,
        quantity: '1',
        aisle: i % 2 === 0 ? 'produce' : 'dairy',
      })),
    });
    const plan = repos.mealPlans.getOrCreateForWeek('2026-12-14');

    samples.push(
      summarize(
        'sqlite.recipes.list',
        timeSync(60, () => {
          repos.recipes.list({ sort: 'newest' });
        }),
        '80 recipes with ingredients; batched list query',
      ),
    );
    samples.push(
      summarize(
        'sqlite.recipes.list.search',
        timeSync(60, () => {
          repos.recipes.list({ search: 'garlic' });
        }),
      ),
    );
    samples.push(
      summarize(
        'sqlite.recipes.getById',
        timeSync(80, () => {
          repos.recipes.getById(ids[iSafe(ids)]);
        }),
      ),
    );
    samples.push(
      summarize(
        'sqlite.grocery.getById',
        timeSync(60, () => {
          repos.grocery.getById(list.id);
        }),
        '40 items hydrated',
      ),
    );
    samples.push(
      summarize(
        'sqlite.mealPlans.getById',
        timeSync(60, () => {
          repos.mealPlans.getById(plan.id);
        }),
      ),
    );
  });

  it('list filter + grocery grouping (in-memory render prep)', () => {
    const db = createTestDbClient();
    const repos = createRepositories(db);
    for (let i = 0; i < 120; i += 1) {
      repos.recipes.create({
        title: `List recipe ${i}`,
        cookMinutes: i % 40,
        ingredients: [{ name: i % 3 === 0 ? 'basil' : 'salt' }],
      });
    }
    const items = repos.recipes.list();
    samples.push(
      summarize(
        'list.applyLibraryFilters',
        timeSync(80, () => {
          applyLibraryFilters(items, { ...DEFAULT_LIBRARY_FILTERS, cookTime: 'le30' }, null);
        }),
        '120 listed recipes filtered as the Recipes tab does before render',
      ),
    );

    const grocery = repos.grocery.create({
      name: 'Grouped',
      items: Array.from({ length: 60 }, (_, i) => ({
        name: `G${i}`,
        aisle: ['produce', 'dairy', 'pantry', 'meat'][i % 4],
      })),
    });
    samples.push(
      summarize(
        'list.groupGroceryItems',
        timeSync(80, () => {
          groupGroceryItems(grocery.items, 'aisle');
        }),
      ),
    );
  });

  afterAll(() => {
    const out = process.env.TIMING_HOTPATHS_OUT;
    if (!out) return;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify({ hotPaths: samples }, null, 2)}\n`);
  });
});

function iSafe(ids: string[]): number {
  return Math.floor(ids.length / 2);
}
