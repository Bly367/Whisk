/**
 * Characterization harness for the shrink PR: locks that deleted modules stay
 * gone and that caption/transcript parsers still expand the shared number words.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { NUMBER_WORDS } from '@/import/parse/numberWords';
import { draftFromTranscript } from '@/import/parse/transcript';
import { cleanSocialCaption } from '@/import/social/cleanCaption';

const root = join(__dirname, '..');

describe('shrink characterization', () => {
  it('does not keep the unused sharePayload module or archive reports', () => {
    expect(existsSync(join(root, 'import/sharePayload.ts'))).toBe(false);
    expect(existsSync(join(root, 'docs/archive/CODE_REVIEW_FINDINGS.md'))).toBe(false);
    expect(existsSync(join(root, 'docs/archive/phase-c2-integration-report.md'))).toBe(false);
  });

  it('caption and transcript parsers still map two/twelve via the shared table', () => {
    expect(NUMBER_WORDS.two).toBe('2');
    expect(NUMBER_WORDS.twelve).toBe('12');
    const caption = cleanSocialCaption(
      'Cookies\nIngredients:\ntwo cups flour\nSteps:\nMix.',
      'shared post',
    );
    expect(caption.ingredients.some((ing) => ing.quantity === '2' && /flour/i.test(ing.name))).toBe(
      true,
    );
    const transcript = draftFromTranscript({
      text: 'Cookies\nYou will need:\ntwo cups flour\nBake until golden.',
    });
    expect(
      transcript?.ingredients.some((ing) => ing.quantity === '2' && /flour/i.test(ing.name)),
    ).toBe(true);
  });
});
