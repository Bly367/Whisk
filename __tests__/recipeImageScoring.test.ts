import {
  extractImageCandidates,
  pickBestRecipeImage,
  sanitizeRecipeImageUrl,
  scoreImageCandidate,
} from '@/import/images';

describe('sanitizeRecipeImageUrl', () => {
  it('normalizes protocol-relative URLs against an https base', () => {
    expect(sanitizeRecipeImageUrl('//cdn.example.com/food.jpg', 'https://example.com/recipe')).toBe(
      'https://cdn.example.com/food.jpg',
    );
  });

  it('resolves relative paths against the page URL', () => {
    expect(sanitizeRecipeImageUrl('/images/pasta.jpg', 'https://example.com/recipes/pasta')).toBe(
      'https://example.com/images/pasta.jpg',
    );
  });

  it('rejects data-URI placeholders and non-https schemes', () => {
    expect(sanitizeRecipeImageUrl('data:image/png;base64,aaa', 'https://example.com')).toBeNull();
    expect(sanitizeRecipeImageUrl('http://example.com/food.jpg', 'https://example.com')).toBeNull();
    expect(sanitizeRecipeImageUrl('javascript:alert(1)', 'https://example.com')).toBeNull();
  });

  it('strips common CDN resize params when the base asset remains reachable-looking', () => {
    expect(
      sanitizeRecipeImageUrl(
        'https://cdn.example.com/photo.jpg?w=100&h=100&fit=crop&quality=60',
        'https://example.com',
      ),
    ).toBe('https://cdn.example.com/photo.jpg');
  });

  it('preserves signed URL query params that look like auth tokens', () => {
    const signed =
      'https://cdn.example.com/photo.jpg?X-Amz-Signature=abc&X-Amz-Expires=3600&w=200';
    expect(sanitizeRecipeImageUrl(signed, 'https://example.com')).toBe(
      'https://cdn.example.com/photo.jpg?X-Amz-Signature=abc&X-Amz-Expires=3600',
    );
  });
});

describe('scoreImageCandidate', () => {
  it('rejects favicons, logos, icons, avatars, tracking pixels, and tiny assets', () => {
    const junk = [
      'https://example.com/favicon.ico',
      'https://example.com/logo.png',
      'https://example.com/icons/sprite.svg',
      'https://cdn.example.com/avatar/user-123.jpg',
      'https://example.com/pixel.gif',
      'https://example.com/spacer.png',
      'https://example.com/badge-verified.png',
    ];
    for (const url of junk) {
      const result = scoreImageCandidate({ url, source: 'img' });
      expect(result.rejected).toBeTruthy();
      expect(result.score).toBeLessThan(0);
    }
  });

  it('rejects extreme banner/strip aspect ratios', () => {
    const banner = scoreImageCandidate({
      url: 'https://cdn.example.com/hero-banner.jpg',
      source: 'og',
      width: 1600,
      height: 120,
    });
    expect(banner.rejected).toBe('aspect');
  });

  it('ranks higher-resolution food heroes above small thumbs', () => {
    const hero = scoreImageCandidate({
      url: 'https://cdn.example.com/recipes/pasta-hero.jpg',
      source: 'jsonld',
      width: 1600,
      height: 1200,
    });
    const thumb = scoreImageCandidate({
      url: 'https://cdn.example.com/recipes/pasta-thumb.jpg',
      source: 'img',
      width: 120,
      height: 90,
    });
    expect(hero.rejected).toBeUndefined();
    expect(hero.score).toBeGreaterThan(thumb.score);
  });

  it('prefers json-ld and og sources over generic page images', () => {
    const jsonld = scoreImageCandidate({
      url: 'https://cdn.example.com/food-a.jpg',
      source: 'jsonld',
      width: 800,
      height: 600,
    });
    const img = scoreImageCandidate({
      url: 'https://cdn.example.com/food-b.jpg',
      source: 'img',
      width: 800,
      height: 600,
    });
    expect(jsonld.score).toBeGreaterThan(img.score);
  });
});

describe('extractImageCandidates + pickBestRecipeImage', () => {
  const html = `
    <html>
      <head>
        <meta property="og:image" content="https://cdn.example.com/og-pasta.jpg" />
        <meta name="twitter:image" content="https://cdn.example.com/tw-pasta.jpg" />
        <link rel="icon" href="/favicon.ico" />
        <script type="application/ld+json">
          {
            "@type": "Recipe",
            "name": "Pasta",
            "image": [
              "https://cdn.example.com/favicon-like-icon.png",
              {"@type":"ImageObject","url":"https://cdn.example.com/pasta-hero.jpg","width":1600,"height":1067},
              "https://cdn.example.com/logo.png"
            ]
          }
        </script>
      </head>
      <body>
        <img src="https://cdn.example.com/pixel.gif" width="1" height="1" />
        <img src="/static/avatar.png" width="48" height="48" />
        <img src="//cdn.example.com/wide-banner.jpg" width="1200" height="80" />
        <img src="https://cdn.example.com/pasta-plate.jpg" width="900" height="700" alt="Pasta plate" />
      </body>
    </html>
  `;

  it('collects json-ld, og, twitter, and page img candidates after sanitizing URLs', () => {
    const candidates = extractImageCandidates(html, 'https://example.com/pasta');
    const urls = candidates.map((c) => c.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        'https://cdn.example.com/og-pasta.jpg',
        'https://cdn.example.com/tw-pasta.jpg',
        'https://cdn.example.com/pasta-hero.jpg',
        'https://cdn.example.com/pasta-plate.jpg',
      ]),
    );
    expect(urls.some((url) => url.includes('favicon'))).toBe(false);
  });

  it('picks the sharpest food hero and rejects junk/logos/banners', () => {
    expect(pickBestRecipeImage(html, 'https://example.com/pasta')).toBe(
      'https://cdn.example.com/pasta-hero.jpg',
    );
  });

  it('returns null when only junk images are present', () => {
    const junkOnly = `
      <html><head>
        <meta property="og:image" content="https://example.com/logo.png" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body><img src="https://example.com/pixel.gif" width="1" height="1" /></body></html>
    `;
    expect(pickBestRecipeImage(junkOnly, 'https://example.com')).toBeNull();
  });
});
