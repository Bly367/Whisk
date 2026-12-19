
export function normalizeOcrText(text: string): string {
  let result = text;

  result = result.replace(/\bl\s+(?=(cup|teaspoon|tsp|tablespoon|tbsp)\b)/gi, '1 ');
  result = result.replace(/\bl\/(\d)/g, '1/$1');

  result = result.replace(/(\d|I)\/2\b/g, '½');

  result = result.replace(/(?<!\d)%\s*(?=(teaspoons?|tsps?|tablespoons?|tbsps?|cups?)\b)/gi, '½ ');

  result = result.replace(/\bI\s+(?=(cup|teaspoon|tsp|tablespoon|tbsp|oz|lb|gram|kg|ml|liter)\b)/gi, '1 ');

  result = result.replace(/\bchii\b/gi, 'chili');

  return result;
}

export function mergeIngredientFragments(lines: string[]): string[] {
  const result: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]?.trim();
    if (!line) continue;

    const prevIndex = result.length - 1;
    const shouldMerge =
      prevIndex >= 0 &&
      isContinuationLine(line) &&
      !startsWithQuantity(line) &&
      !startsWithUppercase(line);

    if (shouldMerge) {
      const separator = result[prevIndex].endsWith(',') ? ' ' : ' ';
      result[prevIndex] += separator + line;
    } else {
      result.push(line);
    }
  }

  return result;
}

export function dedupeSteps(steps: string[]): string[] {
  return steps.filter((step) => {
    const trimmed = step.trim();
    if (!trimmed) return false;

    if (isQuantityFragment(trimmed)) return false;

    const words = trimmed.split(/\s+/);
    if (words.length === 1) {
      const word = words[0].toLowerCase();
      if (isImperativeVerb(word)) return true;
      if (/[.!?]$/.test(word)) return true;
      return !isCommonFragment(word);
    }

    return true;
  });
}

const CONTINUATION_EXACT = new Set([
  'minced',
  'chopped',
  'diced',
  'sliced',
  'divided',
  'softened',
  'melted',
  'rinsed',
  'drained',
  'rinsed and drained',
  'freshly ground',
  'to taste',
  'optional',
  'for serving',
  'for garnish',
  'sifted',
]);

const CONTINUATION_PREFIXES = [
  'minced',
  'chopped',
  'diced',
  'sliced',
  'divided',
  'softened',
  'melted',
  'rinsed',
  'drained',
  'rinsed and drained',
  'freshly ground',
  'to taste',
  'optional',
  'for serving',
  'for garnish',
  'sifted',
];

function isContinuationLine(line: string): boolean {
  const lower = line.toLowerCase().replace(/[,;]$/g, '').trim();
  if (CONTINUATION_EXACT.has(lower)) return true;
  for (const pattern of CONTINUATION_PREFIXES) {
    if (lower.startsWith(pattern)) return true;
  }

  const words = lower.split(/\s+/);
  if (words.length === 1 && /^[a-z]/.test(lower)) {
    return true;
  }

  return false;
}

function startsWithQuantity(line: string): boolean {
  return /^(\d+[\/.]\d+|\d+\s+\d+\/\d+|\d+\.?\d*)\s/.test(line);
}

function startsWithUppercase(line: string): boolean {
  return /^[A-Z]/.test(line);
}

function isQuantityFragment(step: string): boolean {
  return /^[%½¼¾\d]+[\s\/]*(?:teaspoons?|tsps?|tablespoons?|tbsps?|cups?|oz|lb|cloves?|cans?)\b/i.test(
    step,
  );
}

const IMPERATIVE_VERBS = new Set([
  'mix',
  'stir',
  'add',
  'cook',
  'bake',
  'heat',
  'boil',
  'simmer',
  'blend',
  'whisk',
  'fold',
  'serve',
  'enjoy',
  'season',
  'taste',
  'strain',
  'drain',
]);

function isImperativeVerb(word: string): boolean {
  return IMPERATIVE_VERBS.has(word.toLowerCase().replace(/[.!?]$/, ''));
}

const COMMON_FRAGMENTS = new Set([
  'minced',
  'chopped',
  'diced',
  'sliced',
  'divided',
  'with',
  'and',
  'or',
  'the',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'for',
]);

function isCommonFragment(word: string): boolean {
  return COMMON_FRAGMENTS.has(word.toLowerCase().replace(/[.,!?;:]$/, ''));
}
