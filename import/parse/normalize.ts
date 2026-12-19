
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

function isContinuationLine(line: string): boolean {
  const lower = line.toLowerCase().replace(/[,;]$/g, '').trim();
  const continuationPatterns = [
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

  if (continuationPatterns.some((pattern) => lower === pattern || lower.startsWith(pattern))) {
    return true;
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

function isImperativeVerb(word: string): boolean {
  const imperativeVerbs = [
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
  ];
  return imperativeVerbs.includes(word.toLowerCase().replace(/[.!?]$/, ''));
}

function isCommonFragment(word: string): boolean {
  const fragments = [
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
  ];
  return fragments.includes(word.toLowerCase().replace(/[.,!?;:]$/, ''));
}
